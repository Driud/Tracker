use crate::error::AppError;
use crate::models::{
    AssessmentDetail, AssessmentFilter, AssessmentPart, AssessmentPatch, AssessmentRow,
    NewAssessment, PartInput,
};
use crate::repo;
use crate::state::AppState;
use tauri::State;

#[tauri::command]
#[specta::specta]
pub async fn assessments_list(
    state: State<'_, AppState>,
    filter: AssessmentFilter,
) -> Result<Vec<AssessmentRow>, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::assessments::list(&conn, &filter)
}

#[tauri::command]
#[specta::specta]
pub async fn assessment_get(
    state: State<'_, AppState>,
    id: String,
) -> Result<AssessmentDetail, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::assessments::get_detail(&conn, &id)
}

#[tauri::command]
#[specta::specta]
pub async fn assessment_create(
    state: State<'_, AppState>,
    input: NewAssessment,
) -> Result<AssessmentDetail, AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::assessments::create(&mut conn, &input)
}

#[tauri::command]
#[specta::specta]
pub async fn assessment_update(
    state: State<'_, AppState>,
    id: String,
    patch: AssessmentPatch,
) -> Result<AssessmentDetail, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::assessments::update(&conn, &id, &patch)
}

#[tauri::command]
#[specta::specta]
pub async fn assessment_duplicate(
    state: State<'_, AppState>,
    id: String,
) -> Result<AssessmentDetail, AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::assessments::duplicate(&mut conn, &id)
}

#[tauri::command]
#[specta::specta]
pub async fn assessment_delete(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::assessments::delete(&mut conn, &id)
}

#[tauri::command]
#[specta::specta]
pub async fn assessment_restore(
    state: State<'_, AppState>,
    id: String,
) -> Result<AssessmentDetail, AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::assessments::restore(&mut conn, &id)
}

#[tauri::command]
#[specta::specta]
pub async fn part_upsert(
    state: State<'_, AppState>,
    input: PartInput,
) -> Result<AssessmentPart, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::parts::upsert(&conn, &input)
}

#[tauri::command]
#[specta::specta]
pub async fn part_delete(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::parts::delete(&conn, &id)
}

#[tauri::command]
#[specta::specta]
pub async fn parts_reorder(
    state: State<'_, AppState>,
    assessment_id: String,
    ids: Vec<String>,
) -> Result<(), AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::parts::reorder(&mut conn, &assessment_id, &ids)
}
