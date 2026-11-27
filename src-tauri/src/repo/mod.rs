use rusqlite::Connection;

pub mod assessments;
pub mod attachments;
pub mod calibration;
pub mod companies;
pub mod components;
pub mod errors;
pub mod parts;
pub mod settings;
pub mod subjects;
pub mod tasks;

/// Sync hook point (no-op in v1; future sync writes change files or sync logs here).
#[inline]
pub fn record_change_log(_conn: &Connection, _table: &str, _row_id: &str, _op: &str) {}
