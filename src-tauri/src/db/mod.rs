use crate::error::AppError;
use crate::state::AppPaths;
use chrono::Utc;
use rusqlite::{params, Connection};
use std::fs;
use uuid::Uuid;

const MIGRATION_0001: &str = include_str!("../../migrations/0001_init.sql");
const MIGRATION_0002: &str = include_str!("../../migrations/0002_tasks.sql");
const MIGRATION_0003: &str = include_str!("../../migrations/0003_task_urgency.sql");

pub const STARTER_COMPANIES: &[(&str, &str)] = &[
    ("VCAA", "blue"),
    ("NEAP", "purple"),
    ("Insight", "green"),
    ("TSSM", "orange"),
    ("Kilbaha", "red"),
    ("MAV", "pink"),
    ("Engage Education", "yellow"),
    ("Itute", "brown"),
    ("Heffernan", "gray"),
    ("Checkpoints", "blue"),
    ("Access Education", "green"),
    ("Lisachem", "purple"),
    ("School (internal)", "gray"),
];

pub const STARTER_SCHOOLS: &[(&str, &str)] = &[
    ("GWSC", "gray"),
    ("JMSS", "gray"),
    ("Contour", "gray"),
    ("Melbourne High", "gray"),
    ("Mac.Rob", "gray"),
    ("Nossal", "gray"),
    ("Suzanne Cory", "gray"),
    ("Scotch College", "gray"),
    ("Haileybury", "gray"),
    ("Trinity Grammar", "gray"),
    ("Balwyn High", "gray"),
    ("McKinnon SC", "gray"),
    ("Box Hill High", "gray"),
];

pub fn now_ms() -> i64 {
    Utc::now().timestamp_millis()
}

pub fn new_id() -> String {
    Uuid::now_v7().to_string()
}

pub fn open_and_init(paths: &AppPaths) -> Result<(Connection, String), AppError> {
    fs::create_dir_all(&paths.app_data_dir)?;
    fs::create_dir_all(&paths.attachments_dir)?;
    fs::create_dir_all(&paths.backups_dir)?;

    let conn = Connection::open(&paths.db_path)?;
    configure_connection(&conn)?;
    run_migrations(&conn)?;
    let device_id = ensure_seeds(&conn)?;
    Ok((conn, device_id))
}

#[cfg(test)]
pub fn open_in_memory() -> Result<(Connection, String), AppError> {
    let conn = Connection::open_in_memory()?;
    configure_connection(&conn)?;
    run_migrations(&conn)?;
    let device_id = ensure_seeds(&conn)?;
    Ok((conn, device_id))
}

pub fn configure_connection(conn: &Connection) -> Result<(), AppError> {
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA foreign_keys = ON;
         PRAGMA busy_timeout = 3000;",
    )?;
    Ok(())
}

pub fn run_migrations(conn: &Connection) -> Result<(), AppError> {
    let version: i64 = conn.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    if version < 1 {
        conn.execute_batch(MIGRATION_0001)?;
        conn.execute_batch("PRAGMA user_version = 1;")?;
    }
    if version < 2 {
        conn.execute_batch(MIGRATION_0002)?;
        conn.execute_batch("PRAGMA user_version = 2;")?;
    }
    if version < 3 {
        conn.execute_batch(MIGRATION_0003)?;
        conn.execute_batch("PRAGMA user_version = 3;")?;
    }
    Ok(())
}

pub fn ensure_seeds(conn: &Connection) -> Result<String, AppError> {
    let now = now_ms();

    let existing_device: Option<String> = conn
        .query_row(
            "SELECT value FROM settings WHERE key = 'device_id'",
            [],
            |r| r.get(0),
        )
        .ok();

    let device_id = match existing_device {
        Some(id) => id,
        None => {
            let id = new_id();
            conn.execute(
                "INSERT INTO settings (key, value, updated_at) VALUES ('device_id', ?1, ?2)",
                params![id, now],
            )?;
            id
        }
    };

    // Only seed starter companies on a completely fresh companies table (when never seeded).
    // ZERO subjects are ever seeded — subjects table MUST start empty.
    let seeded_companies: Option<String> = conn
        .query_row(
            "SELECT value FROM settings WHERE key = 'seeded_companies_v1'",
            [],
            |r| r.get(0),
        )
        .ok();

    if seeded_companies.is_none() {
        let count: i64 = conn.query_row("SELECT COUNT(*) FROM companies", [], |r| r.get(0))?;
        if count == 0 {
            for (name, color) in STARTER_COMPANIES {
                conn.execute(
                    "INSERT INTO companies (id, name, color, created_at, updated_at, deleted_at)
                     VALUES (?1, ?2, ?3, ?4, ?4, NULL)",
                    params![new_id(), name, color, now],
                )?;
            }
        }
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES ('seeded_companies_v1', '1', ?1)",
            params![now],
        )?;
    }

    let seeded_schools: Option<String> = conn
        .query_row(
            "SELECT value FROM settings WHERE key = 'seeded_schools_v2'",
            [],
            |r| r.get(0),
        )
        .ok();

    if seeded_schools.is_none() {
        for (name, color) in STARTER_SCHOOLS {
            let exists: i64 = conn.query_row(
                "SELECT COUNT(*) FROM companies WHERE LOWER(name) = LOWER(?1) AND deleted_at IS NULL",
                params![name],
                |r| r.get(0),
            )?;
            if exists == 0 {
                conn.execute(
                    "INSERT INTO companies (id, name, color, created_at, updated_at, deleted_at)
                     VALUES (?1, ?2, ?3, ?4, ?4, NULL)",
                    params![new_id(), name, color, now],
                )?;
            }
        }
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES ('seeded_schools_v2', '1', ?1)",
            params![now],
        )?;
    }

    Ok(device_id)
}
