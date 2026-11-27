use crate::db::now_ms;
use crate::error::AppError;
use crate::models::SettingEntry;
use rusqlite::{params, Connection};

pub fn get_all(conn: &Connection) -> Result<Vec<SettingEntry>, AppError> {
    let mut stmt = conn.prepare("SELECT key, value, updated_at FROM settings ORDER BY key ASC")?;
    let rows = stmt.query_map([], |row| {
        Ok(SettingEntry {
            key: row.get(0)?,
            value: row.get(1)?,
            updated_at: row.get(2)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn set(conn: &Connection, key: &str, value: &str) -> Result<(), AppError> {
    let now = now_ms();
    conn.execute(
        "INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?1, ?2, ?3)",
        params![key, value, now],
    )?;
    Ok(())
}

pub fn get_opt(conn: &Connection, key: &str) -> Result<Option<String>, AppError> {
    let mut stmt = conn.prepare("SELECT value FROM settings WHERE key = ?1")?;
    let mut rows = stmt.query(params![key])?;
    if let Some(row) = rows.next()? {
        Ok(Some(row.get(0)?))
    } else {
        Ok(None)
    }
}
