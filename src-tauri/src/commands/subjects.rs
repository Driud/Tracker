use crate::error::AppError;
use crate::models::{
    CalibrationPoint, CalibrationPointInput, Company, CompanyInput, Component, ComponentInput,
    SubjectDeletePreview, SubjectDetail, SubjectInput, SubjectSummary, SubjectUpdateInput,
};
use crate::repo;
use crate::state::AppState;
use tauri::State;

#[tauri::command]
#[specta::specta]
pub async fn subjects_list(
    state: State<'_, AppState>,
    include_archived: bool,
) -> Result<Vec<SubjectSummary>, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::subjects::list(&conn, include_archived)
}

#[tauri::command]
#[specta::specta]
pub async fn subject_get(state: State<'_, AppState>, id: String) -> Result<SubjectDetail, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::subjects::get_detail(&conn, &id)
}

#[tauri::command]
#[specta::specta]
pub async fn subject_create(
    state: State<'_, AppState>,
    input: SubjectInput,
) -> Result<SubjectDetail, AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::subjects::create(&mut conn, &input)
}

#[tauri::command]
#[specta::specta]
pub async fn subject_update(
    state: State<'_, AppState>,
    id: String,
    input: SubjectUpdateInput,
) -> Result<SubjectDetail, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::subjects::update_clearable(&conn, &id, &input)
}

#[tauri::command]
#[specta::specta]
pub async fn subject_reorder(state: State<'_, AppState>, ids: Vec<String>) -> Result<(), AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::subjects::reorder(&mut conn, &ids)
}

#[tauri::command]
#[specta::specta]
pub async fn subject_archive(
    state: State<'_, AppState>,
    id: String,
    archived: bool,
) -> Result<(), AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::subjects::set_archived(&conn, &id, archived)
}

#[tauri::command]
#[specta::specta]
pub async fn subject_delete_preview(
    state: State<'_, AppState>,
    id: String,
) -> Result<SubjectDeletePreview, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::subjects::delete_preview(&conn, &id)
}

#[tauri::command]
#[specta::specta]
pub async fn subject_delete(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::subjects::delete_cascade(&mut conn, &id)
}

#[tauri::command]
#[specta::specta]
pub async fn subject_restore(
    state: State<'_, AppState>,
    id: String,
) -> Result<SubjectDetail, AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::subjects::restore_cascade(&mut conn, &id)
}

#[tauri::command]
#[specta::specta]
pub async fn components_save(
    state: State<'_, AppState>,
    subject_id: String,
    items: Vec<ComponentInput>,
) -> Result<Vec<Component>, AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::components::save_replace_set(&mut conn, &subject_id, &items)
}

#[tauri::command]
#[specta::specta]
pub async fn calibration_save(
    state: State<'_, AppState>,
    subject_id: String,
    points: Vec<CalibrationPointInput>,
) -> Result<Vec<CalibrationPoint>, AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::calibration::save(&mut conn, &subject_id, &points)
}

#[tauri::command]
#[specta::specta]
pub async fn companies_list(state: State<'_, AppState>) -> Result<Vec<Company>, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::companies::list(&conn)
}

#[tauri::command]
#[specta::specta]
pub async fn company_upsert(
    state: State<'_, AppState>,
    input: CompanyInput,
) -> Result<Company, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::companies::upsert(&conn, &input)
}

#[tauri::command]
#[specta::specta]
pub async fn company_merge(
    state: State<'_, AppState>,
    from_id: String,
    into_id: String,
) -> Result<(), AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::companies::merge(&mut conn, &from_id, &into_id)
}

#[tauri::command]
#[specta::specta]
pub async fn company_delete(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::companies::delete(&mut conn, &id)
}
