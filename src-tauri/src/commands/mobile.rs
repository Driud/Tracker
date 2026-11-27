use crate::error::AppError;
use crate::mobile_upload;
use crate::models::MobileUploadSession;
use crate::state::AppState;
use tauri::{AppHandle, State};

#[tauri::command]
#[specta::specta]
pub async fn mobile_upload_start(
    app: AppHandle,
    state: State<'_, AppState>,
    error_entry_id: Option<String>,
    assessment_id: Option<String>,
) -> Result<MobileUploadSession, AppError> {
    mobile_upload::start_session(
        app,
        &state.mobile_upload,
        state.paths.clone(),
        error_entry_id,
        assessment_id,
    )
}

#[tauri::command]
#[specta::specta]
pub async fn mobile_upload_stop(state: State<'_, AppState>) -> Result<(), AppError> {
    mobile_upload::stop_session(&state.mobile_upload);
    Ok(())
}
