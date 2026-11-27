use crate::db::{new_id, now_ms};
use crate::error::AppError;
use crate::models::{
    Subject, SubjectDeletePreview, SubjectDetail, SubjectInput, SubjectSummary,
    SubjectUpdateInput,
};
use crate::repo::{calibration, components, record_change_log};
use rusqlite::{params, Connection, OptionalExtension, Row};

fn map_subject(row: &Row) -> rusqlite::Result<Subject> {
    Ok(Subject {
        id: row.get("id")?,
        name: row.get("name")?,
        short_name: row.get("short_name")?,
        icon: row.get("icon")?,
        color: row.get("color")?,
        units: row.get("units")?,
        academic_year: row.get("academic_year")?,
        exam_date: row.get("exam_date")?,
        target_study_score: row.get("target_study_score")?,
        ss_recency_mode: row.get("ss_recency_mode")?,
        ss_recency_value: row.get("ss_recency_value")?,
        sort_order: row.get("sort_order")?,
        archived: row.get::<_, i64>("archived")? != 0,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
        deleted_at: row.get("deleted_at")?,
    })
}

pub fn list(conn: &Connection, include_archived: bool) -> Result<Vec<SubjectSummary>, AppError> {
    let sql = if include_archived {
        "SELECT s.*,
          (SELECT COUNT(*) FROM components c WHERE c.subject_id = s.id AND c.deleted_at IS NULL AND c.kind = 'exam') AS paper_count,
          (SELECT COALESCE(SUM(c.weight_pct), 0) FROM components c WHERE c.subject_id = s.id AND c.deleted_at IS NULL) AS total_weight_pct,
          (SELECT COUNT(*) FROM assessments a WHERE a.subject_id = s.id AND a.deleted_at IS NULL) AS assessment_count
         FROM subjects s
         WHERE s.deleted_at IS NULL
         ORDER BY s.archived ASC, s.sort_order ASC, s.created_at ASC"
    } else {
        "SELECT s.*,
          (SELECT COUNT(*) FROM components c WHERE c.subject_id = s.id AND c.deleted_at IS NULL AND c.kind = 'exam') AS paper_count,
          (SELECT COALESCE(SUM(c.weight_pct), 0) FROM components c WHERE c.subject_id = s.id AND c.deleted_at IS NULL) AS total_weight_pct,
          (SELECT COUNT(*) FROM assessments a WHERE a.subject_id = s.id AND a.deleted_at IS NULL) AS assessment_count
         FROM subjects s
         WHERE s.deleted_at IS NULL AND s.archived = 0
         ORDER BY s.sort_order ASC, s.created_at ASC"
    };

    let mut stmt = conn.prepare(sql)?;
    let rows = stmt.query_map([], |row| {
        Ok(SubjectSummary {
            subject: map_subject(row)?,
            paper_count: row.get("paper_count")?,
            total_weight_pct: row.get("total_weight_pct")?,
            assessment_count: row.get("assessment_count")?,
        })
    })?;

    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn get_by_id(conn: &Connection, id: &str) -> Result<Subject, AppError> {
    conn.query_row(
        "SELECT * FROM subjects WHERE id = ?1 AND deleted_at IS NULL",
        params![id],
        map_subject,
    )
    .optional()?
    .ok_or_else(|| AppError::NotFound(format!("Subject {id}")))
}

pub fn get_detail(conn: &Connection, id: &str) -> Result<SubjectDetail, AppError> {
    let subject = get_by_id(conn, id)?;
    let comps = components::list_for_subject(conn, id)?;
    let cal = calibration::list_for_subject(conn, id)?;
    Ok(SubjectDetail {
        subject,
        components: comps,
        calibration_points: cal,
    })
}

pub fn create(conn: &mut Connection, input: &SubjectInput) -> Result<SubjectDetail, AppError> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::Validation("Subject name cannot be empty".into()));
    }
    let tx = conn.transaction()?;
    let now = now_ms();
    let id = new_id();
    let max_order: i64 = tx
        .query_row(
            "SELECT COALESCE(MAX(sort_order), -1) FROM subjects WHERE deleted_at IS NULL",
            [],
            |r| r.get(0),
        )
        .unwrap_or(-1);

    let mode = input
        .ss_recency_mode
        .clone()
        .unwrap_or_else(|| "last_n".to_string());
    let val = input.ss_recency_value.unwrap_or(5);

    tx.execute(
        "INSERT INTO subjects (
            id, name, short_name, icon, color, units, academic_year, exam_date,
            target_study_score, ss_recency_mode, ss_recency_value, sort_order, archived,
            created_at, updated_at, deleted_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, 0, ?13, ?13, NULL)",
        params![
            id,
            name,
            input.short_name.as_deref().map(str::trim).filter(|s| !s.is_empty()),
            input.icon.as_deref().filter(|s| !s.is_empty()),
            input.color,
            input.units.as_deref().map(str::trim).filter(|s| !s.is_empty()),
            input.academic_year,
            input.exam_date.as_deref().filter(|s| !s.is_empty()),
            input.target_study_score,
            mode,
            val,
            max_order + 1,
            now
        ],
    )?;
    record_change_log(&tx, "subjects", &id, "insert");

    components::save_in_tx(&tx, &id, &input.components, now)?;
    tx.commit()?;
    get_detail(conn, &id)
}

pub fn update_clearable(
    conn: &Connection,
    id: &str,
    input: &SubjectUpdateInput,
) -> Result<SubjectDetail, AppError> {
    let trimmed = input.name.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Subject name cannot be empty".into()));
    }
    let now = now_ms();
    let changed = conn.execute(
        "UPDATE subjects SET
            name = ?1, short_name = ?2, icon = ?3, color = ?4, units = ?5,
            academic_year = ?6, exam_date = ?7, target_study_score = ?8,
            ss_recency_mode = ?9, ss_recency_value = ?10, updated_at = ?11
         WHERE id = ?12 AND deleted_at IS NULL",
        params![
            trimmed,
            input.short_name.as_deref().map(str::trim).filter(|s| !s.is_empty()),
            input.icon.as_deref().filter(|s| !s.is_empty()),
            input.color,
            input.units.as_deref().map(str::trim).filter(|s| !s.is_empty()),
            input.academic_year,
            input.exam_date.as_deref().filter(|s| !s.is_empty()),
            input.target_study_score,
            input.ss_recency_mode,
            input.ss_recency_value,
            now,
            id
        ],
    )?;
    if changed == 0 {
        return Err(AppError::NotFound(format!("Subject {id}")));
    }
    record_change_log(conn, "subjects", id, "update");
    get_detail(conn, id)
}

pub fn reorder(conn: &mut Connection, ids: &[String]) -> Result<(), AppError> {
    let tx = conn.transaction()?;
    let now = now_ms();
    for (idx, id) in ids.iter().enumerate() {
        tx.execute(
            "UPDATE subjects SET sort_order = ?1, updated_at = ?2 WHERE id = ?3 AND deleted_at IS NULL",
            params![idx as i64, now, id],
        )?;
        record_change_log(&tx, "subjects", id, "update");
    }
    tx.commit()?;
    Ok(())
}

pub fn set_archived(conn: &Connection, id: &str, archived: bool) -> Result<(), AppError> {
    let now = now_ms();
    let changed = conn.execute(
        "UPDATE subjects SET archived = ?1, updated_at = ?2 WHERE id = ?3 AND deleted_at IS NULL",
        params![if archived { 1 } else { 0 }, now, id],
    )?;
    if changed == 0 {
        return Err(AppError::NotFound(format!("Subject {id}")));
    }
    record_change_log(conn, "subjects", id, "update");
    Ok(())
}

pub fn delete_preview(conn: &Connection, id: &str) -> Result<SubjectDeletePreview, AppError> {
    let assessments_count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM assessments WHERE subject_id = ?1 AND deleted_at IS NULL",
        params![id],
        |r| r.get(0),
    )?;
    let errors_count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM error_entries e
         JOIN assessments a ON a.id = e.assessment_id
         WHERE a.subject_id = ?1 AND a.deleted_at IS NULL AND e.deleted_at IS NULL",
        params![id],
        |r| r.get(0),
    )?;
    Ok(SubjectDeletePreview {
        assessments_count,
        errors_count,
    })
}

/// Cascading soft delete with a single shared `deleted_at` timestamp across the subject and all
/// its active children so `restore` brings back the exact set together.
pub fn delete_cascade(conn: &mut Connection, id: &str) -> Result<(), AppError> {
    let tx = conn.transaction()?;
    let now = now_ms();

    let changed = tx.execute(
        "UPDATE subjects SET deleted_at = ?1, updated_at = ?1 WHERE id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    if changed == 0 {
        return Err(AppError::NotFound(format!("Subject {id}")));
    }

    tx.execute(
        "UPDATE components SET deleted_at = ?1, updated_at = ?1 WHERE subject_id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    tx.execute(
        "UPDATE calibration_points SET deleted_at = ?1, updated_at = ?1 WHERE subject_id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    tx.execute(
        "UPDATE attachments SET deleted_at = ?1, updated_at = ?1
         WHERE deleted_at IS NULL AND (
           assessment_id IN (SELECT id FROM assessments WHERE subject_id = ?2 AND deleted_at IS NULL)
           OR error_entry_id IN (
             SELECT e.id FROM error_entries e
             JOIN assessments a ON a.id = e.assessment_id
             WHERE a.subject_id = ?2 AND a.deleted_at IS NULL
           )
         )",
        params![now, id],
    )?;
    tx.execute(
        "UPDATE error_entries SET deleted_at = ?1, updated_at = ?1
         WHERE deleted_at IS NULL AND assessment_id IN (
           SELECT id FROM assessments WHERE subject_id = ?2 AND deleted_at IS NULL
         )",
        params![now, id],
    )?;
    tx.execute(
        "UPDATE assessment_parts SET deleted_at = ?1, updated_at = ?1
         WHERE deleted_at IS NULL AND assessment_id IN (
           SELECT id FROM assessments WHERE subject_id = ?2 AND deleted_at IS NULL
         )",
        params![now, id],
    )?;
    tx.execute(
        "UPDATE assessments SET deleted_at = ?1, updated_at = ?1 WHERE subject_id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;

    record_change_log(&tx, "subjects", id, "delete");
    tx.commit()?;
    Ok(())
}

pub fn restore_cascade(conn: &mut Connection, id: &str) -> Result<SubjectDetail, AppError> {
    let tx = conn.transaction()?;
    let deleted_at: Option<i64> = tx
        .query_row(
            "SELECT deleted_at FROM subjects WHERE id = ?1",
            params![id],
            |r| r.get(0),
        )
        .optional()?
        .flatten();

    let ts = deleted_at.ok_or_else(|| AppError::NotFound(format!("Deleted subject {id}")))?;
    let now = now_ms();

    tx.execute(
        "UPDATE subjects SET deleted_at = NULL, updated_at = ?1 WHERE id = ?2 AND deleted_at = ?3",
        params![now, id, ts],
    )?;
    tx.execute(
        "UPDATE components SET deleted_at = NULL, updated_at = ?1 WHERE subject_id = ?2 AND deleted_at = ?3",
        params![now, id, ts],
    )?;
    tx.execute(
        "UPDATE calibration_points SET deleted_at = NULL, updated_at = ?1 WHERE subject_id = ?2 AND deleted_at = ?3",
        params![now, id, ts],
    )?;
    tx.execute(
        "UPDATE assessments SET deleted_at = NULL, updated_at = ?1 WHERE subject_id = ?2 AND deleted_at = ?3",
        params![now, id, ts],
    )?;
    tx.execute(
        "UPDATE assessment_parts SET deleted_at = NULL, updated_at = ?1
         WHERE deleted_at = ?2 AND assessment_id IN (SELECT id FROM assessments WHERE subject_id = ?3)",
        params![now, ts, id],
    )?;
    tx.execute(
        "UPDATE error_entries SET deleted_at = NULL, updated_at = ?1
         WHERE deleted_at = ?2 AND assessment_id IN (SELECT id FROM assessments WHERE subject_id = ?3)",
        params![now, ts, id],
    )?;
    tx.execute(
        "UPDATE attachments SET deleted_at = NULL, updated_at = ?1
         WHERE deleted_at = ?2 AND (
           assessment_id IN (SELECT id FROM assessments WHERE subject_id = ?3)
           OR error_entry_id IN (
             SELECT e.id FROM error_entries e
             JOIN assessments a ON a.id = e.assessment_id
             WHERE a.subject_id = ?3
           )
         )",
        params![now, ts, id],
    )?;

    record_change_log(&tx, "subjects", id, "restore");
    tx.commit()?;
    get_detail(conn, id)
}
