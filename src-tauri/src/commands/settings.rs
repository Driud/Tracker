use crate::error::AppError;
use crate::models::{AppPathsInfo, SettingEntry};
use crate::repo;
use crate::state::AppState;
use tauri::State;

#[tauri::command]
#[specta::specta]
pub async fn settings_get_all(state: State<'_, AppState>) -> Result<Vec<SettingEntry>, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::settings::get_all(&conn)
}

#[tauri::command]
#[specta::specta]
pub async fn setting_set(
    state: State<'_, AppState>,
    key: String,
    value: String,
) -> Result<(), AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::settings::set(&conn, &key, &value)
}

#[tauri::command]
#[specta::specta]
pub async fn app_paths_get(state: State<'_, AppState>) -> Result<AppPathsInfo, AppError> {
    Ok(AppPathsInfo {
        app_data_dir: state.paths.app_data_dir.to_string_lossy().to_string(),
        db_path: state.paths.db_path.to_string_lossy().to_string(),
        attachments_dir: state.paths.attachments_dir.to_string_lossy().to_string(),
        backups_dir: state.paths.backups_dir.to_string_lossy().to_string(),
    })
}
