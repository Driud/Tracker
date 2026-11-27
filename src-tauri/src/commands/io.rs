use crate::error::AppError;
use crate::io::{csv as csv_io, json as json_io};
use crate::models::{
    CsvImportResult, CsvMapping, CsvPreview, Subject, TrashAssessmentItem, TrashErrorItem,
    TrashSubjectGroup, TrashSummary, TrashTaskItem,
};
use crate::repo;
use crate::state::AppState;
use std::path::PathBuf;
use tauri::State;

#[tauri::command]
#[specta::specta]
pub async fn export_json(state: State<'_, AppState>, path: String) -> Result<(), AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    json_io::export_zip(&conn, &state.paths.attachments_dir, &PathBuf::from(path))
}

#[tauri::command]
#[specta::specta]
pub async fn import_json(state: State<'_, AppState>, path: String) -> Result<(), AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    json_io::import_zip(&mut conn, &state.paths.attachments_dir, &PathBuf::from(path))
}

#[tauri::command]
#[specta::specta]
pub async fn export_csv(state: State<'_, AppState>, path: String) -> Result<(), AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;
    csv_io::export_csv(&conn, &PathBuf::from(path))
}

#[tauri::command]
#[specta::specta]
pub async fn csv_preview(path: String) -> Result<CsvPreview, AppError> {
    csv_io::preview_csv(&PathBuf::from(path))
}

#[tauri::command]
#[specta::specta]
pub async fn csv_import(
    state: State<'_, AppState>,
    path: String,
    mapping: CsvMapping,
) -> Result<CsvImportResult, AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    csv_io::import_csv(&mut conn, &PathBuf::from(path), &mapping)
}

#[tauri::command]
#[specta::specta]
pub async fn trash_list(state: State<'_, AppState>) -> Result<TrashSummary, AppError> {
    let conn = state.db.lock().map_err(AppError::lock)?;

    let mut subjects = Vec::new();
    {
        let mut s = conn.prepare(
            "SELECT sub.*,
               (SELECT COUNT(*) FROM assessments a WHERE a.subject_id = sub.id AND a.deleted_at = sub.deleted_at) AS a_cnt,
               (SELECT COUNT(*) FROM error_entries e JOIN assessments a ON a.id = e.assessment_id WHERE a.subject_id = sub.id AND e.deleted_at = sub.deleted_at) AS e_cnt
             FROM subjects sub
             WHERE sub.deleted_at IS NOT NULL
             ORDER BY sub.deleted_at DESC",
        )?;
        let rows = s.query_map([], |r| {
            Ok(TrashSubjectGroup {
                subject: Subject {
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
                },
                assessments_count: r.get("a_cnt")?,
                errors_count: r.get("e_cnt")?,
            })
        })?;
        for row in rows {
            subjects.push(row?);
        }
    }

    let mut assessments = Vec::new();
    {
        let mut s = conn.prepare(
            "SELECT a.id, a.title, sub.name AS subject_name, a.deleted_at
             FROM assessments a
             JOIN subjects sub ON sub.id = a.subject_id
             WHERE a.deleted_at IS NOT NULL AND sub.deleted_at IS NULL
             ORDER BY a.deleted_at DESC",
        )?;
        let rows = s.query_map([], |r| {
            Ok(TrashAssessmentItem {
                id: r.get(0)?,
                title: r.get(1)?,
                subject_name: r.get(2)?,
                deleted_at: r.get(3)?,
            })
        })?;
        for row in rows {
            assessments.push(row?);
        }
    }

    let mut errors = Vec::new();
    {
        let mut s = conn.prepare(
            "SELECT e.id, e.question_ref, a.title AS assessment_title, e.deleted_at
             FROM error_entries e
             JOIN assessments a ON a.id = e.assessment_id
             WHERE e.deleted_at IS NOT NULL AND a.deleted_at IS NULL
             ORDER BY e.deleted_at DESC",
        )?;
        let rows = s.query_map([], |r| {
            Ok(TrashErrorItem {
                id: r.get(0)?,
                question_ref: r.get(1)?,
                assessment_title: r.get(2)?,
                deleted_at: r.get(3)?,
            })
        })?;
        for row in rows {
            errors.push(row?);
        }
    }

    let mut tasks = Vec::new();
    {
        let mut s = conn.prepare(
            "SELECT id, title, deleted_at FROM tasks WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC",
        )?;
        let rows = s.query_map([], |r| {
            Ok(TrashTaskItem {
                id: r.get(0)?,
                title: r.get(1)?,
                deleted_at: r.get(2)?,
            })
        })?;
        for row in rows {
            tasks.push(row?);
        }
    }

    Ok(TrashSummary {
        subjects,
        assessments,
        errors,
        tasks,
    })
}

#[tauri::command]
#[specta::specta]
pub async fn trash_empty(state: State<'_, AppState>) -> Result<u32, AppError> {
    let mut conn = state.db.lock().map_err(AppError::lock)?;
    let tx = conn.transaction()?;
    tx.execute_batch(
        "DELETE FROM task_attachments WHERE deleted_at IS NOT NULL;
         DELETE FROM task_subtasks WHERE deleted_at IS NOT NULL;
         DELETE FROM tasks WHERE deleted_at IS NOT NULL;
         DELETE FROM attachments WHERE deleted_at IS NOT NULL;
         DELETE FROM error_entries WHERE deleted_at IS NOT NULL;
         DELETE FROM assessment_parts WHERE deleted_at IS NOT NULL;
         DELETE FROM assessments WHERE deleted_at IS NOT NULL;
         DELETE FROM companies WHERE deleted_at IS NOT NULL;
         DELETE FROM calibration_points WHERE deleted_at IS NOT NULL;
         DELETE FROM components WHERE deleted_at IS NOT NULL;
         DELETE FROM subjects WHERE deleted_at IS NOT NULL;",
    )?;
    tx.commit()?;
    let removed = repo::attachments::gc(&conn, &state.paths.attachments_dir)?;
    Ok(removed as u32)
}
