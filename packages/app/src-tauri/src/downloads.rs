//! Verified downloads with progress events and cancellation.
//!
//! Files are streamed to `<dest>.part` while hashing, checked against the expected size and
//! SHA-256, and only then renamed into place. A failed or cancelled download leaves nothing behind.

use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{BufWriter, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use reqwest::blocking::Client;
use serde::Serialize;
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter};
use zip::ZipArchive;

const CHUNK_SIZE: usize = 256 * 1024;
const PROGRESS_INTERVAL: Duration = Duration::from_millis(200);
/// Per read/connect operation (the blocking client applies it per call), so a stalled
/// connection fails while large files can still take as long as they need.
const STALL_TIMEOUT: Duration = Duration::from_secs(60);

pub struct DownloadSpec<'a> {
    pub url: &'a str,
    pub sha256: &'a str,
    pub size: u64,
    pub dest: &'a Path,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgress {
    pub download_id: String,
    /// `downloading` | `verifying` | `extracting` | `done` | `cancelled` | `error`
    pub phase: &'static str,
    pub received_bytes: u64,
    pub total_bytes: u64,
    pub error: Option<String>,
}

/// Emits `DownloadProgress` events for one download id.
pub struct ProgressEmitter {
    app: AppHandle,
    event: &'static str,
    id: String,
}

impl ProgressEmitter {
    pub fn new(app: &AppHandle, event: &'static str, id: &str) -> Self {
        Self {
            app: app.clone(),
            event,
            id: id.to_string(),
        }
    }

    pub fn emit(&self, phase: &'static str, received: u64, total: u64, error: Option<String>) {
        let _ = self.app.emit(
            self.event,
            DownloadProgress {
                download_id: self.id.clone(),
                phase,
                received_bytes: received,
                total_bytes: total,
                error,
            },
        );
    }
}

/// Running downloads by id, so they can be cancelled and not started twice.
#[derive(Default)]
pub struct DownloadRegistry(Arc<Mutex<HashMap<String, Arc<AtomicBool>>>>);

pub struct DownloadGuard {
    registry: Arc<Mutex<HashMap<String, Arc<AtomicBool>>>>,
    id: String,
    pub cancel: Arc<AtomicBool>,
}

impl Drop for DownloadGuard {
    fn drop(&mut self) {
        if let Ok(mut map) = self.registry.lock() {
            map.remove(&self.id);
        }
    }
}

impl DownloadRegistry {
    pub fn begin(&self, id: &str) -> Result<DownloadGuard, String> {
        let mut map = self
            .0
            .lock()
            .map_err(|_| "download registry lock poisoned".to_string())?;
        if map.contains_key(id) {
            return Err(format!("download {id} is already running"));
        }
        let cancel = Arc::new(AtomicBool::new(false));
        map.insert(id.to_string(), cancel.clone());
        Ok(DownloadGuard {
            registry: self.0.clone(),
            id: id.to_string(),
            cancel,
        })
    }

    /// Returns false when no download with this id is running.
    pub fn cancel(&self, id: &str) -> bool {
        match self.0.lock() {
            Ok(map) => match map.get(id) {
                Some(flag) => {
                    flag.store(true, Ordering::SeqCst);
                    true
                }
                None => false,
            },
            Err(_) => false,
        }
    }
}

pub const CANCELLED: &str = "cancelled";

fn part_path(dest: &Path) -> PathBuf {
    let mut name = dest.file_name().unwrap_or_default().to_os_string();
    name.push(".part");
    dest.with_file_name(name)
}

/// Downloads `spec.url` to `spec.dest`, verifying size and SHA-256. Returns `Err("cancelled")`
/// when cancelled. Emits `downloading` and `verifying`; the caller emits the final phase.
pub fn download_verified(
    progress: &ProgressEmitter,
    spec: &DownloadSpec,
    cancel: &AtomicBool,
) -> Result<(), String> {
    if let Some(parent) = spec.dest.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("failed to create download directory: {error}"))?;
    }

    let part = part_path(spec.dest);
    let result = download_to_part(progress, spec, cancel, &part);

    match result {
        Ok(()) => fs::rename(&part, spec.dest)
            .map_err(|error| format!("failed to move download into place: {error}")),
        Err(error) => {
            let _ = fs::remove_file(&part);
            Err(error)
        }
    }
}

fn download_to_part(
    progress: &ProgressEmitter,
    spec: &DownloadSpec,
    cancel: &AtomicBool,
    part: &Path,
) -> Result<(), String> {
    let client = Client::builder()
        .connect_timeout(Duration::from_secs(30))
        .timeout(STALL_TIMEOUT)
        .build()
        .map_err(|error| format!("failed to create HTTP client: {error}"))?;

    let mut response = client
        .get(spec.url)
        .send()
        .map_err(|error| format!("download failed: {error}"))?;

    if !response.status().is_success() {
        return Err(format!("download failed (status {})", response.status()));
    }

    let file = File::create(part).map_err(|error| format!("failed to create file: {error}"))?;
    let mut writer = BufWriter::with_capacity(1024 * 1024, file);
    let mut hasher = Sha256::new();
    let mut buffer = vec![0u8; CHUNK_SIZE];
    let mut received: u64 = 0;
    let mut last_emit = Instant::now() - PROGRESS_INTERVAL;

    progress.emit("downloading", 0, spec.size, None);

    loop {
        if cancel.load(Ordering::SeqCst) {
            return Err(CANCELLED.to_string());
        }

        let read = response
            .read(&mut buffer)
            .map_err(|error| format!("download interrupted: {error}"))?;
        if read == 0 {
            break;
        }

        hasher.update(&buffer[..read]);
        writer
            .write_all(&buffer[..read])
            .map_err(|error| format!("failed to write download: {error}"))?;
        received += read as u64;

        if received > spec.size {
            return Err("download is larger than expected".to_string());
        }

        if last_emit.elapsed() >= PROGRESS_INTERVAL {
            progress.emit("downloading", received, spec.size, None);
            last_emit = Instant::now();
        }
    }

    writer
        .flush()
        .map_err(|error| format!("failed to write download: {error}"))?;
    drop(writer);

    progress.emit("verifying", received, spec.size, None);

    if received != spec.size {
        return Err(format!(
            "download is incomplete ({received} of {} bytes)",
            spec.size
        ));
    }

    let digest = hasher.finalize();
    let actual: String = digest.iter().map(|byte| format!("{byte:02x}")).collect();
    if !actual.eq_ignore_ascii_case(spec.sha256) {
        return Err("download failed verification (checksum mismatch)".to_string());
    }

    Ok(())
}

/// Extracts a zip archive into `destination`, rejecting entries that escape it.
pub fn extract_zip(zip_path: &Path, destination: &Path) -> Result<(), String> {
    let file = File::open(zip_path).map_err(|error| format!("failed to open zip file: {error}"))?;
    let mut archive =
        ZipArchive::new(file).map_err(|error| format!("failed to read zip archive: {error}"))?;

    for index in 0..archive.len() {
        let mut entry = archive
            .by_index(index)
            .map_err(|error| format!("failed to read zip entry: {error}"))?;
        let entry_path = entry
            .enclosed_name()
            .ok_or_else(|| "invalid path in zip archive".to_string())?;
        let output_path = destination.join(entry_path);

        if entry.name().ends_with('/') {
            fs::create_dir_all(&output_path)
                .map_err(|error| format!("failed to create extracted directory: {error}"))?;
            continue;
        }

        if let Some(parent) = output_path.parent() {
            fs::create_dir_all(parent)
                .map_err(|error| format!("failed to create parent directory: {error}"))?;
        }

        let mut output_file = File::create(&output_path)
            .map_err(|error| format!("failed to create extracted file: {error}"))?;
        std::io::copy(&mut entry, &mut output_file)
            .map_err(|error| format!("failed to extract file: {error}"))?;
    }

    Ok(())
}
