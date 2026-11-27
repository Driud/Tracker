use crate::db::{new_id, now_ms};
use crate::error::AppError;
use crate::models::{Component, ComponentInput};
use crate::repo::record_change_log;
use rusqlite::{params, Connection, Row, Transaction};
use std::collections::HashSet;

fn map_component(row: &Row) -> rusqlite::Result<Component> {
    Ok(Component {
        id: row.get("id")?,
        subject_id: row.get("subject_id")?,
        kind: row.get("kind")?,
        name: row.get("name")?,
        max_marks: row.get("max_marks")?,
        weight_pct: row.get("weight_pct")?,
        duration_min: row.get("duration_min")?,
        reading_min: row.get("reading_min")?,
        exam_date: row.get("exam_date")?,
        override_pct: row.get("override_pct")?,
        sort_order: row.get("sort_order")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
        deleted_at: row.get("deleted_at")?,
    })
}

pub fn list_for_subject(conn: &Connection, subject_id: &str) -> Result<Vec<Component>, AppError> {
    let mut stmt = conn.prepare(
        "SELECT * FROM components
         WHERE subject_id = ?1 AND deleted_at IS NULL
         ORDER BY sort_order ASC, created_at ASC",
    )?;
    let rows = stmt.query_map(params![subject_id], map_component)?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn list_exam_for_subject(
    conn: &Connection,
    subject_id: &str,
) -> Result<Vec<Component>, AppError> {
    let mut stmt = conn.prepare(
        "SELECT * FROM components
         WHERE subject_id = ?1 AND kind = 'exam' AND deleted_at IS NULL
         ORDER BY sort_order ASC, created_at ASC",
    )?;
    let rows = stmt.query_map(params![subject_id], map_component)?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn save_in_tx(
    tx: &Transaction,
    subject_id: &str,
    items: &[ComponentInput],
    now: i64,
) -> Result<(), AppError> {
    let mut existing_ids = HashSet::new();
    {
        let mut stmt = tx.prepare(
            "SELECT id FROM components WHERE subject_id = ?1 AND deleted_at IS NULL",
        )?;
        let rows = stmt.query_map(params![subject_id], |r| r.get::<_, String>(0))?;
        for r in rows {
            existing_ids.insert(r?);
        }
    }

    let mut kept_ids = HashSet::new();
    for (idx, item) in items.iter().enumerate() {
        let name = item.name.trim();
        if name.is_empty() {
            return Err(AppError::Validation(
                "Component name cannot be empty".into(),
            ));
        }
        if item.kind != "exam" && item.kind != "sac" {
            return Err(AppError::Validation(format!(
                "Invalid component kind: {}",
                item.kind
            )));
        }
        if let Some(m) = item.max_marks {
            if m <= 0.0 {
                return Err(AppError::Validation(
                    "Max marks must be greater than 0".into(),
                ));
            }
        }

        if let Some(id) = item.id.as_ref().filter(|id| existing_ids.contains(*id)) {
            kept_ids.insert(id.clone());
            tx.execute(
                "UPDATE components SET
                    kind = ?1, name = ?2, max_marks = ?3, weight_pct = ?4,
                    duration_min = ?5, reading_min = ?6, exam_date = ?7,
                    override_pct = ?8, sort_order = ?9, updated_at = ?10
                 WHERE id = ?11 AND subject_id = ?12",
                params![
                    item.kind,
                    name,
                    item.max_marks,
                    item.weight_pct,
                    item.duration_min,
                    item.reading_min,
                    item.exam_date.as_deref().filter(|s| !s.is_empty()),
                    item.override_pct,
                    idx as i64,
                    now,
                    id,
                    subject_id
                ],
            )?;
            record_change_log(tx, "components", id, "update");
        } else {
            let id = new_id();
            kept_ids.insert(id.clone());
            tx.execute(
                "INSERT INTO components (
                    id, subject_id, kind, name, max_marks, weight_pct, duration_min,
                    reading_min, exam_date, override_pct, sort_order,
                    created_at, updated_at, deleted_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?12, NULL)",
                params![
                    id,
                    subject_id,
                    item.kind,
                    name,
                    item.max_marks,
                    item.weight_pct,
                    item.duration_min,
                    item.reading_min,
                    item.exam_date.as_deref().filter(|s| !s.is_empty()),
                    item.override_pct,
                    idx as i64,
                    now
                ],
            )?;
            record_change_log(tx, "components", &id, "insert");
        }
    }

    // Soft-delete removed components; historical assessment_parts keep their label & max_marks.
    for old_id in existing_ids {
        if !kept_ids.contains(&old_id) {
            tx.execute(
                "UPDATE components SET deleted_at = ?1, updated_at = ?1 WHERE id = ?2",
                params![now, old_id],
            )?;
            record_change_log(tx, "components", &old_id, "delete");
        }
    }

    Ok(())
}

pub fn save_replace_set(
    conn: &mut Connection,
    subject_id: &str,
    items: &[ComponentInput],
) -> Result<Vec<Component>, AppError> {
    let exists: bool = conn
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM subjects WHERE id = ?1 AND deleted_at IS NULL)",
            params![subject_id],
            |r| r.get(0),
        )?;
    if !exists {
        return Err(AppError::NotFound(format!("Subject {subject_id}")));
    }

    let tx = conn.transaction()?;
    save_in_tx(&tx, subject_id, items, now_ms())?;
    tx.commit()?;
    list_for_subject(conn, subject_id)
}
