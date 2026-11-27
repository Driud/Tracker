use crate::error::AppError;
use crate::models::BackupInfo;
use crate::state::AppPaths;
use chrono::Local;
use rusqlite::Connection;
use std::fs;
use std::path::Path;

const MAX_BACKUPS: usize = 14;

pub fn create_backup(conn: &Connection, backups_dir: &Path, prefix: &str) -> Result<BackupInfo, AppError> {
    fs::create_dir_all(backups_dir)?;
    let stamp = Local::now().format("%Y%m%d-%H%M%S").to_string();
    let name = format!("{prefix}-{stamp}.db");
    let dest = backups_dir.join(&name);

    // Ensure unique filename if called twice within same second
    let dest = if dest.exists() {
        let millis = chrono::Utc::now().timestamp_millis();
        backups_dir.join(format!("{prefix}-{stamp}-{millis}.db"))
    } else {
        dest
    };
    let final_name = dest
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("backup.db")
        .to_string();

    let escaped = dest.to_string_lossy().replace('\'', "''");
    conn.execute(&format!("VACUUM INTO '{escaped}'"), [])?;

    let meta = fs::metadata(&dest)?;
    let created_at = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as i64)
        .unwrap_or_else(|| chrono::Utc::now().timestamp_millis());

    rotate_backups(backups_dir)?;

    Ok(BackupInfo {
        name: final_name,
        path: dest.to_string_lossy().to_string(),
        size_bytes: meta.len(),
        created_at,
    })
}

pub fn ensure_daily_backup(conn: &Connection, backups_dir: &Path) -> Result<(), AppError> {
    fs::create_dir_all(backups_dir)?;
    let today_prefix = format!("auto-{}", Local::now().format("%Y%m%d"));
    let already = fs::read_dir(backups_dir)?
        .filter_map(|e| e.ok())
        .any(|e| {
            e.file_name()
                .to_str()
                .map(|n| n.starts_with(&today_prefix) && n.ends_with(".db"))
                .unwrap_or(false)
        });
    if !already {
        let _ = create_backup(conn, backups_dir, "auto")?;
    }
    Ok(())
}

pub fn list_backups(backups_dir: &Path) -> Result<Vec<BackupInfo>, AppError> {
    if !backups_dir.exists() {
        return Ok(Vec::new());
    }
    let mut items = Vec::new();
    for entry in fs::read_dir(backups_dir)? {
        let entry = entry?;
        let path = entry.path();
        if path.is_file() && path.extension().and_then(|e| e.to_str()) == Some("db") {
            let meta = entry.metadata()?;
            let created_at = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|d| d.as_millis() as i64)
                .unwrap_or(0);
            if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                items.push(BackupInfo {
                    name: name.to_string(),
                    path: path.to_string_lossy().to_string(),
                    size_bytes: meta.len(),
                    created_at,
                });
            }
        }
    }
    items.sort_by_key(|a| std::cmp::Reverse(a.created_at));
    Ok(items)
}

fn rotate_backups(backups_dir: &Path) -> Result<(), AppError> {
    let list = list_backups(backups_dir)?;
    for old in list.into_iter().skip(MAX_BACKUPS) {
        let _ = fs::remove_file(old.path);
    }
    Ok(())
}

pub fn restore_backup(paths: &AppPaths, name: &str) -> Result<(), AppError> {
    if name.contains('/') || name.contains('\\') || name.contains("..") {
        return Err(AppError::Validation("Invalid backup filename".into()));
    }
    let src = paths.backups_dir.join(name);
    if !src.exists() {
        return Err(AppError::NotFound(format!("Backup {name}")));
    }

    // Verify it is a valid SQLite database containing our schema
    {
        let check = Connection::open(&src)?;
        let count: i64 = check.query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='subjects'",
            [],
            |r| r.get(0),
        )?;
        if count == 0 {
            return Err(AppError::Validation("File is not a valid ExamTrack backup".into()));
        }
    }

    // Copy backup over live DB path and remove WAL/SHM sidecars before restart
    let wal = paths.db_path.with_extension("db-wal");
    let shm = paths.db_path.with_extension("db-shm");
    if wal.exists() {
        let _ = fs::remove_file(&wal);
    }
    if shm.exists() {
        let _ = fs::remove_file(&shm);
    }
    fs::copy(&src, &paths.db_path)?;
    Ok(())
}
