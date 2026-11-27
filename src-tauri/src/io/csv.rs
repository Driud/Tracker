use crate::db::{new_id, now_ms};
use crate::error::AppError;
use crate::models::{AssessmentFilter, CsvImportResult, CsvMapping, CsvPreview};
use crate::repo::{assessments, parts};
use rusqlite::{params, Connection, OptionalExtension};
use std::collections::HashMap;
use std::path::Path;

pub fn export_csv(conn: &Connection, dest_path: &Path) -> Result<(), AppError> {
    let rows = assessments::list(
        conn,
        &AssessmentFilter {
            subject_id: None,
            assessment_type: None,
            company_id: None,
            paper_year: None,
            status: None,
            query: None,
            include_archived_subjects: Some(true),
        },
    )?;

    let mut wtr = csv::Writer::from_path(dest_path).map_err(|e| AppError::Csv(e.to_string()))?;
    wtr.write_record([
        "Title",
        "Subject",
        "Type",
        "Company",
        "Paper Year",
        "Status",
        "Date",
        "Parts",
        "Marks",
        "Max Marks",
        "Percent",
        "Open Errors",
        "Total Errors",
        "Notes",
    ])
    .map_err(|e| AppError::Csv(e.to_string()))?;

    for row in rows {
        let parts_summary = row
            .parts
            .iter()
            .map(|p| {
                let m = p
                    .marks
                    .map(|v| format!("{v}"))
                    .unwrap_or_else(|| "-".to_string());
                format!("{}: {}/{}", p.label, m, p.max_marks)
            })
            .collect::<Vec<_>>()
            .join(" | ");
        wtr.write_record([
            row.assessment.title,
            row.subject_name,
            row.assessment.assessment_type,
            row.company_name.unwrap_or_default(),
            row.assessment
                .paper_year
                .map(|y| y.to_string())
                .unwrap_or_default(),
            row.assessment.status,
            row.effective_date.unwrap_or_default(),
            parts_summary,
            row.total_marks.map(|v| format!("{v}")).unwrap_or_default(),
            format!("{}", row.total_max_marks),
            row.total_pct
                .map(|v| format!("{v:.1}"))
                .unwrap_or_default(),
            row.errors_open.to_string(),
            row.errors_total.to_string(),
            row.assessment.notes_text.unwrap_or_default(),
        ])
        .map_err(|e| AppError::Csv(e.to_string()))?;
    }

    wtr.flush()?;
    Ok(())
}

pub fn preview_csv(src_path: &Path) -> Result<CsvPreview, AppError> {
    let mut rdr = csv::Reader::from_path(src_path).map_err(|e| AppError::Csv(e.to_string()))?;
    let headers: Vec<String> = rdr
        .headers()
        .map_err(|e| AppError::Csv(e.to_string()))?
        .iter()
        .map(|s| s.to_string())
        .collect();

    let mut sample_rows = Vec::new();
    let mut total_rows = 0usize;

    for rec in rdr.records() {
        let rec = rec.map_err(|e| AppError::Csv(e.to_string()))?;
        total_rows += 1;
        if sample_rows.len() < 5 {
            sample_rows.push(rec.iter().map(|s| s.to_string()).collect());
        }
    }

    Ok(CsvPreview {
        headers,
        sample_rows,
        total_rows,
    })
}

fn normalize_type(raw: &str) -> &'static str {
    let lower = raw.trim().to_lowercase();
    if lower.contains("real") && lower.contains("sac") {
        "real_sac"
    } else if lower.contains("sac") {
        "practice_sac"
    } else {
        "practice_exam"
    }
}

fn normalize_status(raw: &str, has_marks: bool) -> &'static str {
    let lower = raw.trim().to_lowercase();
    if lower.contains("plan") || lower.contains("todo") || lower.contains("upcoming") {
        if has_marks {
            "completed"
        } else {
            "planned"
        }
    } else if lower.contains("progress") || lower.contains("doing") {
        "in_progress"
    } else {
        "completed"
    }
}

pub fn import_csv(
    conn: &mut Connection,
    src_path: &Path,
    mapping: &CsvMapping,
) -> Result<CsvImportResult, AppError> {
    let mut rdr = csv::Reader::from_path(src_path).map_err(|e| AppError::Csv(e.to_string()))?;
    let headers: Vec<String> = rdr
        .headers()
        .map_err(|e| AppError::Csv(e.to_string()))?
        .iter()
        .map(|s| s.to_string())
        .collect();

    let header_idx: HashMap<String, usize> = headers
        .iter()
        .enumerate()
        .map(|(i, h)| (h.clone(), i))
        .collect();

    let get_val = |rec: &csv::StringRecord, col: &Option<String>| -> Option<String> {
        col.as_ref()
            .and_then(|c| header_idx.get(c))
            .and_then(|&idx| rec.get(idx))
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
    };

    let tx = conn.transaction()?;
    let now = now_ms();

    let mut subject_cache: HashMap<String, String> = HashMap::new();
    {
        let mut stmt = tx.prepare("SELECT id, name FROM subjects WHERE deleted_at IS NULL")?;
        let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?;
        for r in rows {
            let (id, name) = r?;
            subject_cache.insert(name.to_lowercase(), id);
        }
    }

    let mut company_cache: HashMap<String, String> = HashMap::new();
    {
        let mut stmt = tx.prepare("SELECT id, name FROM companies WHERE deleted_at IS NULL")?;
        let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?;
        for r in rows {
            let (id, name) = r?;
            company_cache.insert(name.to_lowercase(), id);
        }
    }

    let palette = ["blue", "purple", "green", "orange", "pink", "yellow", "brown", "red"];
    let mut imported_assessments = 0usize;
    let mut created_subjects = 0usize;
    let mut created_companies = 0usize;
    let mut skipped_rows = 0usize;

    for rec in rdr.records() {
        let rec = rec.map_err(|e| AppError::Csv(e.to_string()))?;

        let subj_name = get_val(&rec, &mapping.subject_col)
            .or_else(|| mapping.default_subject_name.clone().filter(|s| !s.trim().is_empty()));
        let Some(subj_name) = subj_name else {
            skipped_rows += 1;
            continue;
        };

        let subj_key = subj_name.to_lowercase();
        let subject_id = if let Some(id) = subject_cache.get(&subj_key) {
            id.clone()
        } else {
            let sid = new_id();
            let color = palette[subject_cache.len() % palette.len()];
            let max_order: i64 = tx
                .query_row(
                    "SELECT COALESCE(MAX(sort_order), -1) FROM subjects WHERE deleted_at IS NULL",
                    [],
                    |r| r.get(0),
                )
                .unwrap_or(-1);
            tx.execute(
                "INSERT INTO subjects (
                    id, name, color, ss_recency_mode, ss_recency_value, sort_order, archived,
                    created_at, updated_at, deleted_at
                 ) VALUES (?1, ?2, ?3, 'last_n', 5, ?4, 0, ?5, ?5, NULL)",
                params![sid, subj_name, color, max_order + 1, now],
            )?;
            subject_cache.insert(subj_key, sid.clone());
            created_subjects += 1;
            sid
        };

        let company_id = if let Some(comp_name) = get_val(&rec, &mapping.company_col) {
            let key = comp_name.to_lowercase();
            if let Some(id) = company_cache.get(&key) {
                Some(id.clone())
            } else {
                let cid = new_id();
                let color = palette[company_cache.len() % palette.len()];
                tx.execute(
                    "INSERT INTO companies (id, name, color, created_at, updated_at, deleted_at)
                     VALUES (?1, ?2, ?3, ?4, ?4, NULL)",
                    params![cid, comp_name, color, now],
                )?;
                company_cache.insert(key, cid.clone());
                created_companies += 1;
                Some(cid)
            }
        } else {
            None
        };

        let paper_year = get_val(&rec, &mapping.paper_year_col)
            .and_then(|s| s.parse::<i64>().ok());

        let marks = get_val(&rec, &mapping.marks_col)
            .and_then(|s| s.replace('%', "").parse::<f64>().ok());
        let max_marks = get_val(&rec, &mapping.max_marks_col)
            .and_then(|s| s.parse::<f64>().ok())
            .filter(|&m| m > 0.0)
            .unwrap_or(100.0);

        let assessment_type = get_val(&rec, &mapping.type_col)
            .map(|t| normalize_type(&t))
            .unwrap_or("practice_exam");
        let status = get_val(&rec, &mapping.status_col)
            .map(|s| normalize_status(&s, marks.is_some()))
            .unwrap_or(if marks.is_some() { "completed" } else { "planned" });

        let raw_date = get_val(&rec, &mapping.date_col);
        let (planned_date, date_sat) = if status == "planned" {
            (raw_date, None)
        } else {
            (None, raw_date)
        };

        let title = get_val(&rec, &mapping.title_col).unwrap_or_else(|| {
            match (
                get_val(&rec, &mapping.company_col),
                paper_year,
            ) {
                (Some(c), Some(y)) => format!("{c} {y}"),
                (Some(c), None) => c,
                (None, Some(y)) => format!("Paper {y}"),
                (None, None) => "Imported assessment".to_string(),
            }
        });

        let notes_text = get_val(&rec, &mapping.notes_col);
        let aid = new_id();
        tx.execute(
            "INSERT INTO assessments (
                id, subject_id, type, title, company_id, paper_year, status,
                planned_date, date_sat, conditions, notes_json, notes_text,
                created_at, updated_at, deleted_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, NULL, NULL, ?10, ?11, ?11, NULL)",
            params![
                aid,
                subject_id,
                assessment_type,
                title,
                company_id,
                paper_year,
                status,
                planned_date,
                date_sat,
                notes_text,
                now
            ],
        )?;

        // Link to first exam/sac component if one exists on subject
        let comp_id: Option<String> = tx
            .query_row(
                "SELECT id FROM components WHERE subject_id = ?1 AND deleted_at IS NULL ORDER BY sort_order ASC LIMIT 1",
                params![subject_id],
                |r| r.get(0),
            )
            .optional()?;

        parts::insert_in_tx(
            &tx,
            &aid,
            comp_id.as_deref(),
            if assessment_type == "practice_exam" { "Exam" } else { "SAC" },
            marks,
            max_marks,
            date_sat.as_deref(),
            None,
            0,
            now,
        )?;

        imported_assessments += 1;
    }

    tx.commit()?;
    Ok(CsvImportResult {
        imported_assessments,
        created_subjects,
        created_companies,
        skipped_rows,
    })
}
