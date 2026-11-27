use crate::error::AppError;
use crate::models::AttachmentInfo;
use crate::repo;
use crate::state::AppState;
use std::fs;
use tauri::State;

#[tauri::command]
#[specta::specta]
pub async fn attachment_import_bytes(
    state: State<'_, AppState>,
    bytes: Vec<u8>,
    mime: Option<String>,
    error_entry_id: Option<String>,
    assessment_id: Option<String>,
) -> Result<AttachmentInfo, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::attachments::import_bytes(
        &conn,
        &state.paths.attachments_dir,
        &bytes,
        mime.as_deref(),
        error_entry_id.as_deref(),
        assessment_id.as_deref(),
    )
}

#[tauri::command]
#[specta::specta]
pub async fn attachment_import_path(
    state: State<'_, AppState>,
    path: String,
    error_entry_id: Option<String>,
    assessment_id: Option<String>,
) -> Result<AttachmentInfo, AppError> {
    let bytes = fs::read(&path)?;
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::attachments::import_bytes(
        &conn,
        &state.paths.attachments_dir,
        &bytes,
        None,
        error_entry_id.as_deref(),
        assessment_id.as_deref(),
    )
}

#[tauri::command]
#[specta::specta]
pub async fn attachments_gc(state: State<'_, AppState>) -> Result<u32, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    let count = repo::attachments::gc(&conn, &state.paths.attachments_dir)?;
    Ok(count as u32)
}
