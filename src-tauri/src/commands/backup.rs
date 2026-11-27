use crate::backup;
use crate::error::AppError;
use crate::models::BackupInfo;
use crate::state::AppState;
use tauri::{AppHandle, State};

#[tauri::command]
#[specta::specta]
pub async fn backup_now(state: State<'_, AppState>) -> Result<BackupInfo, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    backup::create_backup(&conn, &state.paths.backups_dir, "manual")
}

#[tauri::command]
#[specta::specta]
pub async fn backups_list(state: State<'_, AppState>) -> Result<Vec<BackupInfo>, AppError> {
    backup::list_backups(&state.paths.backups_dir)
}

#[tauri::command]
#[specta::specta]
pub async fn backup_restore(
    app: AppHandle,
    state: State<'_, AppState>,
    name: String,
) -> Result<(), AppError> {
    {
        let _conn = state.db.lock().map_err(AppError::lock)?;
        backup::restore_backup(&state.paths, &name)?;
    }
    app.restart();
}
