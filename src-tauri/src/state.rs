use crate::mobile_upload::MobileUploadHandle;
use rusqlite::Connection;
use std::path::PathBuf;
use std::sync::Mutex;

#[derive(Debug, Clone)]
pub struct AppPaths {
    pub app_data_dir: PathBuf,
    pub db_path: PathBuf,
    pub attachments_dir: PathBuf,
    pub backups_dir: PathBuf,
}

pub struct AppState {
    pub db: Mutex<Connection>,
    pub paths: AppPaths,
    pub device_id: String,
    pub mobile_upload: Mutex<Option<MobileUploadHandle>>,
}
