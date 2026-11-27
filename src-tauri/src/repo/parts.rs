use crate::db::{new_id, now_ms};
use crate::error::AppError;
use crate::models::{AssessmentPart, PartInput};
use crate::repo::record_change_log;
use rusqlite::{params, Connection, OptionalExtension, Row, Transaction};

pub fn map_part(row: &Row) -> rusqlite::Result<AssessmentPart> {
    Ok(AssessmentPart {
        id: row.get("id")?,
        assessment_id: row.get("assessment_id")?,
        component_id: row.get("component_id")?,
        label: row.get("label")?,
        marks: row.get("marks")?,
        max_marks: row.get("max_marks")?,
        date_sat: row.get("date_sat")?,
        time_taken_min: row.get("time_taken_min")?,
        sort_order: row.get("sort_order")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
        deleted_at: row.get("deleted_at")?,
    })
}

pub fn list_for_assessment(
    conn: &Connection,
    assessment_id: &str,
) -> Result<Vec<AssessmentPart>, AppError> {
    let mut stmt = conn.prepare(
        "SELECT * FROM assessment_parts
         WHERE assessment_id = ?1 AND deleted_at IS NULL
         ORDER BY sort_order ASC, created_at ASC",
    )?;
    let rows = stmt.query_map(params![assessment_id], map_part)?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

#[allow(clippy::too_many_arguments)]
pub fn insert_in_tx(
    tx: &Transaction,
    assessment_id: &str,
    component_id: Option<&str>,
    label: &str,
    marks: Option<f64>,
    max_marks: f64,
    date_sat: Option<&str>,
    time_taken_min: Option<i64>,
    sort_order: i64,
    now: i64,
) -> Result<String, AppError> {
    if max_marks <= 0.0 {
        return Err(AppError::Validation(
            "Max marks must be greater than 0".into(),
        ));
    }
    let id = new_id();
    tx.execute(
        "INSERT INTO assessment_parts (
            id, assessment_id, component_id, label, marks, max_marks, date_sat,
            time_taken_min, sort_order, created_at, updated_at, deleted_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10, NULL)",
        params![
            id,
            assessment_id,
            component_id,
            label.trim(),
            marks,
            max_marks,
            date_sat.filter(|s| !s.is_empty()),
            time_taken_min,
            sort_order,
            now
        ],
    )?;
    record_change_log(tx, "assessment_parts", &id, "insert");
    Ok(id)
}

pub fn upsert(conn: &Connection, input: &PartInput) -> Result<AssessmentPart, AppError> {
    if input.max_marks <= 0.0 {
        return Err(AppError::Validation(
            "Max marks must be greater than 0".into(),
        ));
    }
    let label = input.label.trim();
    if label.is_empty() {
        return Err(AppError::Validation("Part label cannot be empty".into()));
    }
    let now = now_ms();

    if let Some(id) = &input.id {
        let changed = conn.execute(
            "UPDATE assessment_parts SET
                component_id = ?1, label = ?2, marks = ?3, max_marks = ?4,
                date_sat = ?5, time_taken_min = ?6, updated_at = ?7
             WHERE id = ?8 AND assessment_id = ?9 AND deleted_at IS NULL",
            params![
                input.component_id,
                label,
                input.marks,
                input.max_marks,
                input.date_sat.as_deref().filter(|s| !s.is_empty()),
                input.time_taken_min,
                now,
                id,
                input.assessment_id
            ],
        )?;
        if changed == 0 {
            return Err(AppError::NotFound(format!("Part {id}")));
        }
        record_change_log(conn, "assessment_parts", id, "update");
        return conn
            .query_row(
                "SELECT * FROM assessment_parts WHERE id = ?1",
                params![id],
                map_part,
            )
            .map_err(AppError::from);
    }

    let max_order: i64 = conn
        .query_row(
            "SELECT COALESCE(MAX(sort_order), -1) FROM assessment_parts WHERE assessment_id = ?1 AND deleted_at IS NULL",
            params![input.assessment_id],
            |r| r.get(0),
        )
        .unwrap_or(-1);

    let id = new_id();
    conn.execute(
        "INSERT INTO assessment_parts (
            id, assessment_id, component_id, label, marks, max_marks, date_sat,
            time_taken_min, sort_order, created_at, updated_at, deleted_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10, NULL)",
        params![
            id,
            input.assessment_id,
            input.component_id,
            label,
            input.marks,
            input.max_marks,
            input.date_sat.as_deref().filter(|s| !s.is_empty()),
            input.time_taken_min,
            max_order + 1,
            now
        ],
    )?;
    record_change_log(conn, "assessment_parts", &id, "insert");
    conn.query_row(
        "SELECT * FROM assessment_parts WHERE id = ?1",
        params![id],
        map_part,
    )
    .map_err(AppError::from)
}

pub fn delete(conn: &Connection, id: &str) -> Result<(), AppError> {
    let now = now_ms();
    let changed = conn.execute(
        "UPDATE assessment_parts SET deleted_at = ?1, updated_at = ?1 WHERE id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    if changed == 0 {
        return Err(AppError::NotFound(format!("Part {id}")));
    }
    // Detach errors pointing to this deleted part so they remain visible on the assessment
    conn.execute(
        "UPDATE error_entries SET part_id = NULL, updated_at = ?1 WHERE part_id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    record_change_log(conn, "assessment_parts", id, "delete");
    Ok(())
}

pub fn reorder(conn: &mut Connection, assessment_id: &str, ids: &[String]) -> Result<(), AppError> {
    let tx = conn.transaction()?;
    let now = now_ms();
    for (idx, id) in ids.iter().enumerate() {
        tx.execute(
            "UPDATE assessment_parts SET sort_order = ?1, updated_at = ?2
             WHERE id = ?3 AND assessment_id = ?4 AND deleted_at IS NULL",
            params![idx as i64, now, id, assessment_id],
        )?;
    }
    tx.commit()?;
    Ok(())
}

pub fn get_by_id(conn: &Connection, id: &str) -> Result<Option<AssessmentPart>, AppError> {
    conn.query_row(
        "SELECT * FROM assessment_parts WHERE id = ?1 AND deleted_at IS NULL",
        params![id],
        map_part,
    )
    .optional()
    .map_err(AppError::from)
}
