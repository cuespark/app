//! Local speech-to-text with whisper.cpp.
//!
//! The microphone is captured in Rust (cpal), cut into utterances by the segmenter, and
//! transcribed by a whisper-server child process on localhost. Results reach the webview as
//! events: `speech-status`, `speech-transcript`, `speech-level`, `speech-download-progress`.

mod capture;
mod catalog;
mod dsp;
mod inference;
mod paths;
mod runtime;
mod segmenter;
mod server;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, SyncSender};
use std::sync::{Arc, Mutex, RwLock};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};

use crate::downloads::{DownloadRegistry, ProgressEmitter, CANCELLED};

use capture::{CaptureHandle, InputDeviceInfo};
use inference::ServerRecovery;
use segmenter::{Job, LiveConfig, SegMsg, Segmenter, SegmenterEvents};
use server::ServerHandle;

const STATUS_EVENT: &str = "speech-status";
const LEVEL_EVENT: &str = "speech-level";
const DOWNLOAD_EVENT: &str = "speech-download-progress";
const SEGMENTER_QUEUE: usize = 512;
const RESTART_WINDOW: Duration = Duration::from_secs(60);

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpeechStatus {
    /// `stopped` | `starting` | `running` | `error`
    pub state: String,
    pub continuous: bool,
    pub push_to_talk: bool,
    pub model_id: Option<String>,
    pub device_name: Option<String>,
    pub error: Option<String>,
    /// `mic-silent` | `device-fallback` | `server-restarted`
    pub warning: Option<String>,
}

impl Default for SpeechStatus {
    fn default() -> Self {
        Self {
            state: "stopped".into(),
            continuous: false,
            push_to_talk: false,
            model_id: None,
            device_name: None,
            error: None,
            warning: None,
        }
    }
}

fn default_language() -> String {
    "auto".into()
}

#[derive(Clone, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SpeechConfig {
    pub model_id: String,
    #[serde(default)]
    pub device_id: Option<String>,
    #[serde(default = "default_language")]
    pub language: String,
    #[serde(default)]
    pub threads: Option<u32>,
    /// `low` | `medium` | `high`
    #[serde(default)]
    pub vad_sensitivity: Option<String>,
    #[serde(default)]
    pub silence_ms: Option<u32>,
    #[serde(default)]
    pub max_utterance_ms: Option<u32>,
    #[serde(default)]
    pub partials: bool,
    /// Vocabulary hint for Whisper (names, game titles).
    #[serde(default)]
    pub prompt: Option<String>,
    /// Prompt for push-to-talk; the expected command phrases make short commands far more reliable.
    #[serde(default)]
    pub push_to_talk_prompt: Option<String>,
}

/// Whisper reads at most about 224 prompt tokens; this keeps well inside that.
const MAX_PROMPT_CHARS: usize = 600;

fn clean_prompt(prompt: &Option<String>) -> Option<String> {
    prompt
        .as_ref()
        .map(|prompt| prompt.chars().take(MAX_PROMPT_CHARS).collect::<String>())
        .filter(|prompt| !prompt.trim().is_empty())
}

impl SpeechConfig {
    fn live(&self) -> LiveConfig {
        let on_db = match self.vad_sensitivity.as_deref() {
            Some("low") => 14.0,
            Some("high") => 7.0,
            _ => 10.0,
        };
        LiveConfig {
            language: if self.language.trim().is_empty() {
                "auto".into()
            } else {
                self.language.trim().to_lowercase()
            },
            prompt: clean_prompt(&self.prompt),
            push_to_talk_prompt: clean_prompt(&self.push_to_talk_prompt),
            reduced_context: !self.model_id.starts_with("tiny"),
            partials: self.partials,
            on_db,
            silence_ms: self.silence_ms.unwrap_or(600).clamp(300, 3_000),
            max_utterance_ms: self.max_utterance_ms.unwrap_or(8_000).clamp(4_000, 25_000),
        }
    }

    fn threads(&self) -> u32 {
        self.threads
            .filter(|threads| *threads > 0)
            .unwrap_or_else(catalog::default_threads)
            .min(16)
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpeechRuntimeInfo {
    pub installed: bool,
    pub version: &'static str,
    /// Visual C++ runtime DLLs whisper.cpp needs but Windows doesn't have.
    pub missing_dependencies: Vec<String>,
    pub vc_redist_url: &'static str,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpeechModelInfo {
    pub id: &'static str,
    pub label: &'static str,
    pub file: &'static str,
    pub size_bytes: u64,
    pub tier: &'static str,
    pub recommended: bool,
    pub installed: bool,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct LevelPayload {
    level: f32,
    peak: f32,
    speaking: bool,
}

struct Pipeline {
    seg_tx: SyncSender<SegMsg>,
    capture: Option<CaptureHandle>,
    seg_thread: Option<JoinHandle<()>>,
    device_id: Option<String>,
}

impl Pipeline {
    fn stop(mut self) {
        if let Some(mut capture) = self.capture.take() {
            capture.stop();
        }
        let _ = self.seg_tx.send(SegMsg::Stop);
        if let Some(thread) = self.seg_thread.take() {
            let _ = thread.join();
        }
    }
}

#[derive(Default)]
struct Engine {
    config: Option<SpeechConfig>,
    pipeline: Option<Pipeline>,
    continuous: bool,
}

pub struct SpeechState {
    /// Serializes start/stop/configure, which can take seconds (model load).
    ops: Mutex<()>,
    engine: Mutex<Engine>,
    server: Arc<Mutex<Option<ServerHandle>>>,
    status: Arc<Mutex<SpeechStatus>>,
    live: Arc<RwLock<LiveConfig>>,
    level_events: Arc<AtomicBool>,
    busy: Arc<AtomicBool>,
    last_restart: Arc<Mutex<Option<Instant>>>,
}

impl SpeechState {
    pub fn new() -> Self {
        Self {
            ops: Mutex::new(()),
            engine: Mutex::new(Engine::default()),
            server: Arc::new(Mutex::new(None)),
            status: Arc::new(Mutex::new(SpeechStatus::default())),
            live: Arc::new(RwLock::new(LiveConfig {
                language: "auto".into(),
                prompt: None,
                push_to_talk_prompt: None,
                reduced_context: true,
                partials: false,
                on_db: 10.0,
                silence_ms: 600,
                max_utterance_ms: 8_000,
            })),
            level_events: Arc::new(AtomicBool::new(false)),
            busy: Arc::new(AtomicBool::new(false)),
            last_restart: Arc::new(Mutex::new(None)),
        }
    }
}

fn update_status(
    app: &AppHandle,
    status: &Arc<Mutex<SpeechStatus>>,
    change: impl FnOnce(&mut SpeechStatus),
) -> SpeechStatus {
    let snapshot = match status.lock() {
        Ok(mut current) => {
            change(&mut current);
            current.clone()
        }
        Err(_) => SpeechStatus::default(),
    };
    let _ = app.emit(STATUS_EVENT, &snapshot);
    snapshot
}

fn status_snapshot(state: &SpeechState) -> SpeechStatus {
    state
        .status
        .lock()
        .map(|status| status.clone())
        .unwrap_or_default()
}

struct EngineEvents {
    app: AppHandle,
    status: Arc<Mutex<SpeechStatus>>,
}

impl SegmenterEvents for EngineEvents {
    fn level(&self, level: f32, peak: f32, speaking: bool) {
        let _ = self.app.emit(
            LEVEL_EVENT,
            LevelPayload {
                level,
                peak,
                speaking,
            },
        );
    }

    fn mic_silent(&self, silent: bool) {
        update_status(&self.app, &self.status, |status| {
            if silent {
                status.warning = Some("mic-silent".into());
            } else if status.warning.as_deref() == Some("mic-silent") {
                status.warning = None;
            }
        });
    }

    fn ptt_changed(&self, active: bool) {
        update_status(&self.app, &self.status, |status| {
            status.push_to_talk = active
        });
    }
}

fn server_recovery(app: &AppHandle, state: &SpeechState) -> ServerRecovery {
    let app = app.clone();
    let slot = state.server.clone();
    let status = state.status.clone();
    let last_restart = state.last_restart.clone();

    Box::new(move || {
        if let Ok(mut last) = last_restart.lock() {
            if last.is_some_and(|at| at.elapsed() < RESTART_WINDOW) {
                update_status(&app, &status, |status| {
                    status.state = "error".into();
                    status.error = Some("The speech server keeps stopping.".into());
                });
                return false;
            }
            *last = Some(Instant::now());
        }

        let previous = slot.lock().ok().and_then(|slot| {
            slot.as_ref()
                .map(|server| (server.model.clone(), server.threads))
        });
        let Some((model, threads)) = previous else {
            return false;
        };
        let started = runtime::server_executable(&app)
            .and_then(|exe| server::spawn(&exe, &model, threads, &paths::server_log_path(&app)?));
        match started {
            Ok(handle) => {
                if let Ok(mut slot) = slot.lock() {
                    *slot = Some(handle);
                }
                update_status(&app, &status, |status| {
                    status.warning = Some("server-restarted".into())
                });
                true
            }
            Err(error) => {
                update_status(&app, &status, |status| {
                    status.state = "error".into();
                    status.error = Some(error);
                });
                false
            }
        }
    })
}

fn start_capture(
    app: &AppHandle,
    state: &SpeechState,
    device_id: Option<String>,
    seg_tx: SyncSender<SegMsg>,
) -> Result<(CaptureHandle, capture::CaptureInfo), String> {
    let error_app = app.clone();
    let error_status = state.status.clone();
    capture::start(
        device_id,
        seg_tx,
        Arc::new(move |message| {
            update_status(&error_app, &error_status, |status| {
                status.state = "error".into();
                status.error = Some(message);
            });
        }),
    )
}

fn start_pipeline(
    app: &AppHandle,
    state: &SpeechState,
    config: &SpeechConfig,
    continuous: bool,
) -> Result<(Pipeline, capture::CaptureInfo), String> {
    let (seg_tx, seg_rx) = mpsc::sync_channel::<SegMsg>(SEGMENTER_QUEUE);
    let (job_tx, job_rx) = mpsc::channel::<Job>();

    let segmenter = Segmenter::new(
        continuous,
        state.live.clone(),
        job_tx,
        state.busy.clone(),
        EngineEvents {
            app: app.clone(),
            status: state.status.clone(),
        },
        state.level_events.clone(),
    );
    let seg_thread = thread::Builder::new()
        .name("speech-segmenter".into())
        .spawn(move || segmenter.run(seg_rx))
        .map_err(|error| format!("failed to start speech thread: {error}"))?;

    let inference_app = app.clone();
    let server = state.server.clone();
    let live = state.live.clone();
    let busy = state.busy.clone();
    let recover = server_recovery(app, state);
    thread::Builder::new()
        .name("speech-inference".into())
        .spawn(move || inference::run(inference_app, job_rx, server, live, busy, recover))
        .map_err(|error| format!("failed to start speech thread: {error}"))?;

    let mut pipeline = Pipeline {
        seg_tx: seg_tx.clone(),
        capture: None,
        seg_thread: Some(seg_thread),
        device_id: config.device_id.clone(),
    };

    match start_capture(app, state, config.device_id.clone(), seg_tx) {
        Ok((capture, info)) => {
            pipeline.capture = Some(capture);
            Ok((pipeline, info))
        }
        Err(error) => {
            pipeline.stop();
            Err(error)
        }
    }
}

fn spawn_server(app: &AppHandle, config: &SpeechConfig) -> Result<ServerHandle, String> {
    let exe = runtime::server_executable(app)?;
    let missing = runtime::missing_vc_runtime(exe.parent().unwrap_or(&exe));
    if !missing.is_empty() {
        return Err(format!(
            "The Microsoft Visual C++ Redistributable (x64) is missing ({}). Install it from {}",
            missing.join(", "),
            runtime::VC_REDIST_URL
        ));
    }

    let model = runtime::require_model(&config.model_id)?;
    if !runtime::is_model_installed(app, model) {
        return Err(format!(
            "The speech model {} is not downloaded.",
            model.label
        ));
    }

    server::spawn(
        &exe,
        &paths::model_path(app, model)?,
        config.threads(),
        &paths::server_log_path(app)?,
    )
}

fn start(app: &AppHandle) -> Result<SpeechStatus, String> {
    let state = app.state::<SpeechState>();
    let _ops = state
        .ops
        .lock()
        .map_err(|_| "speech lock poisoned".to_string())?;

    let (config, continuous, running) = {
        let engine = state
            .engine
            .lock()
            .map_err(|_| "speech lock poisoned".to_string())?;
        (
            engine.config.clone(),
            engine.continuous,
            engine.pipeline.is_some(),
        )
    };
    if running {
        return Ok(status_snapshot(&state));
    }
    let config = config.ok_or_else(|| "Speech is not configured.".to_string())?;

    update_status(app, &state.status, |status| {
        status.state = "starting".into();
        status.error = None;
        status.warning = None;
        status.model_id = Some(config.model_id.clone());
    });

    let fail = |error: String| {
        update_status(app, &state.status, |status| {
            status.state = "error".into();
            status.error = Some(error.clone());
        });
        Err(error)
    };

    let handle = match spawn_server(app, &config) {
        Ok(handle) => handle,
        Err(error) => return fail(error),
    };
    if let Ok(mut slot) = state.server.lock() {
        *slot = Some(handle);
    }
    if let Ok(mut last) = state.last_restart.lock() {
        *last = None;
    }

    let (pipeline, info) = match start_pipeline(app, &state, &config, continuous) {
        Ok(started) => started,
        Err(error) => {
            if let Ok(mut slot) = state.server.lock() {
                *slot = None;
            }
            return fail(error);
        }
    };

    if let Ok(mut engine) = state.engine.lock() {
        engine.pipeline = Some(pipeline);
    }

    Ok(update_status(app, &state.status, |status| {
        status.state = "running".into();
        status.continuous = continuous;
        status.push_to_talk = false;
        status.device_name = Some(info.device_name.clone());
        status.warning = info.fallback.then(|| "device-fallback".into());
    }))
}

fn stop_engine(app: &AppHandle, state: &SpeechState) -> SpeechStatus {
    let pipeline = state
        .engine
        .lock()
        .ok()
        .and_then(|mut engine| engine.pipeline.take());
    if let Some(pipeline) = pipeline {
        pipeline.stop();
    }
    if let Ok(mut slot) = state.server.lock() {
        *slot = None;
    }
    update_status(app, &state.status, |status| {
        status.state = "stopped".into();
        status.push_to_talk = false;
        status.device_name = None;
        status.error = None;
        status.warning = None;
    })
}

fn configure(app: &AppHandle, config: SpeechConfig) -> Result<SpeechStatus, String> {
    runtime::require_model(&config.model_id)?;
    let state = app.state::<SpeechState>();
    let _ops = state
        .ops
        .lock()
        .map_err(|_| "speech lock poisoned".to_string())?;

    if let Ok(mut live) = state.live.write() {
        *live = config.live();
    }

    let (previous, running) = {
        let mut engine = state
            .engine
            .lock()
            .map_err(|_| "speech lock poisoned".to_string())?;
        let previous = engine.config.replace(config.clone());
        (previous, engine.pipeline.is_some())
    };

    if !running {
        return Ok(update_status(app, &state.status, |status| {
            status.model_id = Some(config.model_id.clone());
        }));
    }

    let server_changed = previous.as_ref().is_none_or(|previous| {
        previous.model_id != config.model_id || previous.threads() != config.threads()
    });
    if server_changed {
        update_status(app, &state.status, |status| {
            status.state = "starting".into()
        });
        match spawn_server(app, &config) {
            Ok(handle) => {
                if let Ok(mut slot) = state.server.lock() {
                    *slot = Some(handle);
                }
            }
            Err(error) => {
                stop_engine(app, &state);
                return Err(error);
            }
        }
    }

    let device_changed = {
        let engine = state
            .engine
            .lock()
            .map_err(|_| "speech lock poisoned".to_string())?;
        engine
            .pipeline
            .as_ref()
            .is_some_and(|pipeline| pipeline.device_id != config.device_id)
    };
    let mut device_name = None;
    let mut fallback = false;
    if device_changed {
        let (old_capture, seg_tx) = {
            let mut engine = state
                .engine
                .lock()
                .map_err(|_| "speech lock poisoned".to_string())?;
            let pipeline = engine.pipeline.as_mut().expect("pipeline checked above");
            (pipeline.capture.take(), pipeline.seg_tx.clone())
        };
        if let Some(mut capture) = old_capture {
            capture.stop();
        }
        let (capture, info) = match start_capture(app, &state, config.device_id.clone(), seg_tx) {
            Ok(started) => started,
            Err(error) => {
                stop_engine(app, &state);
                return Err(error);
            }
        };
        if let Ok(mut engine) = state.engine.lock() {
            if let Some(pipeline) = engine.pipeline.as_mut() {
                pipeline.capture = Some(capture);
                pipeline.device_id = config.device_id.clone();
            }
        }
        device_name = Some(info.device_name);
        fallback = info.fallback;
    }

    Ok(update_status(app, &state.status, |status| {
        status.state = "running".into();
        status.model_id = Some(config.model_id.clone());
        if let Some(name) = device_name {
            status.device_name = Some(name);
            status.warning = fallback.then(|| "device-fallback".into());
        }
    }))
}

fn send_to_pipeline(state: &SpeechState, message: SegMsg) -> Result<(), String> {
    let engine = state
        .engine
        .lock()
        .map_err(|_| "speech lock poisoned".to_string())?;
    let pipeline = engine
        .pipeline
        .as_ref()
        .ok_or_else(|| "Speech is not running.".to_string())?;
    pipeline
        .seg_tx
        .send(message)
        .map_err(|_| "Speech is not running.".to_string())
}

/// Stops listening and the whisper-server child. Called when the app exits.
pub fn shutdown(app: &AppHandle) {
    if let Some(state) = app.try_state::<SpeechState>() {
        stop_engine(app, &state);
    }
}

fn run_download(
    app: &AppHandle,
    download_id: &str,
    task: impl FnOnce(&ProgressEmitter, &AtomicBool) -> Result<(), String>,
) -> Result<(), String> {
    let registry = app.state::<DownloadRegistry>();
    let guard = registry.begin(download_id)?;
    let progress = ProgressEmitter::new(app, DOWNLOAD_EVENT, download_id);
    let result = task(&progress, &guard.cancel);
    match &result {
        Ok(()) => progress.emit("done", 0, 0, None),
        Err(error) if error == CANCELLED => progress.emit("cancelled", 0, 0, None),
        Err(error) => progress.emit("error", 0, 0, Some(error.clone())),
    }
    result
}

async fn blocking<T: Send + 'static>(
    task: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(task)
        .await
        .map_err(|error| format!("speech task failed: {error}"))?
}

#[tauri::command]
pub fn speech_get_runtime_info(app: AppHandle) -> Result<SpeechRuntimeInfo, String> {
    let exe = runtime::server_executable(&app).ok();
    let missing = exe
        .as_ref()
        .map(|exe| runtime::missing_vc_runtime(exe.parent().unwrap_or(exe)))
        .unwrap_or_default();
    Ok(SpeechRuntimeInfo {
        installed: exe.is_some(),
        version: catalog::RUNTIME_TAG,
        missing_dependencies: missing.into_iter().map(String::from).collect(),
        vc_redist_url: runtime::VC_REDIST_URL,
    })
}

#[tauri::command]
pub fn speech_list_models(app: AppHandle) -> Vec<SpeechModelInfo> {
    let recommended = catalog::recommended_model_id();
    catalog::MODELS
        .iter()
        .map(|model| SpeechModelInfo {
            id: model.id,
            label: model.label,
            file: model.file,
            size_bytes: model.size,
            tier: model.tier,
            recommended: model.id == recommended,
            installed: runtime::is_model_installed(&app, model),
        })
        .collect()
}

#[tauri::command]
pub fn speech_list_input_devices() -> Result<Vec<InputDeviceInfo>, String> {
    capture::list_input_devices()
}

#[tauri::command]
pub async fn speech_download_runtime(app: AppHandle) -> Result<(), String> {
    blocking(move || {
        run_download(&app, "runtime", |progress, cancel| {
            runtime::download_runtime(&app, progress, cancel)
        })
    })
    .await
}

#[tauri::command]
pub async fn speech_download_model(app: AppHandle, model_id: String) -> Result<(), String> {
    blocking(move || {
        let model = runtime::require_model(&model_id)?;
        run_download(&app, &format!("model:{}", model.id), |progress, cancel| {
            runtime::download_model(&app, model, progress, cancel)
        })
    })
    .await
}

#[tauri::command]
pub fn speech_cancel_download(app: AppHandle, download_id: String) -> bool {
    app.state::<DownloadRegistry>().cancel(&download_id)
}

#[tauri::command]
pub fn speech_delete_model(app: AppHandle, model_id: String) -> Result<(), String> {
    let model = runtime::require_model(&model_id)?;
    let state = app.state::<SpeechState>();
    let in_use = state
        .server
        .lock()
        .ok()
        .and_then(|slot| slot.as_ref().map(|server| server.model.clone()))
        .is_some_and(|path| {
            paths::model_path(&app, model).is_ok_and(|model_path| model_path == path)
        });
    if in_use {
        return Err("This model is in use. Stop listening first.".to_string());
    }
    runtime::delete_model(&app, model)
}

#[tauri::command]
pub async fn speech_configure(
    app: AppHandle,
    config: SpeechConfig,
) -> Result<SpeechStatus, String> {
    blocking(move || configure(&app, config)).await
}

#[tauri::command]
pub async fn speech_start(app: AppHandle) -> Result<SpeechStatus, String> {
    blocking(move || start(&app)).await
}

#[tauri::command]
pub async fn speech_stop(app: AppHandle) -> Result<SpeechStatus, String> {
    blocking(move || {
        let state = app.state::<SpeechState>();
        let _ops = state
            .ops
            .lock()
            .map_err(|_| "speech lock poisoned".to_string())?;
        Ok(stop_engine(&app, &state))
    })
    .await
}

#[tauri::command]
pub fn speech_set_continuous(app: AppHandle, enabled: bool) -> Result<SpeechStatus, String> {
    let state = app.state::<SpeechState>();
    let running = {
        let mut engine = state
            .engine
            .lock()
            .map_err(|_| "speech lock poisoned".to_string())?;
        engine.continuous = enabled;
        engine.pipeline.is_some()
    };
    if running {
        send_to_pipeline(&state, SegMsg::SetContinuous(enabled))?;
    }
    Ok(update_status(&app, &state.status, |status| {
        status.continuous = enabled
    }))
}

#[tauri::command]
pub fn speech_ptt_begin(app: AppHandle) -> Result<(), String> {
    send_to_pipeline(&app.state::<SpeechState>(), SegMsg::PttBegin)
}

#[tauri::command]
pub fn speech_ptt_end(app: AppHandle) -> Result<(), String> {
    send_to_pipeline(&app.state::<SpeechState>(), SegMsg::PttEnd)
}

#[tauri::command]
pub fn speech_set_level_events(app: AppHandle, enabled: bool) {
    app.state::<SpeechState>()
        .level_events
        .store(enabled, Ordering::Relaxed);
}

#[tauri::command]
pub fn speech_get_status(app: AppHandle) -> SpeechStatus {
    status_snapshot(&app.state::<SpeechState>())
}
