use crate::error::AppError;
use crate::models::{ErrorEntry, ErrorEntryView, ErrorFilter, ErrorPatch, NewErrorEntry};
use crate::repo;
use crate::review::ReviewOutcome;
use crate::state::AppState;
use tauri::State;

#[tauri::command]
#[specta::specta]
pub async fn errors_list(
    state: State<'_, AppState>,
    filter: ErrorFilter,
) -> Result<Vec<ErrorEntryView>, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::errors::list(&conn, &filter)
}

#[tauri::command]
#[specta::specta]
pub async fn error_create(
    state: State<'_, AppState>,
    input: NewErrorEntry,
) -> Result<ErrorEntry, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::errors::create(&conn, &input)
}

#[tauri::command]
#[specta::specta]
pub async fn error_update(
    state: State<'_, AppState>,
    id: String,
    patch: ErrorPatch,
) -> Result<ErrorEntry, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::errors::update(&conn, &id, &patch)
}

#[tauri::command]
#[specta::specta]
pub async fn error_reorder(
    state: State<'_, AppState>,
    assessment_id: String,
    ids: Vec<String>,
) -> Result<(), AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::errors::reorder(&mut conn, &assessment_id, &ids)
}

#[tauri::command]
#[specta::specta]
pub async fn error_review(
    state: State<'_, AppState>,
    id: String,
    outcome: ReviewOutcome,
) -> Result<ErrorEntry, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::errors::review(&conn, &id, outcome)
}

#[tauri::command]
#[specta::specta]
pub async fn error_delete(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::errors::delete(&mut conn, &id)
}

#[tauri::command]
#[specta::specta]
pub async fn error_restore(state: State<'_, AppState>, id: String) -> Result<ErrorEntry, AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::errors::restore(&mut conn, &id)
}
