use std::fs;
use std::path::PathBuf;

use tauri::{AppHandle, Manager};

use super::catalog::{ModelSpec, RUNTIME_TAG};

pub fn speech_root(app: &AppHandle) -> Result<PathBuf, String> {
    let root = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("failed to resolve app data directory: {error}"))?
        .join("speech");
    fs::create_dir_all(&root)
        .map_err(|error| format!("failed to create speech directory: {error}"))?;
    Ok(root)
}

pub fn runtimes_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(speech_root(app)?.join("runtime"))
}

pub fn runtime_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(runtimes_dir(app)?.join(RUNTIME_TAG))
}

pub fn models_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(speech_root(app)?.join("models"))
}

pub fn model_path(app: &AppHandle, model: &ModelSpec) -> Result<PathBuf, String> {
    Ok(models_dir(app)?.join(model.file))
}

pub fn server_log_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(speech_root(app)?.join("whisper-server.log"))
}
