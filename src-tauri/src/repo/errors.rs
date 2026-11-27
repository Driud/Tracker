use crate::db::{new_id, now_ms};
use crate::error::AppError;
use crate::models::{ErrorEntry, ErrorEntryView, ErrorFilter, ErrorPatch, NewErrorEntry};
use crate::repo::record_change_log;
use crate::review::{next_review_schedule, ReviewOutcome};
use chrono::Local;
use rusqlite::{params, Connection, OptionalExtension, Row};

fn map_error(row: &Row) -> rusqlite::Result<ErrorEntry> {
    Ok(ErrorEntry {
        id: row.get("id")?,
        assessment_id: row.get("assessment_id")?,
        part_id: row.get("part_id")?,
        question_ref: row.get("question_ref")?,
        marks_lost: row.get("marks_lost")?,
        content_json: row.get("content_json")?,
        content_text: row.get("content_text")?,
        status: row.get("status")?,
        review_box: row.get("review_box")?,
        next_review_on: row.get("next_review_on")?,
        last_reviewed_at: row.get("last_reviewed_at")?,
        review_count: row.get("review_count")?,
        sort_order: row.get("sort_order")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
        deleted_at: row.get("deleted_at")?,
    })
}

pub fn list_for_assessment(
    conn: &Connection,
    assessment_id: &str,
) -> Result<Vec<ErrorEntry>, AppError> {
    let mut stmt = conn.prepare(
        "SELECT * FROM error_entries
         WHERE assessment_id = ?1 AND deleted_at IS NULL
         ORDER BY sort_order ASC, created_at ASC",
    )?;
    let rows = stmt.query_map(params![assessment_id], map_error)?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn list(conn: &Connection, filter: &ErrorFilter) -> Result<Vec<ErrorEntryView>, AppError> {
    let mut sql = String::from(
        "SELECT e.*,
                a.subject_id,
                a.title AS assessment_title,
                s.name AS subject_name,
                s.icon AS subject_icon,
                s.color AS subject_color,
                p.label AS part_label
         FROM error_entries e
         JOIN assessments a ON a.id = e.assessment_id AND a.deleted_at IS NULL
         JOIN subjects s ON s.id = a.subject_id AND s.deleted_at IS NULL AND s.archived = 0
         LEFT JOIN assessment_parts p ON p.id = e.part_id AND p.deleted_at IS NULL
         WHERE e.deleted_at IS NULL",
    );

    let mut bind_vals: Vec<rusqlite::types::Value> = Vec::new();
    let mut add_cond = |cond: &str, val: rusqlite::types::Value| {
        bind_vals.push(val);
        sql.push_str(&format!(" AND {} ?{}", cond, bind_vals.len()));
    };

    if let Some(sid) = filter.subject_id.as_deref().filter(|s| !s.is_empty()) {
        add_cond("a.subject_id =", sid.to_string().into());
    }
    if let Some(aid) = filter.assessment_id.as_deref().filter(|s| !s.is_empty()) {
        add_cond("e.assessment_id =", aid.to_string().into());
    }
    if let Some(pid) = filter.part_id.as_deref().filter(|s| !s.is_empty()) {
        add_cond("e.part_id =", pid.to_string().into());
    }
    if let Some(st) = filter.status.as_deref().filter(|s| !s.is_empty()) {
        add_cond("e.status =", st.to_string().into());
    }
    if let Some(due) = filter.due_on_or_before.as_deref().filter(|s| !s.is_empty()) {
        bind_vals.push(due.to_string().into());
        let idx = bind_vals.len();
        sql.push_str(&format!(
            " AND e.status != 'resolved' AND e.next_review_on IS NOT NULL AND e.next_review_on <= ?{idx}"
        ));
    }
    if let Some(q) = filter.query.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let like = format!("%{q}%");
        bind_vals.push(like.clone().into());
        let i1 = bind_vals.len();
        bind_vals.push(like.clone().into());
        let i2 = bind_vals.len();
        bind_vals.push(like.into());
        let i3 = bind_vals.len();
        sql.push_str(&format!(
            " AND (e.question_ref LIKE ?{i1} OR COALESCE(e.content_text, '') LIKE ?{i2} OR a.title LIKE ?{i3})"
        ));
    }

    sql.push_str(" ORDER BY COALESCE(e.next_review_on, '9999-99-99') ASC, e.sort_order ASC, e.created_at DESC");

    let mut stmt = conn.prepare(&sql)?;
    let params_refs: Vec<&dyn rusqlite::ToSql> =
        bind_vals.iter().map(|v| v as &dyn rusqlite::ToSql).collect();
    let rows = stmt.query_map(params_refs.as_slice(), |row| {
        Ok(ErrorEntryView {
            error: map_error(row)?,
            subject_id: row.get("subject_id")?,
            subject_name: row.get("subject_name")?,
            subject_icon: row.get("subject_icon")?,
            subject_color: row.get("subject_color")?,
            assessment_title: row.get("assessment_title")?,
            part_label: row.get("part_label")?,
        })
    })?;

    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn create(conn: &Connection, input: &NewErrorEntry) -> Result<ErrorEntry, AppError> {
    let now = now_ms();
    let id = new_id();
    let max_order: i64 = conn
        .query_row(
            "SELECT COALESCE(MAX(sort_order), -1) FROM error_entries WHERE assessment_id = ?1 AND deleted_at IS NULL",
            params![input.assessment_id],
            |r| r.get(0),
        )
        .unwrap_or(-1);

    let status = input.status.clone().unwrap_or_else(|| "open".to_string());
    let today = Local::now().date_naive().format("%Y-%m-%d").to_string();
    let next_review = if status == "resolved" {
        None
    } else {
        Some(today)
    };

    conn.execute(
        "INSERT INTO error_entries (
            id, assessment_id, part_id, question_ref, marks_lost, content_json,
            content_text, status, review_box, next_review_on, last_reviewed_at,
            review_count, sort_order, created_at, updated_at, deleted_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 0, ?9, NULL, 0, ?10, ?11, ?11, NULL)",
        params![
            id,
            input.assessment_id,
            input.part_id.as_deref().filter(|s| !s.is_empty()),
            input.question_ref.as_deref().unwrap_or("").trim(),
            input.marks_lost,
            input.content_json,
            input.content_text,
            status,
            next_review,
            max_order + 1,
            now
        ],
    )?;
    record_change_log(conn, "error_entries", &id, "insert");
    get_by_id(conn, &id)
}

pub fn get_by_id(conn: &Connection, id: &str) -> Result<ErrorEntry, AppError> {
    conn.query_row(
        "SELECT * FROM error_entries WHERE id = ?1 AND deleted_at IS NULL",
        params![id],
        map_error,
    )
    .optional()?
    .ok_or_else(|| AppError::NotFound(format!("Error entry {id}")))
}

pub fn update(conn: &Connection, id: &str, patch: &ErrorPatch) -> Result<ErrorEntry, AppError> {
    let existing = get_by_id(conn, id)?;
    let now = now_ms();

    let part_id = match &patch.part_id {
        Some(v) => v.as_deref().filter(|s| !s.is_empty()).map(str::to_string),
        None => existing.part_id,
    };
    let question_ref = patch
        .question_ref
        .as_deref()
        .map(str::trim)
        .unwrap_or(existing.question_ref.as_str());
    let marks_lost = match patch.marks_lost {
        Some(v) => v,
        None => existing.marks_lost,
    };
    let content_json = match &patch.content_json {
        Some(v) => v.clone(),
        None => existing.content_json,
    };
    let content_text = match &patch.content_text {
        Some(v) => v.clone(),
        None => existing.content_text,
    };
    let status = patch.status.clone().unwrap_or(existing.status);
    if !matches!(status.as_str(), "open" | "reviewing" | "resolved") {
        return Err(AppError::Validation(format!("Invalid status: {status}")));
    }

    let next_review_on = match &patch.next_review_on {
        Some(v) => v.clone(),
        None => {
            if status == "resolved" {
                None
            } else if existing.next_review_on.is_none() {
                Some(Local::now().date_naive().format("%Y-%m-%d").to_string())
            } else {
                existing.next_review_on
            }
        }
    };

    conn.execute(
        "UPDATE error_entries SET
            part_id = ?1, question_ref = ?2, marks_lost = ?3,
            content_json = ?4, content_text = ?5, status = ?6,
            next_review_on = ?7, updated_at = ?8
         WHERE id = ?9 AND deleted_at IS NULL",
        params![
            part_id,
            question_ref,
            marks_lost,
            content_json,
            content_text,
            status,
            next_review_on,
            now,
            id
        ],
    )?;
    record_change_log(conn, "error_entries", id, "update");
    get_by_id(conn, id)
}

pub fn reorder(conn: &mut Connection, assessment_id: &str, ids: &[String]) -> Result<(), AppError> {
    let tx = conn.transaction()?;
    let now = now_ms();
    for (idx, id) in ids.iter().enumerate() {
        tx.execute(
            "UPDATE error_entries SET sort_order = ?1, updated_at = ?2
             WHERE id = ?3 AND assessment_id = ?4 AND deleted_at IS NULL",
            params![idx as i64, now, id, assessment_id],
        )?;
    }
    tx.commit()?;
    Ok(())
}

pub fn review(
    conn: &Connection,
    id: &str,
    outcome: ReviewOutcome,
) -> Result<ErrorEntry, AppError> {
    let existing = get_by_id(conn, id)?;
    let today = Local::now().date_naive();
    let sched = next_review_schedule(existing.review_box, outcome, today);
    let now = now_ms();

    conn.execute(
        "UPDATE error_entries SET
            status = ?1, review_box = ?2, next_review_on = ?3,
            last_reviewed_at = ?4, review_count = review_count + 1, updated_at = ?4
         WHERE id = ?5 AND deleted_at IS NULL",
        params![
            sched.status,
            sched.review_box,
            sched.next_review_on,
            now,
            id
        ],
    )?;
    record_change_log(conn, "error_entries", id, "update");
    get_by_id(conn, id)
}

pub fn delete(conn: &mut Connection, id: &str) -> Result<(), AppError> {
    let tx = conn.transaction()?;
    let now = now_ms();
    let changed = tx.execute(
        "UPDATE error_entries SET deleted_at = ?1, updated_at = ?1 WHERE id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    if changed == 0 {
        return Err(AppError::NotFound(format!("Error entry {id}")));
    }
    tx.execute(
        "UPDATE attachments SET deleted_at = ?1, updated_at = ?1 WHERE error_entry_id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    record_change_log(&tx, "error_entries", id, "delete");
    tx.commit()?;
    Ok(())
}

pub fn restore(conn: &mut Connection, id: &str) -> Result<ErrorEntry, AppError> {
    let tx = conn.transaction()?;
    let deleted_at: Option<i64> = tx
        .query_row(
            "SELECT deleted_at FROM error_entries WHERE id = ?1",
            params![id],
            |r| r.get(0),
        )
        .optional()?
        .flatten();
    let ts = deleted_at.ok_or_else(|| AppError::NotFound(format!("Deleted error {id}")))?;
    let now = now_ms();

    tx.execute(
        "UPDATE error_entries SET deleted_at = NULL, updated_at = ?1 WHERE id = ?2 AND deleted_at = ?3",
        params![now, id, ts],
    )?;
    tx.execute(
        "UPDATE attachments SET deleted_at = NULL, updated_at = ?1 WHERE error_entry_id = ?2 AND deleted_at = ?3",
        params![now, id, ts],
    )?;
    record_change_log(&tx, "error_entries", id, "restore");
    tx.commit()?;
    get_by_id(conn, id)
}
