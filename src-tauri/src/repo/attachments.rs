use crate::db::{new_id, now_ms};
use crate::error::AppError;
use crate::models::AttachmentInfo;
use crate::repo::record_change_log;
use image::ImageFormat;
use rusqlite::{params, Connection};
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use std::fs;
use std::io::Cursor;
use std::path::Path;

const MAX_IMAGE_WIDTH: u32 = 2400;

pub fn import_bytes(
    conn: &Connection,
    attachments_dir: &Path,
    bytes: &[u8],
    mime: Option<&str>,
    error_entry_id: Option<&str>,
    assessment_id: Option<&str>,
) -> Result<AttachmentInfo, AppError> {
    fs::create_dir_all(attachments_dir)?;

    let guessed_format = image::guess_format(bytes).ok().or_else(|| {
        mime.and_then(|m| match m {
            "image/png" => Some(ImageFormat::Png),
            "image/jpeg" | "image/jpg" => Some(ImageFormat::Jpeg),
            "image/webp" => Some(ImageFormat::WebP),
            _ => None,
        })
    });
    let format = guessed_format.unwrap_or(ImageFormat::Png);

    let img = image::load_from_memory(bytes)
        .map_err(|e| AppError::Image(format!("Could not decode image: {e}")))?;

    let (w, h, final_bytes, ext) = if img.width() > MAX_IMAGE_WIDTH {
        let resized = img.resize(
            MAX_IMAGE_WIDTH,
            u32::MAX,
            image::imageops::FilterType::Lanczos3,
        );
        let mut buf = Vec::new();
        let target_fmt = match format {
            ImageFormat::Jpeg => ImageFormat::Jpeg,
            ImageFormat::WebP => ImageFormat::WebP,
            _ => ImageFormat::Png,
        };
        let ext_str = match target_fmt {
            ImageFormat::Jpeg => "jpg",
            ImageFormat::WebP => "webp",
            _ => "png",
        };
        resized
            .write_to(&mut Cursor::new(&mut buf), target_fmt)
            .map_err(|e| AppError::Image(format!("Could not encode image: {e}")))?;
        (resized.width(), resized.height(), buf, ext_str)
    } else {
        let ext_str = match format {
            ImageFormat::Jpeg => "jpg",
            ImageFormat::WebP => "webp",
            _ => "png",
        };
        if matches!(
            format,
            ImageFormat::Png | ImageFormat::Jpeg | ImageFormat::WebP
        ) {
            (img.width(), img.height(), bytes.to_vec(), ext_str)
        } else {
            let mut buf = Vec::new();
            img.write_to(&mut Cursor::new(&mut buf), ImageFormat::Png)
                .map_err(|e| AppError::Image(format!("Could not encode PNG: {e}")))?;
            (img.width(), img.height(), buf, "png")
        }
    };

    let mut hasher = Sha256::new();
    hasher.update(&final_bytes);
    let sha256 = hex::encode(hasher.finalize());

    let filename = format!("{sha256}.{ext}");
    let dest = attachments_dir.join(&filename);
    if !dest.exists() {
        fs::write(&dest, &final_bytes)?;
    }

    let id = new_id();
    let now = now_ms();
    conn.execute(
        "INSERT INTO attachments (
            id, error_entry_id, assessment_id, sha256, ext, width, height, bytes,
            created_at, updated_at, deleted_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9, NULL)",
        params![
            id,
            error_entry_id,
            assessment_id,
            sha256,
            ext,
            w as i64,
            h as i64,
            final_bytes.len() as i64,
            now
        ],
    )?;
    record_change_log(conn, "attachments", &id, "insert");

    Ok(AttachmentInfo {
        id,
        sha256,
        ext: ext.to_string(),
        width: Some(w as i64),
        height: Some(h as i64),
        bytes: Some(final_bytes.len() as i64),
        file_path: dest.to_string_lossy().to_string(),
    })
}

/// Garbage-collect attachment files on disk that are no longer referenced by any row in `attachments`.
pub fn gc(conn: &Connection, attachments_dir: &Path) -> Result<usize, AppError> {
    if !attachments_dir.exists() {
        return Ok(0);
    }
    let mut active_files = HashSet::new();
    let mut stmt = conn.prepare("SELECT sha256, ext FROM attachments")?;
    let rows = stmt.query_map([], |r| {
        Ok(format!("{}.{}", r.get::<_, String>(0)?, r.get::<_, String>(1)?))
    })?;
    for r in rows {
        active_files.insert(r?);
    }

    let mut tstmt = conn.prepare(
        "SELECT sha256, ext FROM task_attachments WHERE kind = 'file' AND sha256 IS NOT NULL AND ext IS NOT NULL",
    )?;
    let trows = tstmt.query_map([], |r| {
        Ok(format!("{}.{}", r.get::<_, String>(0)?, r.get::<_, String>(1)?))
    })?;
    for r in trows {
        active_files.insert(r?);
    }

    let mut removed = 0usize;
    for entry in fs::read_dir(attachments_dir)? {
        let entry = entry?;
        if entry.file_type()?.is_file() {
            if let Some(name) = entry.file_name().to_str() {
                if !active_files.contains(name) {
                    fs::remove_file(entry.path())?;
                    removed += 1;
                }
            }
        }
    }
    Ok(removed)
}
