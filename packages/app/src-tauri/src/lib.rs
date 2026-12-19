// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
mod api_server;
mod audio;
mod db_batch;
mod dev;
mod downloads;
mod editor;
mod http_client;
mod legacy_data;
mod local_tts;
mod media;
mod network;
mod overlay_server;
mod plugins;
mod process_watcher;
mod run_program;
mod scripts;
mod speech;
mod updater;

use tauri::Manager;

#[cfg(windows)]
const WINDOWS_APP_USER_MODEL_ID: &str = "Cuespark.App";

#[cfg(windows)]
fn configure_windows_app_identity() -> windows::core::Result<()> {
    use windows::core::HSTRING;
    use windows::Win32::UI::Shell::SetCurrentProcessExplicitAppUserModelID;

    unsafe { SetCurrentProcessExplicitAppUserModelID(&HSTRING::from(WINDOWS_APP_USER_MODEL_ID)) }
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
async fn play_audio(
    state: tauri::State<'_, audio::AudioPlaybackState>,
    data: Vec<u8>,
    volume: f32,
    session_id: Option<String>,
) -> Result<(), String> {
    audio::play_audio_bytes(state.inner().clone(), data, volume, session_id).await
}

#[tauri::command]
async fn play_audio_file(
    state: tauri::State<'_, audio::AudioPlaybackState>,
    path: String,
    volume: f32,
    session_id: Option<String>,
) -> Result<(), String> {
    audio::play_audio_file(state.inner().clone(), path, volume, session_id).await
}

#[tauri::command]
fn stop_audio(
    state: tauri::State<'_, audio::AudioPlaybackState>,
    session_id: String,
) -> Result<(), String> {
    state.stop(&session_id)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(windows)]
    if let Err(error) = configure_windows_app_identity() {
        eprintln!("failed to configure Windows app identity: {error}");
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::new().build())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_oauth::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            db_batch::db_execute_batch,
            play_audio,
            play_audio_file,
            stop_audio,
            media::get_media_file_duration_ms,
            network::is_tcp_port_reachable,
            http_client::http_request,
            local_tts::list_local_tts_voices,
            local_tts::get_local_tts_runtime_info,
            local_tts::download_local_tts_runtime,
            local_tts::download_local_tts_voice,
            local_tts::delete_local_tts_voice,
            local_tts::synthesize_local_speech,
            speech::speech_get_runtime_info,
            speech::speech_list_models,
            speech::speech_list_input_devices,
            speech::speech_download_runtime,
            speech::speech_download_model,
            speech::speech_cancel_download,
            speech::speech_delete_model,
            speech::speech_configure,
            speech::speech_start,
            speech::speech_stop,
            speech::speech_set_continuous,
            speech::speech_ptt_begin,
            speech::speech_ptt_end,
            speech::speech_set_level_events,
            speech::speech_get_status,
            dev::watch_plugin_entry,
            dev::unwatch_plugin_entry,
            dev::open_devtools_if_needed,
            plugins::get_plugins_dir,
            plugins::list_installed_plugins,
            plugins::install_plugin_zip,
            plugins::install_bundled_plugins,
            plugins::link_plugin_dev,
            plugins::link_workspace_dev_plugins,
            plugins::sync_dev_plugin_entry,
            plugins::uninstall_plugin,
            plugins::fetch_plugin_manifest,
            plugins::download_and_install_plugin_update,
            process_watcher::start_process_watcher,
            process_watcher::stop_process_watcher,
            run_program::run_program,
            overlay_server::commands::overlay_server_start,
            overlay_server::commands::overlay_server_stop,
            overlay_server::commands::overlay_server_status,
            overlay_server::commands::overlay_broadcast,
            overlay_server::commands::overlay_sync_config,
            overlay_server::commands::overlay_sync_all_configs,
            overlay_server::commands::overlay_broadcast_settings,
            overlay_server::commands::overlay_get_overlays_dir,
            api_server::commands::api_server_start,
            api_server::commands::api_server_stop,
            api_server::commands::api_server_status,
            api_server::commands::api_server_send,
            api_server::commands::api_server_broadcast,
            api_server::commands::api_server_webhook_respond,
            api_server::commands::api_server_set_webhooks,
            scripts::script_get_project_dir,
            scripts::script_get_scripts_dir,
            editor::resolve_editor_commands,
            updater::is_store_install
        ])
        .setup(|app| {
            // Before anything opens app.db: the frontend loads it right after setup.
            legacy_data::migrate_if_needed(app.handle());

            #[cfg(desktop)]
            app.handle()
                .plugin(tauri_plugin_global_shortcut::Builder::new().build())?;
            #[cfg(desktop)]
            app.handle()
                .plugin(tauri_plugin_updater::Builder::new().build())?;
            #[cfg(desktop)]
            app.handle().plugin(tauri_plugin_process::init())?;

            app.manage(audio::AudioPlaybackState::new());
            app.manage(dev::PluginWatchers(std::sync::Mutex::new(
                std::collections::HashMap::new(),
            )));
            app.manage(process_watcher::ProcessWatcherState::new());
            app.manage(overlay_server::OverlayServerState::new());
            app.manage(api_server::ApiServerState::new());
            app.manage(downloads::DownloadRegistry::default());
            app.manage(speech::SpeechState::new());

            #[cfg(debug_assertions)]
            if let Some(window) = app.get_webview_window("main") {
                window.open_devtools();
            }

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                speech::shutdown(app);
            }
        });
}
