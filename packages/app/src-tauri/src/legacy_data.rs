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
/// Overlay projects carry pnpm `node_modules` full of symlinks; those are reinstalled on build.
const SKIPPED_DIRS: [&str; 1] = ["node_modules"];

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

    let mut failures = Vec::new();
    copy_dir(&legacy_dir, &data_dir, &mut failures);
    let _ = fs::write(data_dir.join(MARKER_FILE), legacy_dir.to_string_lossy().as_bytes());
    eprintln!(
        "migrated app data from {} to {} ({} entries failed)",
        legacy_dir.display(),
        data_dir.display(),
        failures.len()
    );
    for failure in failures.iter().take(10) {
        eprintln!("  {failure}");
    }
}

/// Best effort: one unreadable file must not leave the rest of the data behind.
fn copy_dir(from: &Path, to: &Path, failures: &mut Vec<String>) {
    if let Err(error) = fs::create_dir_all(to) {
        failures.push(format!("{}: {error}", to.display()));
        return;
    }
    let entries = match fs::read_dir(from) {
        Ok(entries) => entries,
        Err(error) => {
            failures.push(format!("{}: {error}", from.display()));
            return;
        }
    };
    for entry in entries {
        let Ok(entry) = entry else {
            continue;
        };
        let Ok(file_type) = entry.file_type() else {
            continue;
        };
        let name = entry.file_name();
        if file_type.is_symlink() {
            continue;
        }
        let source = entry.path();
        let target = to.join(&name);
        if file_type.is_dir() {
            if SKIPPED_DIRS.iter().any(|skipped| name == *skipped) {
                continue;
            }
            copy_dir(&source, &target, failures);
        } else if let Err(error) = fs::copy(&source, &target) {
            failures.push(format!("{}: {error}", source.display()));
        }
    }
}
