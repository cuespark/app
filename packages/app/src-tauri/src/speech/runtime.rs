//! whisper.cpp runtime and model files on disk.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::AtomicBool;

use tauri::AppHandle;

use crate::downloads::{download_verified, extract_zip, DownloadSpec, ProgressEmitter};

use super::catalog::{
    find_model, ModelSpec, RUNTIME_SHA256, RUNTIME_SIZE, RUNTIME_TAG, RUNTIME_URL,
};
use super::paths::{model_path, runtime_dir, runtimes_dir};

const SERVER_EXE: &str = "whisper-server.exe";

/// DLLs the prebuilt whisper.cpp binaries link against (Visual C++ 2015–2022 x64).
#[cfg(windows)]
const VC_RUNTIME_DLLS: &[&str] = &[
    "msvcp140.dll",
    "vcruntime140.dll",
    "vcruntime140_1.dll",
    "vcomp140.dll",
];

pub const VC_REDIST_URL: &str = "https://aka.ms/vs/17/release/vc_redist.x64.exe";

fn find_file(root: &Path, name: &str) -> Option<PathBuf> {
    let entries = fs::read_dir(root).ok()?;
    let mut dirs = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            dirs.push(path);
        } else if path
            .file_name()
            .is_some_and(|file| file.to_string_lossy().eq_ignore_ascii_case(name))
        {
            return Some(path);
        }
    }
    dirs.into_iter().find_map(|dir| find_file(&dir, name))
}

pub fn server_executable(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = runtime_dir(app)?;
    find_file(&dir, SERVER_EXE).ok_or_else(|| "The speech runtime is not installed.".to_string())
}

/// Names of Visual C++ runtime DLLs that are missing from System32 and the runtime folder.
pub fn missing_vc_runtime(runtime_folder: &Path) -> Vec<&'static str> {
    #[cfg(windows)]
    {
        let system32 = std::env::var_os("SystemRoot")
            .map(|root| PathBuf::from(root).join("System32"))
            .unwrap_or_else(|| PathBuf::from(r"C:\Windows\System32"));
        VC_RUNTIME_DLLS
            .iter()
            .copied()
            .filter(|dll| !system32.join(dll).exists() && !runtime_folder.join(dll).exists())
            .collect()
    }
    #[cfg(not(windows))]
    {
        let _ = runtime_folder;
        Vec::new()
    }
}

pub fn download_runtime(
    app: &AppHandle,
    progress: &ProgressEmitter,
    cancel: &AtomicBool,
) -> Result<(), String> {
    let runtimes = runtimes_dir(app)?;
    fs::create_dir_all(&runtimes)
        .map_err(|error| format!("failed to create runtime directory: {error}"))?;

    let zip_path = runtimes.join(format!("whisper-{RUNTIME_TAG}.zip"));
    download_verified(
        progress,
        &DownloadSpec {
            url: RUNTIME_URL,
            sha256: RUNTIME_SHA256,
            size: RUNTIME_SIZE,
            dest: &zip_path,
        },
        cancel,
    )?;

    progress.emit("extracting", RUNTIME_SIZE, RUNTIME_SIZE, None);
    let staging = runtimes.join(format!("{RUNTIME_TAG}.tmp"));
    let _ = fs::remove_dir_all(&staging);
    let extracted = extract_zip(&zip_path, &staging);
    let _ = fs::remove_file(&zip_path);
    if let Err(error) = extracted {
        let _ = fs::remove_dir_all(&staging);
        return Err(error);
    }

    let target = runtime_dir(app)?;
    let _ = fs::remove_dir_all(&target);
    fs::rename(&staging, &target)
        .map_err(|error| format!("failed to install speech runtime: {error}"))?;

    // Older pinned versions are no longer used.
    if let Ok(entries) = fs::read_dir(&runtimes) {
        for entry in entries.flatten() {
            if entry.path() != target && entry.path().is_dir() {
                let _ = fs::remove_dir_all(entry.path());
            }
        }
    }

    Ok(())
}

pub fn is_model_installed(app: &AppHandle, model: &ModelSpec) -> bool {
    model_path(app, model)
        .ok()
        .and_then(|path| fs::metadata(path).ok())
        .is_some_and(|meta| meta.len() == model.size)
}

pub fn require_model(id: &str) -> Result<&'static ModelSpec, String> {
    find_model(id).ok_or_else(|| format!("Unknown speech model: {id}"))
}

pub fn download_model(
    app: &AppHandle,
    model: &ModelSpec,
    progress: &ProgressEmitter,
    cancel: &AtomicBool,
) -> Result<(), String> {
    let dest = model_path(app, model)?;
    let url = model.url();
    download_verified(
        progress,
        &DownloadSpec {
            url: &url,
            sha256: model.sha256,
            size: model.size,
            dest: &dest,
        },
        cancel,
    )
}

pub fn delete_model(app: &AppHandle, model: &ModelSpec) -> Result<(), String> {
    let path = model_path(app, model)?;
    if path.exists() {
        fs::remove_file(&path).map_err(|error| format!("failed to delete model: {error}"))?;
    }
    Ok(())
}
