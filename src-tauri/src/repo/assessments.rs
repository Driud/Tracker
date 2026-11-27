use crate::db::{new_id, now_ms};
use crate::error::AppError;
use crate::models::{
    Assessment, AssessmentDetail, AssessmentFilter, AssessmentPart, AssessmentPatch,
    AssessmentRow, NewAssessment,
};
use crate::repo::{components, errors, parts, record_change_log, subjects};
use rusqlite::{params, Connection, OptionalExtension, Row};
use std::collections::HashMap;

fn map_assessment(row: &Row) -> rusqlite::Result<Assessment> {
    Ok(Assessment {
        id: row.get("id")?,
        subject_id: row.get("subject_id")?,
        assessment_type: row.get("type")?,
        title: row.get("title")?,
        company_id: row.get("company_id")?,
        paper_year: row.get("paper_year")?,
        status: row.get("status")?,
        planned_date: row.get("planned_date")?,
        date_sat: row.get("date_sat")?,
        conditions: row.get("conditions")?,
        notes_json: row.get("notes_json")?,
        notes_text: row.get("notes_text")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
        deleted_at: row.get("deleted_at")?,
    })
}

pub fn get_by_id(conn: &Connection, id: &str) -> Result<Assessment, AppError> {
    conn.query_row(
        "SELECT * FROM assessments WHERE id = ?1 AND deleted_at IS NULL",
        params![id],
        map_assessment,
    )
    .optional()?
    .ok_or_else(|| AppError::NotFound(format!("Assessment {id}")))
}

pub fn get_detail(conn: &Connection, id: &str) -> Result<AssessmentDetail, AppError> {
    let assessment = get_by_id(conn, id)?;
    let part_list = parts::list_for_assessment(conn, id)?;
    let err_list = errors::list_for_assessment(conn, id)?;
    Ok(AssessmentDetail {
        assessment,
        parts: part_list,
        errors: err_list,
    })
}

pub fn create(conn: &mut Connection, input: &NewAssessment) -> Result<AssessmentDetail, AppError> {
    // Verify subject exists
    let _subj = subjects::get_by_id(conn, &input.subject_id)?;
    let valid_type = matches!(
        input.assessment_type.as_str(),
        "practice_exam" | "practice_sac" | "real_sac"
    );
    if !valid_type {
        return Err(AppError::Validation(format!(
            "Invalid assessment type: {}",
            input.assessment_type
        )));
    }

    let status = input
        .status
        .clone()
        .unwrap_or_else(|| "completed".to_string());
    if !matches!(status.as_str(), "planned" | "in_progress" | "completed") {
        return Err(AppError::Validation(format!("Invalid status: {status}")));
    }

    let all_components = components::list_for_subject(conn, &input.subject_id)?;

    let tx = conn.transaction()?;
    let now = now_ms();
    let id = new_id();

    tx.execute(
        "INSERT INTO assessments (
            id, subject_id, type, title, company_id, paper_year, status,
            planned_date, date_sat, conditions, notes_json, notes_text,
            created_at, updated_at, deleted_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, NULL, NULL, ?11, ?11, NULL)",
        params![
            id,
            input.subject_id,
            input.assessment_type,
            input.title.trim(),
            input.company_id.as_deref().filter(|s| !s.is_empty()),
            input.paper_year,
            status,
            input.planned_date.as_deref().filter(|s| !s.is_empty()),
            input.date_sat.as_deref().filter(|s| !s.is_empty()),
            input.conditions.as_deref().filter(|s| !s.is_empty()),
            now
        ],
    )?;
    record_change_log(&tx, "assessments", &id, "insert");

    if input.assessment_type == "practice_exam" {
        let exam_comps: Vec<_> = all_components
            .iter()
            .filter(|c| c.kind == "exam")
            .collect();
        if exam_comps.is_empty() {
            let max_m = input.custom_max_marks.unwrap_or(100.0).max(1.0);
            parts::insert_in_tx(
                &tx,
                &id,
                None,
                "Exam",
                None,
                max_m,
                input.date_sat.as_deref(),
                None,
                0,
                now,
            )?;
        } else {
            for (idx, comp) in exam_comps.iter().enumerate() {
                let max_m = comp.max_marks.unwrap_or(100.0).max(1.0);
                parts::insert_in_tx(
                    &tx,
                    &id,
                    Some(&comp.id),
                    &comp.name,
                    None,
                    max_m,
                    input.date_sat.as_deref(),
                    None,
                    idx as i64,
                    now,
                )?;
            }
        }
    } else {
        let sac_comp = all_components.iter().find(|c| c.kind == "sac");
        let max_m = input
            .custom_max_marks
            .or_else(|| sac_comp.and_then(|c| c.max_marks))
            .unwrap_or(50.0)
            .max(1.0);
        let label = sac_comp
            .map(|c| c.name.as_str())
            .unwrap_or("SAC");
        parts::insert_in_tx(
            &tx,
            &id,
            sac_comp.map(|c| c.id.as_str()),
            label,
            None,
            max_m,
            input.date_sat.as_deref(),
            None,
            0,
            now,
        )?;
    }

    tx.commit()?;
    get_detail(conn, &id)
}

pub fn update(
    conn: &Connection,
    id: &str,
    patch: &AssessmentPatch,
) -> Result<AssessmentDetail, AppError> {
    let existing = get_by_id(conn, id)?;
    let now = now_ms();

    let subject_id = patch.subject_id.clone().unwrap_or(existing.subject_id);
    let assessment_type = patch
        .assessment_type
        .clone()
        .unwrap_or(existing.assessment_type);
    let title = patch
        .title
        .as_deref()
        .map(str::trim)
        .unwrap_or(existing.title.as_str());
    let company_id = match &patch.company_id {
        Some(v) => v.as_deref().filter(|s| !s.is_empty()).map(str::to_string),
        None => existing.company_id,
    };
    let paper_year = match patch.paper_year {
        Some(v) => v,
        None => existing.paper_year,
    };
    let status = patch.status.clone().unwrap_or(existing.status);
    let planned_date = match &patch.planned_date {
        Some(v) => v.as_deref().filter(|s| !s.is_empty()).map(str::to_string),
        None => existing.planned_date,
    };
    let date_sat = match &patch.date_sat {
        Some(v) => v.as_deref().filter(|s| !s.is_empty()).map(str::to_string),
        None => existing.date_sat,
    };
    let conditions = match &patch.conditions {
        Some(v) => v.as_deref().filter(|s| !s.is_empty()).map(str::to_string),
        None => existing.conditions,
    };
    let notes_json = match &patch.notes_json {
        Some(v) => v.clone(),
        None => existing.notes_json,
    };
    let notes_text = match &patch.notes_text {
        Some(v) => v.clone(),
        None => existing.notes_text,
    };

    conn.execute(
        "UPDATE assessments SET
            subject_id = ?1, type = ?2, title = ?3, company_id = ?4, paper_year = ?5,
            status = ?6, planned_date = ?7, date_sat = ?8, conditions = ?9,
            notes_json = ?10, notes_text = ?11, updated_at = ?12
         WHERE id = ?13 AND deleted_at IS NULL",
        params![
            subject_id,
            assessment_type,
            title,
            company_id,
            paper_year,
            status,
            planned_date,
            date_sat,
            conditions,
            notes_json,
            notes_text,
            now,
            id
        ],
    )?;
    record_change_log(conn, "assessments", id, "update");
    get_detail(conn, id)
}

pub fn duplicate(conn: &mut Connection, id: &str) -> Result<AssessmentDetail, AppError> {
    let orig = get_detail(conn, id)?;
    let tx = conn.transaction()?;
    let now = now_ms();
    let new_assess_id = new_id();
    let copy_title = if orig.assessment.title.is_empty() {
        "Untitled (copy)".to_string()
    } else {
        format!("{} (copy)", orig.assessment.title)
    };

    tx.execute(
        "INSERT INTO assessments (
            id, subject_id, type, title, company_id, paper_year, status,
            planned_date, date_sat, conditions, notes_json, notes_text,
            created_at, updated_at, deleted_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?13, NULL)",
        params![
            new_assess_id,
            orig.assessment.subject_id,
            orig.assessment.assessment_type,
            copy_title,
            orig.assessment.company_id,
            orig.assessment.paper_year,
            orig.assessment.status,
            orig.assessment.planned_date,
            orig.assessment.date_sat,
            orig.assessment.conditions,
            orig.assessment.notes_json,
            orig.assessment.notes_text,
            now
        ],
    )?;
    record_change_log(&tx, "assessments", &new_assess_id, "insert");

    for (idx, p) in orig.parts.iter().enumerate() {
        parts::insert_in_tx(
            &tx,
            &new_assess_id,
            p.component_id.as_deref(),
            &p.label,
            p.marks,
            p.max_marks,
            p.date_sat.as_deref(),
            p.time_taken_min,
            idx as i64,
            now,
        )?;
    }

    tx.commit()?;
    get_detail(conn, &new_assess_id)
}

pub fn delete(conn: &mut Connection, id: &str) -> Result<(), AppError> {
    let tx = conn.transaction()?;
    let now = now_ms();
    let changed = tx.execute(
        "UPDATE assessments SET deleted_at = ?1, updated_at = ?1 WHERE id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    if changed == 0 {
        return Err(AppError::NotFound(format!("Assessment {id}")));
    }
    tx.execute(
        "UPDATE assessment_parts SET deleted_at = ?1, updated_at = ?1 WHERE assessment_id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    tx.execute(
        "UPDATE attachments SET deleted_at = ?1, updated_at = ?1
         WHERE deleted_at IS NULL AND (
           assessment_id = ?2 OR error_entry_id IN (
             SELECT id FROM error_entries WHERE assessment_id = ?2 AND deleted_at IS NULL
           )
         )",
        params![now, id],
    )?;
    tx.execute(
        "UPDATE error_entries SET deleted_at = ?1, updated_at = ?1 WHERE assessment_id = ?2 AND deleted_at IS NULL",
        params![now, id],
    )?;
    record_change_log(&tx, "assessments", id, "delete");
    tx.commit()?;
    Ok(())
}

pub fn restore(conn: &mut Connection, id: &str) -> Result<AssessmentDetail, AppError> {
    let tx = conn.transaction()?;
    let deleted_at: Option<i64> = tx
        .query_row(
            "SELECT deleted_at FROM assessments WHERE id = ?1",
            params![id],
            |r| r.get(0),
        )
        .optional()?
        .flatten();
    let ts = deleted_at.ok_or_else(|| AppError::NotFound(format!("Deleted assessment {id}")))?;
    let now = now_ms();

    tx.execute(
        "UPDATE assessments SET deleted_at = NULL, updated_at = ?1 WHERE id = ?2 AND deleted_at = ?3",
        params![now, id, ts],
    )?;
    tx.execute(
        "UPDATE assessment_parts SET deleted_at = NULL, updated_at = ?1 WHERE assessment_id = ?2 AND deleted_at = ?3",
        params![now, id, ts],
    )?;
    tx.execute(
        "UPDATE error_entries SET deleted_at = NULL, updated_at = ?1 WHERE assessment_id = ?2 AND deleted_at = ?3",
        params![now, id, ts],
    )?;
    tx.execute(
        "UPDATE attachments SET deleted_at = NULL, updated_at = ?1
         WHERE deleted_at = ?2 AND (
           assessment_id = ?3 OR error_entry_id IN (
             SELECT id FROM error_entries WHERE assessment_id = ?3
           )
         )",
        params![now, ts, id],
    )?;
    record_change_log(&tx, "assessments", id, "restore");
    tx.commit()?;
    get_detail(conn, id)
}

pub fn list(conn: &Connection, filter: &AssessmentFilter) -> Result<Vec<AssessmentRow>, AppError> {
    let mut sql = String::from(
        "SELECT a.*,
                s.name AS subject_name, s.short_name AS subject_short_name,
                s.icon AS subject_icon, s.color AS subject_color,
                c.name AS company_name, c.color AS company_color
         FROM assessments a
         JOIN subjects s ON s.id = a.subject_id AND s.deleted_at IS NULL
         LEFT JOIN companies c ON c.id = a.company_id AND c.deleted_at IS NULL
         WHERE a.deleted_at IS NULL",
    );

    if !filter.include_archived_subjects.unwrap_or(false) {
        sql.push_str(" AND s.archived = 0");
    }

    let mut bind_vals: Vec<rusqlite::types::Value> = Vec::new();
    let mut add_cond = |cond: &str, val: rusqlite::types::Value| {
        bind_vals.push(val);
        sql.push_str(&format!(" AND {} ?{}", cond, bind_vals.len()));
    };

    if let Some(sid) = filter.subject_id.as_deref().filter(|s| !s.is_empty()) {
        add_cond("a.subject_id =", sid.to_string().into());
    }
    if let Some(t) = filter.assessment_type.as_deref().filter(|s| !s.is_empty()) {
        add_cond("a.type =", t.to_string().into());
    }
    if let Some(cid) = filter.company_id.as_deref().filter(|s| !s.is_empty()) {
        add_cond("a.company_id =", cid.to_string().into());
    }
    if let Some(yr) = filter.paper_year {
        add_cond("a.paper_year =", yr.into());
    }
    if let Some(st) = filter.status.as_deref().filter(|s| !s.is_empty()) {
        add_cond("a.status =", st.to_string().into());
    }
    if let Some(q) = filter.query.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let like = format!("%{q}%");
        bind_vals.push(like.clone().into());
        let i1 = bind_vals.len();
        bind_vals.push(like.into());
        let i2 = bind_vals.len();
        sql.push_str(&format!(
            " AND (a.title LIKE ?{i1} OR COALESCE(a.notes_text, '') LIKE ?{i2})"
        ));
    }

    sql.push_str(" ORDER BY COALESCE(a.date_sat, a.planned_date, '') DESC, a.created_at DESC");

    struct RawRow {
        assessment: Assessment,
        subject_name: String,
        subject_short_name: Option<String>,
        subject_icon: Option<String>,
        subject_color: String,
        company_name: Option<String>,
        company_color: Option<String>,
    }

    let mut stmt = conn.prepare(&sql)?;
    let params_refs: Vec<&dyn rusqlite::ToSql> =
        bind_vals.iter().map(|v| v as &dyn rusqlite::ToSql).collect();
    let rows = stmt.query_map(params_refs.as_slice(), |row| {
        Ok(RawRow {
            assessment: map_assessment(row)?,
            subject_name: row.get("subject_name")?,
            subject_short_name: row.get("subject_short_name")?,
            subject_icon: row.get("subject_icon")?,
            subject_color: row.get("subject_color")?,
            company_name: row.get("company_name")?,
            company_color: row.get("company_color")?,
        })
    })?;

    let mut raw_rows = Vec::new();
    for r in rows {
        raw_rows.push(r?);
    }

    if raw_rows.is_empty() {
        return Ok(Vec::new());
    }

    // Load all parts & error aggregates in two batch queries (no N+1)
    let mut parts_map: HashMap<String, Vec<AssessmentPart>> = HashMap::new();
    {
        let mut pstmt = conn.prepare(
            "SELECT * FROM assessment_parts
             WHERE deleted_at IS NULL
             ORDER BY sort_order ASC, created_at ASC",
        )?;
        let prows = pstmt.query_map([], parts::map_part)?;
        for pr in prows {
            let p = pr?;
            parts_map.entry(p.assessment_id.clone()).or_default().push(p);
        }
    }

    struct ErrAgg {
        open: i64,
        total: i64,
        marks_lost: f64,
    }
    let mut err_map: HashMap<String, ErrAgg> = HashMap::new();
    {
        let mut estmt = conn.prepare(
            "SELECT assessment_id,
                    SUM(CASE WHEN status != 'resolved' THEN 1 ELSE 0 END) AS open_cnt,
                    COUNT(*) AS total_cnt,
                    COALESCE(SUM(marks_lost), 0.0) AS lost_sum
             FROM error_entries
             WHERE deleted_at IS NULL
             GROUP BY assessment_id",
        )?;
        let erows = estmt.query_map([], |r| {
            Ok((
                r.get::<_, String>(0)?,
                ErrAgg {
                    open: r.get(1)?,
                    total: r.get(2)?,
                    marks_lost: r.get(3)?,
                },
            ))
        })?;
        for er in erows {
            let (aid, agg) = er?;
            err_map.insert(aid, agg);
        }
    }

    let mut out = Vec::with_capacity(raw_rows.len());
    for raw in raw_rows {
        let aid = raw.assessment.id.clone();
        let part_list = parts_map.remove(&aid).unwrap_or_default();

        let mut scored_marks = 0.0;
        let mut scored_max = 0.0;
        let mut total_max_all = 0.0;
        let mut any_scored = false;
        let mut min_part_date: Option<String> = None;

        for p in &part_list {
            total_max_all += p.max_marks;
            if let Some(m) = p.marks {
                any_scored = true;
                scored_marks += m;
                scored_max += p.max_marks;
            }
            if let Some(d) = &p.date_sat {
                match &min_part_date {
                    None => min_part_date = Some(d.clone()),
                    Some(cur) if d < cur => min_part_date = Some(d.clone()),
                    _ => {}
                }
            }
        }

        let (total_marks, total_pct) = if any_scored && scored_max > 0.0 {
            (Some(scored_marks), Some((scored_marks / scored_max) * 100.0))
        } else {
            (None, None)
        };

        let effective_date = min_part_date
            .or_else(|| raw.assessment.date_sat.clone())
            .or_else(|| raw.assessment.planned_date.clone());

        let agg = err_map.get(&aid);
        out.push(AssessmentRow {
            assessment: raw.assessment,
            subject_name: raw.subject_name,
            subject_short_name: raw.subject_short_name,
            subject_icon: raw.subject_icon,
            subject_color: raw.subject_color,
            company_name: raw.company_name,
            company_color: raw.company_color,
            parts: part_list,
            total_marks,
            total_max_marks: if any_scored { scored_max } else { total_max_all },
            total_pct,
            effective_date,
            errors_open: agg.map(|a| a.open).unwrap_or(0),
            errors_total: agg.map(|a| a.total).unwrap_or(0),
            marks_lost_logged: agg.map(|a| a.marks_lost).unwrap_or(0.0),
        });
    }

    Ok(out)
}
