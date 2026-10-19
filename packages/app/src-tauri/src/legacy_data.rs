//! One-time copy of the pre-rebrand data directory into the current one.
//!
//! The Tauri identifier changed from `app.stream-kit` to `app.cuespark`, which moves the app
//! data directory. Installs that already have data under the old name would otherwise start
//! with an empty database.
use std::fs;
use std::path::Path;

use tauri::Manager;

const LEGACY_DIR_NAME: &str = "app.stream-kit";
/// Written next to the copied files so a later launch never copies again, even if the user
/// deletes `app.db` on purpose.
const MARKER_FILE: &str = ".migrated-from-stream-kit";

/// Copies `app.stream-kit` into the current data dir when this install has no data yet.
pub fn migrate_if_needed(app: &tauri::AppHandle) {
    let Ok(data_dir) = app.path().app_data_dir() else {
        return;
    };
    let Some(parent) = data_dir.parent() else {
        return;
    };
    let legacy_dir = parent.join(LEGACY_DIR_NAME);
    if !legacy_dir.is_dir()
        || data_dir.join(MARKER_FILE).exists()
        || data_dir.join("app.db").exists()
    {
        return;
    }

    match copy_dir(&legacy_dir, &data_dir) {
        Ok(()) => {
            let _ = fs::write(data_dir.join(MARKER_FILE), legacy_dir.to_string_lossy().as_bytes());
            eprintln!(
                "migrated app data from {} to {}",
                legacy_dir.display(),
                data_dir.display()
            );
        }
        Err(error) => {
            eprintln!(
                "failed to migrate app data from {}: {error}",
                legacy_dir.display()
            );
        }
    }
}

fn copy_dir(from: &Path, to: &Path) -> std::io::Result<()> {
    fs::create_dir_all(to)?;
    for entry in fs::read_dir(from)? {
        let entry = entry?;
        let target = to.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            copy_dir(&entry.path(), &target)?;
        } else {
            fs::copy(entry.path(), &target)?;
        }
    }
    Ok(())
}
