use crate::db::{new_id, now_ms};
use crate::error::AppError;
use crate::models::{
    NewTask, SubtaskPatch, Task, TaskAttachment, TaskDetail, TaskFilter, TaskPatch, TaskRow,
    TaskSubtask,
};
use crate::repo::record_change_log;
use rusqlite::{params, Connection, OptionalExtension, Row};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs;
use std::path::Path;

const MAX_TASK_FILE_BYTES: usize = 50 * 1024 * 1024;

pub fn map_task(row: &Row) -> rusqlite::Result<Task> {
    Ok(Task {
        id: row.get("id")?,
        title: row.get("title")?,
        subject_id: row.get("subject_id")?,
        status: row.get("status")?,
        due_date: row.get("due_date")?,
        notes: row.get("notes")?,
        urgency: row.get("urgency")?,
        urgency_color: row.get("urgency_color")?,
        sort_order: row.get("sort_order")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
        deleted_at: row.get("deleted_at")?,
    })
}

pub fn map_subtask(row: &Row) -> rusqlite::Result<TaskSubtask> {
    Ok(TaskSubtask {
        id: row.get("id")?,
        task_id: row.get("task_id")?,
        title: row.get("title")?,
        completed: row.get::<_, i64>("completed")? != 0,
        sort_order: row.get("sort_order")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
        deleted_at: row.get("deleted_at")?,
    })
}

pub fn map_attachment(row: &Row) -> rusqlite::Result<TaskAttachment> {
    Ok(TaskAttachment {
        id: row.get("id")?,
        task_id: row.get("task_id")?,
        kind: row.get("kind")?,
        name: row.get("name")?,
        url: row.get("url")?,
        sha256: row.get("sha256")?,
        ext: row.get("ext")?,
        mime: row.get("mime")?,
        bytes: row.get("bytes")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
        deleted_at: row.get("deleted_at")?,
    })
}

pub fn get_by_id(conn: &Connection, id: &str) -> Result<Task, AppError> {
    conn.query_row(
        "SELECT * FROM tasks WHERE id = ?1 AND deleted_at IS NULL",
        params![id],
        map_task,
    )
    .optional()?
    .ok_or_else(|| AppError::NotFound(format!("Task {id}")))
}

pub fn get_detail(conn: &Connection, id: &str) -> Result<TaskDetail, AppError> {
    let task = get_by_id(conn, id)?;

    let mut subtasks = Vec::new();
    {
        let mut stmt = conn.prepare(
            "SELECT * FROM task_subtasks
             WHERE task_id = ?1 AND deleted_at IS NULL
             ORDER BY sort_order ASC, created_at ASC",
        )?;
        let rows = stmt.query_map(params![id], map_subtask)?;
        for r in rows {
            subtasks.push(r?);
        }
    }

    let mut attachments = Vec::new();
    {
        let mut stmt = conn.prepare(
            "SELECT * FROM task_attachments
             WHERE task_id = ?1 AND deleted_at IS NULL
             ORDER BY created_at DESC",
        )?;
        let rows = stmt.query_map(params![id], map_attachment)?;
        for r in rows {
            attachments.push(r?);
        }
    }

    Ok(TaskDetail {
        task,
        subtasks,
        attachments,
    })
}

pub fn list(conn: &Connection, filter: &TaskFilter) -> Result<Vec<TaskRow>, AppError> {
    let mut sql = String::from(
        "SELECT t.*, s.name AS subject_name, s.icon AS subject_icon
         FROM tasks t
         LEFT JOIN subjects s ON s.id = t.subject_id AND s.deleted_at IS NULL
         WHERE t.deleted_at IS NULL",
    );

    let mut bind_vals: Vec<rusqlite::types::Value> = Vec::new();
    if let Some(st) = filter.status.as_deref().filter(|s| !s.is_empty()) {
        if st == "active" {
            sql.push_str(" AND t.status != 'done'");
        } else {
            bind_vals.push(st.to_string().into());
            sql.push_str(&format!(" AND t.status = ?{}", bind_vals.len()));
        }
    }
    let mut add_cond = |cond: &str, val: rusqlite::types::Value| {
        bind_vals.push(val);
        sql.push_str(&format!(" AND {} ?{}", cond, bind_vals.len()));
    };

    if let Some(sid) = filter.subject_id.as_deref().filter(|s| !s.is_empty()) {
        add_cond("t.subject_id =", sid.to_string().into());
    }
    if let Some(urg) = filter.urgency.as_deref().filter(|s| !s.is_empty()) {
        add_cond("t.urgency =", urg.to_string().into());
    }
    if let Some(q) = filter.query.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let like = format!("%{q}%");
        bind_vals.push(like.clone().into());
        let i1 = bind_vals.len();
        bind_vals.push(like.into());
        let i2 = bind_vals.len();
        sql.push_str(&format!(
            " AND (t.title LIKE ?{i1} OR COALESCE(t.notes, '') LIKE ?{i2})"
        ));
    }

    sql.push_str(
        " ORDER BY CASE WHEN t.status = 'done' THEN 1 ELSE 0 END ASC,
                   COALESCE(t.due_date, '9999-99-99') ASC,
                   t.sort_order ASC,
                   t.created_at DESC",
    );

    struct RawTaskRow {
        task: Task,
        subject_name: Option<String>,
        subject_icon: Option<String>,
    }

    let mut stmt = conn.prepare(&sql)?;
    let params_refs: Vec<&dyn rusqlite::ToSql> =
        bind_vals.iter().map(|v| v as &dyn rusqlite::ToSql).collect();
    let rows = stmt.query_map(params_refs.as_slice(), |row| {
        Ok(RawTaskRow {
            task: map_task(row)?,
            subject_name: row.get("subject_name")?,
            subject_icon: row.get("subject_icon")?,
        })
    })?;

    let mut raw_rows = Vec::new();
    for r in rows {
        raw_rows.push(r?);
    }
    if raw_rows.is_empty() {
        return Ok(Vec::new());
    }

    let mut sub_map: HashMap<String, (i64, i64)> = HashMap::new();
    {
        let mut s = conn.prepare(
            "SELECT task_id,
                    SUM(CASE WHEN completed != 0 THEN 1 ELSE 0 END) AS done_cnt,
                    COUNT(*) AS total_cnt
             FROM task_subtasks
             WHERE deleted_at IS NULL
             GROUP BY task_id",
        )?;
        let rows = s.query_map([], |r| {
            Ok((
                r.get::<_, String>(0)?,
                (r.get::<_, i64>(1)?, r.get::<_, i64>(2)?),
            ))
        })?;
        for r in rows {
            let (tid, counts) = r?;
            sub_map.insert(tid, counts);
        }
    }

    let mut att_map: HashMap<String, i64> = HashMap::new();
    {
        let mut s = conn.prepare(
            "SELECT task_id, COUNT(*) FROM task_attachments
             WHERE deleted_at IS NULL
             GROUP BY task_id",
        )?;
        let rows = s.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?)))?;
        for r in rows {
            let (tid, cnt) = r?;
            att_map.insert(tid, cnt);
        }
    }

    Ok(raw_rows
        .into_iter()
        .map(|raw| {
            let tid = raw.task.id.clone();
            let (done, total) = sub_map.get(&tid).copied().unwrap_or((0, 0));
            let att_cnt = att_map.get(&tid).copied().unwrap_or(0);
            TaskRow {
                task: raw.task,
                subject_name: raw.subject_name,
                subject_icon: raw.subject_icon,
                subtasks_done: done,
                subtasks_total: total,
                attachments_count: att_cnt,
            }
        })
        .collect())
}

pub fn create(conn: &Connection, input: &NewTask) -> Result<TaskDetail, AppError> {
    let title = input.title.trim();
    if title.is_empty() {
        return Err(AppError::Validation("Task title cannot be empty".into()));
    }
    let now = now_ms();
    let id = new_id();
    let max_order: i64 = conn
        .query_row(
            "SELECT COALESCE(MAX(sort_order), -1) FROM tasks WHERE deleted_at IS NULL",
            [],
            |r| r.get(0),
        )
        .unwrap_or(-1);

    conn.execute(
        "INSERT INTO tasks (
            id, title, subject_id, status, due_date, notes, urgency, urgency_color, sort_order,
            created_at, updated_at, deleted_at
         ) VALUES (?1, ?2, ?3, 'todo', ?4, NULL, ?5, ?6, ?7, ?8, ?8, NULL)",
        params![
            id,
            title,
            input.subject_id.as_deref().filter(|s| !s.is_empty()),
            input.due_date.as_deref().filter(|s| !s.is_empty()),
            input.urgency.as_deref().map(str::trim).filter(|s| !s.is_empty()),
            input.urgency_color.as_deref().map(str::trim).filter(|s| !s.is_empty()),
            max_order + 1,
            now
        ],
    )?;
    record_change_log(conn, "tasks", &id, "insert");
    get_detail(conn, &id)
}

pub fn update(conn: &Connection, id: &str, patch: &TaskPatch) -> Result<TaskDetail, AppError> {
    let existing = get_by_id(conn, id)?;
    let now = now_ms();

    let title = patch
        .title
        .as_deref()
        .map(str::trim)
        .unwrap_or(existing.title.as_str());
    if title.is_empty() {
        return Err(AppError::Validation("Task title cannot be empty".into()));
    }
    let subject_id = match &patch.subject_id {
        Some(v) => v.as_deref().filter(|s| !s.is_empty()).map(str::to_string),
        None => existing.subject_id,
    };
    let status = patch.status.clone().unwrap_or(existing.status);
    if !matches!(status.as_str(), "todo" | "in_progress" | "done") {
        return Err(AppError::Validation(format!("Invalid task status: {status}")));
    }
    let due_date = match &patch.due_date {
        Some(v) => v.as_deref().filter(|s| !s.is_empty()).map(str::to_string),
        None => existing.due_date,
    };
    let notes = match &patch.notes {
        Some(v) => v.clone(),
        None => existing.notes,
    };
    let urgency = match &patch.urgency {
        Some(v) => v.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(str::to_string),
        None => existing.urgency,
    };
    let urgency_color = match &patch.urgency_color {
        Some(v) => v.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(str::to_string),
        None => existing.urgency_color,
    };

    conn.execute(
        "UPDATE tasks SET
            title = ?1, subject_id = ?2, status = ?3, due_date = ?4, notes = ?5,
            urgency = ?6, urgency_color = ?7, updated_at = ?8
         WHERE id = ?9 AND deleted_at IS NULL",
        params![
            title,
            subject_id,
            status,
            due_date,
            notes,
            urgency,
            urgency_color,
            now,
            id
        ],
    )?;
    record_change_log(conn, "tasks", id, "update");
    get_detail(conn, id)
}

pub fn delete(conn: &mut Connection, id: &str) -> Result<(), AppError> {
    let tx = conn.transaction()?;
    let now = now_ms();
    let changed = tx.execute(
        "UPDATE tasks SET deleted_at = ?1, updated_at = ?1 WHERE id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    if changed == 0 {
        return Err(AppError::NotFound(format!("Task {id}")));
    }
    tx.execute(
        "UPDATE task_subtasks SET deleted_at = ?1, updated_at = ?1 WHERE task_id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    tx.execute(
        "UPDATE task_attachments SET deleted_at = ?1, updated_at = ?1 WHERE task_id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    record_change_log(&tx, "tasks", id, "delete");
    tx.commit()?;
    Ok(())
}

pub fn restore(conn: &mut Connection, id: &str) -> Result<TaskDetail, AppError> {
    let tx = conn.transaction()?;
    let deleted_at: Option<i64> = tx
        .query_row("SELECT deleted_at FROM tasks WHERE id = ?1", params![id], |r| {
            r.get(0)
        })
        .optional()?
        .flatten();
    let ts = deleted_at.ok_or_else(|| AppError::NotFound(format!("Deleted task {id}")))?;
    let now = now_ms();

    tx.execute(
        "UPDATE tasks SET deleted_at = NULL, updated_at = ?1 WHERE id = ?2 AND deleted_at = ?3",
        params![now, id, ts],
    )?;
    tx.execute(
        "UPDATE task_subtasks SET deleted_at = NULL, updated_at = ?1 WHERE task_id = ?2 AND deleted_at = ?3",
        params![now, id, ts],
    )?;
    tx.execute(
        "UPDATE task_attachments SET deleted_at = NULL, updated_at = ?1 WHERE task_id = ?2 AND deleted_at = ?3",
        params![now, id, ts],
    )?;
    record_change_log(&tx, "tasks", id, "restore");
    tx.commit()?;
    get_detail(conn, id)
}

pub fn subtask_create(conn: &Connection, task_id: &str, title: &str) -> Result<TaskSubtask, AppError> {
    let _task = get_by_id(conn, task_id)?;
    let trimmed = title.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Subtask title cannot be empty".into()));
    }
    let now = now_ms();
    let id = new_id();
    let max_order: i64 = conn
        .query_row(
            "SELECT COALESCE(MAX(sort_order), -1) FROM task_subtasks WHERE task_id = ?1 AND deleted_at IS NULL",
            params![task_id],
            |r| r.get(0),
        )
        .unwrap_or(-1);

    conn.execute(
        "INSERT INTO task_subtasks (
            id, task_id, title, completed, sort_order, created_at, updated_at, deleted_at
         ) VALUES (?1, ?2, ?3, 0, ?4, ?5, ?5, NULL)",
        params![id, task_id, trimmed, max_order + 1, now],
    )?;
    record_change_log(conn, "task_subtasks", &id, "insert");
    conn.query_row(
        "SELECT * FROM task_subtasks WHERE id = ?1",
        params![id],
        map_subtask,
    )
    .map_err(AppError::from)
}

pub fn subtask_update(
    conn: &Connection,
    id: &str,
    patch: &SubtaskPatch,
) -> Result<TaskSubtask, AppError> {
    let existing = conn
        .query_row(
            "SELECT * FROM task_subtasks WHERE id = ?1 AND deleted_at IS NULL",
            params![id],
            map_subtask,
        )
        .optional()?
        .ok_or_else(|| AppError::NotFound(format!("Subtask {id}")))?;

    let title = patch
        .title
        .as_deref()
        .map(str::trim)
        .unwrap_or(existing.title.as_str());
    if title.is_empty() {
        return Err(AppError::Validation("Subtask title cannot be empty".into()));
    }
    let completed = patch.completed.unwrap_or(existing.completed);
    let now = now_ms();

    conn.execute(
        "UPDATE task_subtasks SET title = ?1, completed = ?2, updated_at = ?3 WHERE id = ?4",
        params![title, if completed { 1 } else { 0 }, now, id],
    )?;
    record_change_log(conn, "task_subtasks", id, "update");
    conn.query_row(
        "SELECT * FROM task_subtasks WHERE id = ?1",
        params![id],
        map_subtask,
    )
    .map_err(AppError::from)
}

pub fn subtask_delete(conn: &Connection, id: &str) -> Result<(), AppError> {
    let now = now_ms();
    let changed = conn.execute(
        "UPDATE task_subtasks SET deleted_at = ?1, updated_at = ?1 WHERE id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    if changed == 0 {
        return Err(AppError::NotFound(format!("Subtask {id}")));
    }
    record_change_log(conn, "task_subtasks", id, "delete");
    Ok(())
}

fn sanitize_ext(name: &str, mime: Option<&str>) -> String {
    if let Some(ext) = Path::new(name)
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())
        .filter(|e| !e.is_empty() && e.len() <= 10 && e.chars().all(|c| c.is_ascii_alphanumeric()))
    {
        return ext;
    }
    match mime {
        Some("application/pdf") => "pdf".to_string(),
        Some("image/png") => "png".to_string(),
        Some("image/jpeg") => "jpg".to_string(),
        Some("image/webp") => "webp".to_string(),
        Some("text/plain") => "txt".to_string(),
        _ => "bin".to_string(),
    }
}

pub fn attachment_add_file_bytes(
    conn: &Connection,
    attachments_dir: &Path,
    task_id: &str,
    name: &str,
    bytes: &[u8],
    mime: Option<&str>,
) -> Result<TaskAttachment, AppError> {
    let _task = get_by_id(conn, task_id)?;
    if bytes.is_empty() {
        return Err(AppError::Validation("Uploaded file is empty".into()));
    }
    if bytes.len() > MAX_TASK_FILE_BYTES {
        return Err(AppError::Validation("File exceeds 50 MB limit".into()));
    }

    fs::create_dir_all(attachments_dir)?;
    let clean_name = Path::new(name)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("attachment")
        .to_string();
    let ext = sanitize_ext(&clean_name, mime);

    let mut hasher = Sha256::new();
    hasher.update(bytes);
    let sha256 = hex::encode(hasher.finalize());

    let dest = attachments_dir.join(format!("{sha256}.{ext}"));
    if !dest.exists() {
        fs::write(&dest, bytes)?;
    }

    let id = new_id();
    let now = now_ms();
    conn.execute(
        "INSERT INTO task_attachments (
            id, task_id, kind, name, url, sha256, ext, mime, bytes,
            created_at, updated_at, deleted_at
         ) VALUES (?1, ?2, 'file', ?3, NULL, ?4, ?5, ?6, ?7, ?8, ?8, NULL)",
        params![
            id,
            task_id,
            clean_name,
            sha256,
            ext,
            mime,
            bytes.len() as i64,
            now
        ],
    )?;
    record_change_log(conn, "task_attachments", &id, "insert");
    attachment_get(conn, &id)
}

pub fn attachment_add_file_path(
    conn: &Connection,
    attachments_dir: &Path,
    task_id: &str,
    path: &str,
) -> Result<TaskAttachment, AppError> {
    let p = Path::new(path);
    let bytes = fs::read(p)?;
    let name = p
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("attachment");
    let mime = match p
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())
        .as_deref()
    {
        Some("pdf") => Some("application/pdf"),
        Some("png") => Some("image/png"),
        Some("jpg" | "jpeg") => Some("image/jpeg"),
        Some("webp") => Some("image/webp"),
        Some("txt") => Some("text/plain"),
        _ => None,
    };
    attachment_add_file_bytes(conn, attachments_dir, task_id, name, &bytes, mime)
}

pub fn attachment_add_url(
    conn: &Connection,
    task_id: &str,
    name: Option<&str>,
    url: &str,
) -> Result<TaskAttachment, AppError> {
    let _task = get_by_id(conn, task_id)?;
    let trimmed_url = url.trim();
    if !(trimmed_url.starts_with("http://") || trimmed_url.starts_with("https://")) {
        return Err(AppError::Validation(
            "URL must start with http:// or https://".into(),
        ));
    }
    let display_name = name
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(trimmed_url)
        .to_string();

    let id = new_id();
    let now = now_ms();
    conn.execute(
        "INSERT INTO task_attachments (
            id, task_id, kind, name, url, sha256, ext, mime, bytes,
            created_at, updated_at, deleted_at
         ) VALUES (?1, ?2, 'url', ?3, ?4, NULL, NULL, NULL, NULL, ?5, ?5, NULL)",
        params![id, task_id, display_name, trimmed_url, now],
    )?;
    record_change_log(conn, "task_attachments", &id, "insert");
    attachment_get(conn, &id)
}

pub fn attachment_get(conn: &Connection, id: &str) -> Result<TaskAttachment, AppError> {
    conn.query_row(
        "SELECT * FROM task_attachments WHERE id = ?1 AND deleted_at IS NULL",
        params![id],
        map_attachment,
    )
    .optional()?
    .ok_or_else(|| AppError::NotFound(format!("Task attachment {id}")))
}

pub fn attachment_delete(conn: &Connection, id: &str) -> Result<(), AppError> {
    let now = now_ms();
    let changed = conn.execute(
        "UPDATE task_attachments SET deleted_at = ?1, updated_at = ?1 WHERE id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    if changed == 0 {
        return Err(AppError::NotFound(format!("Task attachment {id}")));
    }
    record_change_log(conn, "task_attachments", id, "delete");
    Ok(())
}
