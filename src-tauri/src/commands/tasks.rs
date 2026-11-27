use crate::error::AppError;
use crate::models::{NewTask, SubtaskPatch, TaskAttachment, TaskDetail, TaskFilter, TaskPatch, TaskRow, TaskSubtask};
use crate::repo;
use crate::state::AppState;
use tauri::{AppHandle, State};
use tauri_plugin_opener::OpenerExt;

#[tauri::command]
#[specta::specta]
pub async fn tasks_list(
    state: State<'_, AppState>,
    filter: TaskFilter,
) -> Result<Vec<TaskRow>, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::tasks::list(&conn, &filter)
}

#[tauri::command]
#[specta::specta]
pub async fn task_get(state: State<'_, AppState>, id: String) -> Result<TaskDetail, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::tasks::get_detail(&conn, &id)
}

#[tauri::command]
#[specta::specta]
pub async fn task_create(
    state: State<'_, AppState>,
    input: NewTask,
) -> Result<TaskDetail, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::tasks::create(&conn, &input)
}

#[tauri::command]
#[specta::specta]
pub async fn task_update(
    state: State<'_, AppState>,
    id: String,
    patch: TaskPatch,
) -> Result<TaskDetail, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::tasks::update(&conn, &id, &patch)
}

#[tauri::command]
#[specta::specta]
pub async fn task_delete(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::tasks::delete(&mut conn, &id)
}

#[tauri::command]
#[specta::specta]
pub async fn task_restore(state: State<'_, AppState>, id: String) -> Result<TaskDetail, AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    repo::tasks::restore(&mut conn, &id)
}

#[tauri::command]
#[specta::specta]
pub async fn subtask_create(
    state: State<'_, AppState>,
    task_id: String,
    title: String,
) -> Result<TaskSubtask, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::tasks::subtask_create(&conn, &task_id, &title)
}

#[tauri::command]
#[specta::specta]
pub async fn subtask_update(
    state: State<'_, AppState>,
    id: String,
    patch: SubtaskPatch,
) -> Result<TaskSubtask, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::tasks::subtask_update(&conn, &id, &patch)
}

#[tauri::command]
#[specta::specta]
pub async fn subtask_delete(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::tasks::subtask_delete(&conn, &id)
}

#[tauri::command]
#[specta::specta]
pub async fn task_attachment_add_file_path(
    state: State<'_, AppState>,
    task_id: String,
    path: String,
) -> Result<TaskAttachment, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::tasks::attachment_add_file_path(&conn, &state.paths.attachments_dir, &task_id, &path)
}

#[tauri::command]
#[specta::specta]
pub async fn task_attachment_add_file_bytes(
    state: State<'_, AppState>,
    task_id: String,
    name: String,
    bytes: Vec<u8>,
    mime: Option<String>,
) -> Result<TaskAttachment, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::tasks::attachment_add_file_bytes(
        &conn,
        &state.paths.attachments_dir,
        &task_id,
        &name,
        &bytes,
        mime.as_deref(),
    )
}

#[tauri::command]
#[specta::specta]
pub async fn task_attachment_add_url(
    state: State<'_, AppState>,
    task_id: String,
    name: Option<String>,
    url: String,
) -> Result<TaskAttachment, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::tasks::attachment_add_url(&conn, &task_id, name.as_deref(), &url)
}

#[tauri::command]
#[specta::specta]
pub async fn task_attachment_delete(
    state: State<'_, AppState>,
    id: String,
) -> Result<(), AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    repo::tasks::attachment_delete(&conn, &id)
}

#[tauri::command]
#[specta::specta]
pub async fn task_attachment_open(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
) -> Result<(), AppError> {
    let att = {
        let conn = state.db.lock().map_err(AppError::lock)?;
        repo::tasks::attachment_get(&conn, &id)?
    };
    if att.kind == "url" {
        let url = att
            .url
            .ok_or_else(|| AppError::NotFound("Attachment URL missing".into()))?;
        app.opener()
            .open_url(url, None::<&str>)
            .map_err(|e| AppError::Io(std::io::Error::other(e.to_string())))?;
    } else {
        let sha = att
            .sha256
            .ok_or_else(|| AppError::NotFound("Attachment hash missing".into()))?;
        let ext = att.ext.unwrap_or_else(|| "bin".to_string());
        let file_path = state.paths.attachments_dir.join(format!("{sha}.{ext}"));
        app.opener()
            .open_path(file_path.to_string_lossy().to_string(), None::<&str>)
            .map_err(|e| AppError::Io(std::io::Error::other(e.to_string())))?;
    }
    Ok(())
}
