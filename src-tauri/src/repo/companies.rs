use crate::db::{new_id, now_ms};
use crate::error::AppError;
use crate::models::{Company, CompanyInput};
use crate::repo::record_change_log;
use rusqlite::{params, Connection, OptionalExtension, Row};

fn map_company(row: &Row) -> rusqlite::Result<Company> {
    Ok(Company {
        id: row.get("id")?,
        name: row.get("name")?,
        color: row.get("color")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
        deleted_at: row.get("deleted_at")?,
    })
}

pub fn list(conn: &Connection) -> Result<Vec<Company>, AppError> {
    let mut stmt = conn.prepare(
        "SELECT * FROM companies WHERE deleted_at IS NULL ORDER BY LOWER(name) ASC",
    )?;
    let rows = stmt.query_map([], map_company)?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn upsert(conn: &Connection, input: &CompanyInput) -> Result<Company, AppError> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::Validation("Company name cannot be empty".into()));
    }
    let now = now_ms();

    if let Some(id) = &input.id {
        let changed = conn.execute(
            "UPDATE companies SET name = ?1, color = ?2, updated_at = ?3
             WHERE id = ?4 AND deleted_at IS NULL",
            params![name, input.color, now, id],
        )?;
        if changed == 0 {
            return Err(AppError::NotFound(format!("Company {id}")));
        }
        record_change_log(conn, "companies", id, "update");
        return conn
            .query_row("SELECT * FROM companies WHERE id = ?1", params![id], map_company)
            .map_err(AppError::from);
    }

    // If a non-deleted company with same case-insensitive name exists, return it
    if let Some(existing) = conn
        .query_row(
            "SELECT * FROM companies WHERE LOWER(name) = LOWER(?1) AND deleted_at IS NULL",
            params![name],
            map_company,
        )
        .optional()?
    {
        return Ok(existing);
    }

    let id = new_id();
    conn.execute(
        "INSERT INTO companies (id, name, color, created_at, updated_at, deleted_at)
         VALUES (?1, ?2, ?3, ?4, ?4, NULL)",
        params![id, name, input.color, now],
    )?;
    record_change_log(conn, "companies", &id, "insert");
    conn.query_row("SELECT * FROM companies WHERE id = ?1", params![id], map_company)
        .map_err(AppError::from)
}

pub fn merge(conn: &mut Connection, from_id: &str, into_id: &str) -> Result<(), AppError> {
    if from_id == into_id {
        return Err(AppError::Validation("Cannot merge a company into itself".into()));
    }
    let tx = conn.transaction()?;
    let now = now_ms();
    tx.execute(
        "UPDATE assessments SET company_id = ?1, updated_at = ?2
         WHERE company_id = ?3 AND deleted_at IS NULL",
        params![into_id, now, from_id],
    )?;
    tx.execute(
        "UPDATE companies SET deleted_at = ?1, updated_at = ?1 WHERE id = ?2 AND deleted_at IS NULL",
        params![now, from_id],
    )?;
    record_change_log(&tx, "companies", from_id, "delete");
    tx.commit()?;
    Ok(())
}

pub fn delete(conn: &mut Connection, id: &str) -> Result<(), AppError> {
    let tx = conn.transaction()?;
    let now = now_ms();
    tx.execute(
        "UPDATE assessments SET company_id = NULL, updated_at = ?1 WHERE company_id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    let changed = tx.execute(
        "UPDATE companies SET deleted_at = ?1, updated_at = ?1 WHERE id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    if changed == 0 {
        return Err(AppError::NotFound(format!("Company {id}")));
    }
    record_change_log(&tx, "companies", id, "delete");
    tx.commit()?;
    Ok(())
}
