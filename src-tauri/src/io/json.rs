use crate::error::AppError;
use crate::models::{
    Assessment, AssessmentPart, CalibrationPoint, Company, Component, ErrorEntry, SettingEntry,
    Subject, Task, TaskAttachment, TaskSubtask,
};
use crate::repo;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::Path;
use zip::write::SimpleFileOptions;
use zip::{ZipArchive, ZipWriter};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttachmentRecord {
    pub id: String,
    pub error_entry_id: Option<String>,
    pub assessment_id: Option<String>,
    pub sha256: String,
    pub ext: String,
    pub width: Option<i64>,
    pub height: Option<i64>,
    pub bytes: Option<i64>,
    pub created_at: i64,
    pub updated_at: i64,
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ExportBundle {
    pub format: String,
    pub version: u32,
    pub exported_at: i64,
    pub subjects: Vec<Subject>,
    pub components: Vec<Component>,
    pub calibration_points: Vec<CalibrationPoint>,
    pub companies: Vec<Company>,
    pub assessments: Vec<Assessment>,
    pub assessment_parts: Vec<AssessmentPart>,
    pub error_entries: Vec<ErrorEntry>,
    pub attachments: Vec<AttachmentRecord>,
    #[serde(default)]
    pub tasks: Vec<Task>,
    #[serde(default)]
    pub task_subtasks: Vec<TaskSubtask>,
    #[serde(default)]
    pub task_attachments: Vec<TaskAttachment>,
    pub settings: Vec<SettingEntry>,
}

pub fn build_bundle(conn: &Connection) -> Result<ExportBundle, AppError> {
    let mut subjects = Vec::new();
    {
        let mut s = conn.prepare("SELECT * FROM subjects")?;
        let rows = s.query_map([], |r| {
            Ok(Subject {
                id: r.get("id")?,
                name: r.get("name")?,
                short_name: r.get("short_name")?,
                icon: r.get("icon")?,
                color: r.get("color")?,
                units: r.get("units")?,
                academic_year: r.get("academic_year")?,
                exam_date: r.get("exam_date")?,
                target_study_score: r.get("target_study_score")?,
                ss_recency_mode: r.get("ss_recency_mode")?,
                ss_recency_value: r.get("ss_recency_value")?,
                sort_order: r.get("sort_order")?,
                archived: r.get::<_, i64>("archived")? != 0,
                created_at: r.get("created_at")?,
                updated_at: r.get("updated_at")?,
                deleted_at: r.get("deleted_at")?,
            })
        })?;
        for row in rows {
            subjects.push(row?);
        }
    }

    let mut components = Vec::new();
    {
        let mut s = conn.prepare("SELECT * FROM components")?;
        let rows = s.query_map([], |r| {
            Ok(Component {
                id: r.get("id")?,
                subject_id: r.get("subject_id")?,
                kind: r.get("kind")?,
                name: r.get("name")?,
                max_marks: r.get("max_marks")?,
                weight_pct: r.get("weight_pct")?,
                duration_min: r.get("duration_min")?,
                reading_min: r.get("reading_min")?,
                exam_date: r.get("exam_date")?,
                override_pct: r.get("override_pct")?,
                sort_order: r.get("sort_order")?,
                created_at: r.get("created_at")?,
                updated_at: r.get("updated_at")?,
                deleted_at: r.get("deleted_at")?,
            })
        })?;
        for row in rows {
            components.push(row?);
        }
    }

    let mut calibration_points = Vec::new();
    {
        let mut s = conn.prepare("SELECT * FROM calibration_points")?;
        let rows = s.query_map([], |r| {
            Ok(CalibrationPoint {
                id: r.get("id")?,
                subject_id: r.get("subject_id")?,
                percent: r.get("percent")?,
                study_score: r.get("study_score")?,
                created_at: r.get("created_at")?,
                updated_at: r.get("updated_at")?,
                deleted_at: r.get("deleted_at")?,
            })
        })?;
        for row in rows {
            calibration_points.push(row?);
        }
    }

    let mut companies = Vec::new();
    {
        let mut s = conn.prepare("SELECT * FROM companies")?;
        let rows = s.query_map([], |r| {
            Ok(Company {
                id: r.get("id")?,
                name: r.get("name")?,
                color: r.get("color")?,
                created_at: r.get("created_at")?,
                updated_at: r.get("updated_at")?,
                deleted_at: r.get("deleted_at")?,
            })
        })?;
        for row in rows {
            companies.push(row?);
        }
    }

    let mut assessments = Vec::new();
    {
        let mut s = conn.prepare("SELECT * FROM assessments")?;
        let rows = s.query_map([], |r| {
            Ok(Assessment {
                id: r.get("id")?,
                subject_id: r.get("subject_id")?,
                assessment_type: r.get("type")?,
                title: r.get("title")?,
                company_id: r.get("company_id")?,
                paper_year: r.get("paper_year")?,
                status: r.get("status")?,
                planned_date: r.get("planned_date")?,
                date_sat: r.get("date_sat")?,
                conditions: r.get("conditions")?,
                notes_json: r.get("notes_json")?,
                notes_text: r.get("notes_text")?,
                created_at: r.get("created_at")?,
                updated_at: r.get("updated_at")?,
                deleted_at: r.get("deleted_at")?,
            })
        })?;
        for row in rows {
            assessments.push(row?);
        }
    }

    let mut assessment_parts = Vec::new();
    {
        let mut s = conn.prepare("SELECT * FROM assessment_parts")?;
        let rows = s.query_map([], |r| {
            Ok(AssessmentPart {
                id: r.get("id")?,
                assessment_id: r.get("assessment_id")?,
                component_id: r.get("component_id")?,
                label: r.get("label")?,
                marks: r.get("marks")?,
                max_marks: r.get("max_marks")?,
                date_sat: r.get("date_sat")?,
                time_taken_min: r.get("time_taken_min")?,
                sort_order: r.get("sort_order")?,
                created_at: r.get("created_at")?,
                updated_at: r.get("updated_at")?,
                deleted_at: r.get("deleted_at")?,
            })
        })?;
        for row in rows {
            assessment_parts.push(row?);
        }
    }

    let mut error_entries = Vec::new();
    {
        let mut s = conn.prepare("SELECT * FROM error_entries")?;
        let rows = s.query_map([], |r| {
            Ok(ErrorEntry {
                id: r.get("id")?,
                assessment_id: r.get("assessment_id")?,
                part_id: r.get("part_id")?,
                question_ref: r.get("question_ref")?,
                marks_lost: r.get("marks_lost")?,
                content_json: r.get("content_json")?,
                content_text: r.get("content_text")?,
                status: r.get("status")?,
                review_box: r.get("review_box")?,
                next_review_on: r.get("next_review_on")?,
                last_reviewed_at: r.get("last_reviewed_at")?,
                review_count: r.get("review_count")?,
                sort_order: r.get("sort_order")?,
                created_at: r.get("created_at")?,
                updated_at: r.get("updated_at")?,
                deleted_at: r.get("deleted_at")?,
            })
        })?;
        for row in rows {
            error_entries.push(row?);
        }
    }

    let mut attachments = Vec::new();
    {
        let mut s = conn.prepare("SELECT * FROM attachments")?;
        let rows = s.query_map([], |r| {
            Ok(AttachmentRecord {
                id: r.get("id")?,
                error_entry_id: r.get("error_entry_id")?,
                assessment_id: r.get("assessment_id")?,
                sha256: r.get("sha256")?,
                ext: r.get("ext")?,
                width: r.get("width")?,
                height: r.get("height")?,
                bytes: r.get("bytes")?,
                created_at: r.get("created_at")?,
                updated_at: r.get("updated_at")?,
                deleted_at: r.get("deleted_at")?,
            })
        })?;
        for row in rows {
            attachments.push(row?);
        }
    }

    let mut tasks = Vec::new();
    {
        let mut s = conn.prepare("SELECT * FROM tasks")?;
        let rows = s.query_map([], repo::tasks::map_task)?;
        for row in rows {
            tasks.push(row?);
        }
    }

    let mut task_subtasks = Vec::new();
    {
        let mut s = conn.prepare("SELECT * FROM task_subtasks")?;
        let rows = s.query_map([], repo::tasks::map_subtask)?;
        for row in rows {
            task_subtasks.push(row?);
        }
    }

    let mut task_attachments = Vec::new();
    {
        let mut s = conn.prepare("SELECT * FROM task_attachments")?;
        let rows = s.query_map([], repo::tasks::map_attachment)?;
        for row in rows {
            task_attachments.push(row?);
        }
    }

    let mut settings = Vec::new();
    {
        let mut s = conn.prepare("SELECT * FROM settings WHERE key != 'device_id'")?;
        let rows = s.query_map([], |r| {
            Ok(SettingEntry {
                key: r.get("key")?,
                value: r.get("value")?,
                updated_at: r.get("updated_at")?,
            })
        })?;
        for row in rows {
            settings.push(row?);
        }
    }

    Ok(ExportBundle {
        format: "examtrack".to_string(),
        version: 1,
        exported_at: chrono::Utc::now().timestamp_millis(),
        subjects,
        components,
        calibration_points,
        companies,
        assessments,
        assessment_parts,
        error_entries,
        attachments,
        tasks,
        task_subtasks,
        task_attachments,
        settings,
    })
}

pub fn export_zip(
    conn: &Connection,
    attachments_dir: &Path,
    dest_path: &Path,
) -> Result<(), AppError> {
    let bundle = build_bundle(conn)?;
    let json_bytes = serde_json::to_vec_pretty(&bundle)?;

    let file = File::create(dest_path)?;
    let mut zip = ZipWriter::new(file);
    let options = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

    zip.start_file("data.json", options)
        .map_err(|e| AppError::Zip(e.to_string()))?;
    zip.write_all(&json_bytes)?;

    let mut written_files = std::collections::HashSet::new();
    for att in &bundle.attachments {
        let fname = format!("{}.{}", att.sha256, att.ext);
        if !written_files.insert(fname.clone()) {
            continue;
        }
        let disk_path = attachments_dir.join(&fname);
        if disk_path.exists() {
            let bytes = fs::read(&disk_path)?;
            zip.start_file(format!("attachments/{fname}"), options)
                .map_err(|e| AppError::Zip(e.to_string()))?;
            zip.write_all(&bytes)?;
        }
    }
    for tatt in &bundle.task_attachments {
        if tatt.kind != "file" {
            continue;
        }
        if let (Some(sha), Some(ext)) = (&tatt.sha256, &tatt.ext) {
            let fname = format!("{sha}.{ext}");
            if !written_files.insert(fname.clone()) {
                continue;
            }
            let disk_path = attachments_dir.join(&fname);
            if disk_path.exists() {
                let bytes = fs::read(&disk_path)?;
                zip.start_file(format!("attachments/{fname}"), options)
                    .map_err(|e| AppError::Zip(e.to_string()))?;
                zip.write_all(&bytes)?;
            }
        }
    }

    zip.finish().map_err(|e| AppError::Zip(e.to_string()))?;
    Ok(())
}

pub fn import_zip(
    conn: &mut Connection,
    attachments_dir: &Path,
    src_path: &Path,
) -> Result<(), AppError> {
    fs::create_dir_all(attachments_dir)?;
    let file = File::open(src_path)?;
    let mut archive = ZipArchive::new(file).map_err(|e| AppError::Zip(e.to_string()))?;

    let mut json_str = String::new();
    {
        let mut entry = archive
            .by_name("data.json")
            .map_err(|_| AppError::Validation("Zip archive missing data.json".into()))?;
        entry.read_to_string(&mut json_str)?;
    }

    let bundle: ExportBundle = serde_json::from_str(&json_str)?;
    if bundle.format != "examtrack" || bundle.version != 1 {
        return Err(AppError::Validation(format!(
            "Unsupported export format/version: {} v{}",
            bundle.format, bundle.version
        )));
    }

    // Extract attachments first (content-addressed, safe)
    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| AppError::Zip(e.to_string()))?;
        let name = entry.name().to_string();
        if let Some(rel) = name.strip_prefix("attachments/") {
            if rel.is_empty() || rel.contains('/') || rel.contains('\\') || rel.contains("..") {
                continue;
            }
            let dest = attachments_dir.join(rel);
            if !dest.exists() {
                let mut buf = Vec::new();
                entry.read_to_end(&mut buf)?;
                fs::write(dest, buf)?;
            }
        }
    }

    let tx = conn.transaction()?;
    tx.execute_batch(
        "DELETE FROM task_attachments;
         DELETE FROM task_subtasks;
         DELETE FROM tasks;
         DELETE FROM attachments;
         DELETE FROM error_entries;
         DELETE FROM assessment_parts;
         DELETE FROM assessments;
         DELETE FROM companies;
         DELETE FROM calibration_points;
         DELETE FROM components;
         DELETE FROM subjects;
         DELETE FROM settings WHERE key != 'device_id';",
    )?;

    for s in &bundle.subjects {
        tx.execute(
            "INSERT INTO subjects (
                id, name, short_name, icon, color, units, academic_year, exam_date,
                target_study_score, ss_recency_mode, ss_recency_value, sort_order, archived,
                created_at, updated_at, deleted_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)",
            params![
                s.id,
                s.name,
                s.short_name,
                s.icon,
                s.color,
                s.units,
                s.academic_year,
                s.exam_date,
                s.target_study_score,
                s.ss_recency_mode,
                s.ss_recency_value,
                s.sort_order,
                if s.archived { 1 } else { 0 },
                s.created_at,
                s.updated_at,
                s.deleted_at
            ],
        )?;
    }

    for c in &bundle.components {
        tx.execute(
            "INSERT INTO components (
                id, subject_id, kind, name, max_marks, weight_pct, duration_min,
                reading_min, exam_date, override_pct, sort_order,
                created_at, updated_at, deleted_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)",
            params![
                c.id,
                c.subject_id,
                c.kind,
                c.name,
                c.max_marks,
                c.weight_pct,
                c.duration_min,
                c.reading_min,
                c.exam_date,
                c.override_pct,
                c.sort_order,
                c.created_at,
                c.updated_at,
                c.deleted_at
            ],
        )?;
    }

    for cp in &bundle.calibration_points {
        tx.execute(
            "INSERT INTO calibration_points (id, subject_id, percent, study_score, created_at, updated_at, deleted_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![cp.id, cp.subject_id, cp.percent, cp.study_score, cp.created_at, cp.updated_at, cp.deleted_at],
        )?;
    }

    for co in &bundle.companies {
        tx.execute(
            "INSERT INTO companies (id, name, color, created_at, updated_at, deleted_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![co.id, co.name, co.color, co.created_at, co.updated_at, co.deleted_at],
        )?;
    }

    for a in &bundle.assessments {
        tx.execute(
            "INSERT INTO assessments (
                id, subject_id, type, title, company_id, paper_year, status,
                planned_date, date_sat, conditions, notes_json, notes_text,
                created_at, updated_at, deleted_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)",
            params![
                a.id,
                a.subject_id,
                a.assessment_type,
                a.title,
                a.company_id,
                a.paper_year,
                a.status,
                a.planned_date,
                a.date_sat,
                a.conditions,
                a.notes_json,
                a.notes_text,
                a.created_at,
                a.updated_at,
                a.deleted_at
            ],
        )?;
    }

    for p in &bundle.assessment_parts {
        tx.execute(
            "INSERT INTO assessment_parts (
                id, assessment_id, component_id, label, marks, max_marks, date_sat,
                time_taken_min, sort_order, created_at, updated_at, deleted_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
            params![
                p.id,
                p.assessment_id,
                p.component_id,
                p.label,
                p.marks,
                p.max_marks,
                p.date_sat,
                p.time_taken_min,
                p.sort_order,
                p.created_at,
                p.updated_at,
                p.deleted_at
            ],
        )?;
    }

    for e in &bundle.error_entries {
        tx.execute(
            "INSERT INTO error_entries (
                id, assessment_id, part_id, question_ref, marks_lost, content_json,
                content_text, status, review_box, next_review_on, last_reviewed_at,
                review_count, sort_order, created_at, updated_at, deleted_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)",
            params![
                e.id,
                e.assessment_id,
                e.part_id,
                e.question_ref,
                e.marks_lost,
                e.content_json,
                e.content_text,
                e.status,
                e.review_box,
                e.next_review_on,
                e.last_reviewed_at,
                e.review_count,
                e.sort_order,
                e.created_at,
                e.updated_at,
                e.deleted_at
            ],
        )?;
    }

    for att in &bundle.attachments {
        tx.execute(
            "INSERT INTO attachments (
                id, error_entry_id, assessment_id, sha256, ext, width, height, bytes,
                created_at, updated_at, deleted_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
            params![
                att.id,
                att.error_entry_id,
                att.assessment_id,
                att.sha256,
                att.ext,
                att.width,
                att.height,
                att.bytes,
                att.created_at,
                att.updated_at,
                att.deleted_at
            ],
        )?;
    }

    for t in &bundle.tasks {
        tx.execute(
            "INSERT INTO tasks (
                id, title, subject_id, status, due_date, notes, urgency, urgency_color,
                sort_order, created_at, updated_at, deleted_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
            params![
                t.id,
                t.title,
                t.subject_id,
                t.status,
                t.due_date,
                t.notes,
                t.urgency,
                t.urgency_color,
                t.sort_order,
                t.created_at,
                t.updated_at,
                t.deleted_at
            ],
        )?;
    }

    for st_item in &bundle.task_subtasks {
        tx.execute(
            "INSERT INTO task_subtasks (
                id, task_id, title, completed, sort_order, created_at, updated_at, deleted_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![
                st_item.id,
                st_item.task_id,
                st_item.title,
                if st_item.completed { 1 } else { 0 },
                st_item.sort_order,
                st_item.created_at,
                st_item.updated_at,
                st_item.deleted_at
            ],
        )?;
    }

    for ta in &bundle.task_attachments {
        tx.execute(
            "INSERT INTO task_attachments (
                id, task_id, kind, name, url, sha256, ext, mime, bytes,
                created_at, updated_at, deleted_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
            params![
                ta.id,
                ta.task_id,
                ta.kind,
                ta.name,
                ta.url,
                ta.sha256,
                ta.ext,
                ta.mime,
                ta.bytes,
                ta.created_at,
                ta.updated_at,
                ta.deleted_at
            ],
        )?;
    }

    for st in &bundle.settings {
        if st.key == "device_id" {
            continue;
        }
        tx.execute(
            "INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?1, ?2, ?3)",
            params![st.key, st.value, st.updated_at],
        )?;
    }

    tx.commit()?;
    Ok(())
}
