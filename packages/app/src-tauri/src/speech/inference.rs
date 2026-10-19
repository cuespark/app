//! Sends utterances to whisper-server one at a time and emits `speech-transcript` events.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::Receiver;
use std::sync::{Arc, Mutex, RwLock};
use std::time::{Duration, Instant};

use reqwest::blocking::multipart::{Form, Part};
use serde::Serialize;
use tauri::{AppHandle, Emitter};

use super::dsp::encode_wav;
use super::segmenter::{Job, LiveConfig, Source};
use super::server::ServerHandle;

pub const TRANSCRIPT_EVENT: &str = "speech-transcript";
const REQUEST_TIMEOUT: Duration = Duration::from_secs(30);
/// Encoder frames per second of audio (Whisper's full window is 1500 frames = 30 s).
const AUDIO_CTX_PER_SECOND: f32 = 50.0;
/// Extra context beyond the audio; smaller windows cut off the last words.
const AUDIO_CTX_MARGIN_SECONDS: f32 = 2.0;

/// Whisper encodes a full 30 s window unless told otherwise, so a 2 s sentence costs as much as
/// a 30 s one. Sizing the window to the audio makes short sentences 3–5× faster.
fn audio_ctx(samples: usize) -> u32 {
    let seconds = samples as f32 / super::dsp::TARGET_RATE as f32;
    let frames = ((seconds + AUDIO_CTX_MARGIN_SECONDS) * AUDIO_CTX_PER_SECOND).ceil() as u32;
    frames.next_multiple_of(64).clamp(256, 1500)
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TranscriptPayload {
    pub id: String,
    pub text: String,
    #[serde(rename = "final")]
    pub is_final: bool,
    pub source: &'static str,
    pub started_at: u64,
    pub duration_ms: u64,
    pub inference_ms: u64,
    pub language: Option<String>,
    /// Average word probability (0–1); low values mean Whisper was guessing.
    pub confidence: Option<f32>,
}

/// Restarts a crashed whisper-server; returns false when it can't be brought back.
pub type ServerRecovery = Box<dyn Fn() -> bool + Send>;

/// Text Whisper is known to produce for silence, music or noise (Dutch TV subtitle credits etc.).
const HALLUCINATIONS: &[&str] = &[
    "tv gelderland",
    "ondertiteling",
    "ondertiteld door",
    "ondertitels ingevoegd",
    "subtitles by",
    "amara org",
];
/// Real phrases that Whisper also invents for short noise; only dropped for very short audio.
const SHORT_HALLUCINATIONS: &[&str] = &[
    "bedankt voor het kijken",
    "thank you for watching",
    "thanks for watching",
    "thank you",
];

fn normalize(text: &str) -> String {
    text.to_lowercase()
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { ' ' })
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

/// Removes `[MUSIC]`, `(applause)`, `*sigh*` style annotations and collapses whitespace.
fn strip_annotations(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut depth_square = 0;
    let mut depth_round = 0;
    let mut in_star = false;
    for c in text.chars() {
        match c {
            '[' => depth_square += 1,
            ']' if depth_square > 0 => depth_square -= 1,
            '(' => depth_round += 1,
            ')' if depth_round > 0 => depth_round -= 1,
            '*' => in_star = !in_star,
            '♪' => {}
            _ if depth_square == 0 && depth_round == 0 && !in_star => out.push(c),
            _ => {}
        }
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Whisper sometimes gets stuck repeating a phrase ("and so … and so … and so …"), mostly on
/// audio that stops mid-sentence. Collapses runs of 3+ repeats to one; reports whether it did.
fn collapse_repeats(text: &str) -> (String, bool) {
    let words: Vec<&str> = text.split_whitespace().collect();
    let keys: Vec<String> = words.iter().map(|word| normalize(word)).collect();
    let mut out: Vec<&str> = Vec::with_capacity(words.len());
    let mut looped = false;
    let mut i = 0;

    'words: while i < words.len() {
        for n in 1..=8usize {
            if i + n * 3 > words.len() {
                break;
            }
            let same = |repeat: usize| {
                (0..n).all(|k| !keys[i + k].is_empty() && keys[i + k] == keys[i + repeat * n + k])
            };
            let mut repeats = 1;
            while i + (repeats + 1) * n <= words.len() && same(repeats) {
                repeats += 1;
            }
            if repeats >= 3 {
                out.extend_from_slice(&words[i..i + n]);
                i += repeats * n;
                looped = true;
                continue 'words;
            }
        }
        out.push(words[i]);
        i += 1;
    }

    (out.join(" "), looped)
}

/// Interim text with a repetition loop is dropped (the next update follows shortly);
/// final text keeps one copy of the repeated phrase.
pub fn clean_transcript(text: &str, duration_ms: u64, is_final: bool) -> Option<String> {
    let (cleaned, looped) = collapse_repeats(&strip_annotations(text));
    if looped && !is_final {
        return None;
    }
    let normalized = normalize(&cleaned);
    if normalized.is_empty() {
        return None;
    }
    if HALLUCINATIONS
        .iter()
        .any(|phrase| normalized.contains(phrase))
    {
        return None;
    }
    if duration_ms < 1_500
        && SHORT_HALLUCINATIONS
            .iter()
            .any(|phrase| normalized == *phrase)
    {
        return None;
    }
    Some(cleaned)
}

/// whisper-server reports languages by name; map the common ones to ISO 639-1 codes.
fn language_code(name: &str) -> Option<String> {
    let code = match name.to_lowercase().as_str() {
        "english" => "en",
        "dutch" => "nl",
        "german" => "de",
        "french" => "fr",
        "spanish" => "es",
        "italian" => "it",
        "portuguese" => "pt",
        "polish" => "pl",
        "turkish" => "tr",
        "swedish" => "sv",
        "danish" => "da",
        "norwegian" => "no",
        "finnish" => "fi",
        "russian" => "ru",
        "ukrainian" => "uk",
        "japanese" => "ja",
        "korean" => "ko",
        "chinese" => "zh",
        "arabic" => "ar",
        other if other.len() == 2 => return Some(other.to_string()),
        _ => return None,
    };
    Some(code.to_string())
}

struct Transcription {
    text: String,
    language: Option<String>,
    confidence: Option<f32>,
}

/// Average probability of the recognized words. Noise that Whisper fills in with prompt
/// phrases scores about 0.55; real speech scores above 0.85.
fn word_confidence(json: &serde_json::Value) -> Option<f32> {
    let words: Vec<f64> = json
        .get("segments")?
        .as_array()?
        .iter()
        .filter_map(|segment| segment.get("words")?.as_array())
        .flatten()
        .filter_map(|word| word.get("probability")?.as_f64())
        .collect();
    if words.is_empty() {
        return None;
    }
    Some((words.iter().sum::<f64>() / words.len() as f64) as f32)
}

fn transcribe(
    client: &reqwest::blocking::Client,
    base_url: &str,
    job: &Job,
    live: &LiveConfig,
) -> Result<Transcription, String> {
    let wav = encode_wav(&job.samples);
    let file = Part::bytes(wav)
        .file_name("audio.wav")
        .mime_str("audio/wav")
        .map_err(|error| error.to_string())?;
    let mut form = Form::new()
        .part("file", file)
        .text("response_format", "verbose_json")
        .text("temperature", "0.0")
        // Interim text skips the slow retries at higher temperatures; loops are dropped instead.
        .text("temperature_inc", if job.is_final { "0.2" } else { "0.0" })
        .text("no_timestamps", "true")
        .text("language", live.language.clone());
    if live.reduced_context {
        form = form.text("audio_ctx", audio_ctx(job.samples.len()).to_string());
    }
    let prompt = match job.source {
        Source::PushToTalk => live.push_to_talk_prompt.as_ref().or(live.prompt.as_ref()),
        Source::Continuous => live.prompt.as_ref(),
    };
    if let Some(prompt) = prompt.filter(|prompt| !prompt.is_empty()) {
        form = form.text("prompt", prompt.clone());
    }

    let response = client
        .post(format!("{base_url}/inference"))
        .multipart(form)
        .send()
        .map_err(|error| format!("speech request failed: {error}"))?;
    if !response.status().is_success() {
        return Err(format!(
            "speech request failed (status {})",
            response.status()
        ));
    }
    let json: serde_json::Value = response
        .json()
        .map_err(|error| format!("invalid speech response: {error}"))?;

    Ok(Transcription {
        text: json
            .get("text")
            .and_then(|text| text.as_str())
            .unwrap_or_default()
            .to_string(),
        language: json
            .get("language")
            .and_then(|language| language.as_str())
            .and_then(language_code),
        confidence: word_confidence(&json),
    })
}

pub fn run(
    app: AppHandle,
    jobs: Receiver<Job>,
    server: Arc<Mutex<Option<ServerHandle>>>,
    live: Arc<RwLock<LiveConfig>>,
    busy: Arc<AtomicBool>,
    recover: ServerRecovery,
) {
    let Ok(client) = reqwest::blocking::Client::builder()
        .timeout(REQUEST_TIMEOUT)
        .build()
    else {
        return;
    };

    while let Ok(mut job) = jobs.recv() {
        // A newer partial for the same utterance, or its final, makes this partial pointless.
        if !job.is_final {
            if let Ok(next) = jobs.try_recv() {
                job = next;
            }
        }

        busy.store(true, Ordering::SeqCst);
        let settings = live.read().map(|live| live.clone());
        let Ok(settings) = settings else {
            busy.store(false, Ordering::SeqCst);
            continue;
        };

        let started = Instant::now();
        let mut attempt = 0;
        let result = loop {
            let base_url = server
                .lock()
                .ok()
                .and_then(|slot| slot.as_ref().map(|s| s.base_url()));
            let Some(base_url) = base_url else {
                break Err("speech server is not running".to_string());
            };
            match transcribe(&client, &base_url, &job, &settings) {
                Ok(result) => break Ok(result),
                Err(error) => {
                    let exited = server
                        .lock()
                        .ok()
                        .and_then(|mut slot| slot.as_mut().map(|s| s.has_exited()))
                        .unwrap_or(true);
                    if exited && attempt == 0 && recover() {
                        attempt += 1;
                        continue;
                    }
                    break Err(error);
                }
            }
        };
        busy.store(false, Ordering::SeqCst);

        let transcription = match result {
            Ok(transcription) => transcription,
            Err(error) => {
                eprintln!("speech: {error}");
                continue;
            }
        };

        let Some(text) = clean_transcript(&transcription.text, job.duration_ms, job.is_final)
        else {
            continue;
        };

        let _ = app.emit(
            TRANSCRIPT_EVENT,
            TranscriptPayload {
                id: job.id,
                text,
                is_final: job.is_final,
                source: job.source.as_str(),
                started_at: job.started_at,
                duration_ms: job.duration_ms,
                inference_ms: started.elapsed().as_millis() as u64,
                language: transcription.language,
                confidence: transcription.confidence,
            },
        );
    }
}
