pub mod backup;
pub mod commands;
pub mod db;
pub mod error;
pub mod io;
pub mod mobile_upload;
pub mod models;
pub mod repo;
pub mod review;
pub mod state;

#[cfg(any(debug_assertions, test))]
use specta_typescript::Typescript;
use state::{AppPaths, AppState};
use std::sync::Mutex;
use tauri::Manager;
use tauri_specta::{collect_commands, Builder};

pub fn specta_builder() -> Builder<tauri::Wry> {
    Builder::<tauri::Wry>::new().commands(collect_commands![
        commands::subjects::subjects_list,
        commands::subjects::subject_get,
        commands::subjects::subject_create,
        commands::subjects::subject_update,
        commands::subjects::subject_reorder,
        commands::subjects::subject_archive,
        commands::subjects::subject_delete_preview,
        commands::subjects::subject_delete,
        commands::subjects::subject_restore,
        commands::subjects::components_save,
        commands::subjects::calibration_save,
        commands::subjects::companies_list,
        commands::subjects::company_upsert,
        commands::subjects::company_merge,
        commands::subjects::company_delete,
        commands::assessments::assessments_list,
        commands::assessments::assessment_get,
        commands::assessments::assessment_create,
        commands::assessments::assessment_update,
        commands::assessments::assessment_duplicate,
        commands::assessments::assessment_delete,
        commands::assessments::assessment_restore,
        commands::assessments::part_upsert,
        commands::assessments::part_delete,
        commands::assessments::parts_reorder,
        commands::errors::errors_list,
        commands::errors::error_create,
        commands::errors::error_update,
        commands::errors::error_reorder,
        commands::errors::error_review,
        commands::errors::error_delete,
        commands::errors::error_restore,
        commands::attachments::attachment_import_bytes,
        commands::attachments::attachment_import_path,
        commands::attachments::attachments_gc,
        commands::backup::backup_now,
        commands::backup::backups_list,
        commands::backup::backup_restore,
        commands::io::export_json,
        commands::io::import_json,
        commands::io::export_csv,
        commands::io::csv_preview,
        commands::io::csv_import,
        commands::io::trash_list,
        commands::io::trash_empty,
        commands::settings::settings_get_all,
        commands::settings::setting_set,
        commands::settings::app_paths_get,
        commands::tasks::tasks_list,
        commands::tasks::task_get,
        commands::tasks::task_create,
        commands::tasks::task_update,
        commands::tasks::task_delete,
        commands::tasks::task_restore,
        commands::tasks::subtask_create,
        commands::tasks::subtask_update,
        commands::tasks::subtask_delete,
        commands::tasks::task_attachment_add_file_path,
        commands::tasks::task_attachment_add_file_bytes,
        commands::tasks::task_attachment_add_url,
        commands::tasks::task_attachment_delete,
        commands::tasks::task_attachment_open,
        commands::mobile::mobile_upload_start,
        commands::mobile::mobile_upload_stop,
    ])
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = specta_builder();

    #[cfg(debug_assertions)]
    {
        let bindings_path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../src/bindings.ts");
        builder
            .export(
                Typescript::default().header("/* eslint-disable */\n"),
                bindings_path,
            )
            .expect("Failed to export TypeScript bindings");
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.set_focus();
            }
        }))
        .invoke_handler(builder.invoke_handler())
        .setup(move |app| {
            builder.mount_events(app);

            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("Failed to resolve app_data_dir");
            let paths = AppPaths {
                db_path: app_data_dir.join("tracker.db"),
                attachments_dir: app_data_dir.join("attachments"),
                backups_dir: app_data_dir.join("backups"),
                app_data_dir,
            };

            // Preserve any existing local ExamTrack database on rename to Tracker
            if !paths.db_path.exists() {
                if let Some(parent) = paths.app_data_dir.parent() {
                    let legacy_dir = parent.join("com.examtrack.desktop");
                    let legacy_db = legacy_dir.join("examtrack.db");
                    if legacy_db.exists() {
                        let _ = std::fs::create_dir_all(&paths.app_data_dir);
                        let _ = std::fs::create_dir_all(&paths.attachments_dir);
                        let _ = std::fs::copy(&legacy_db, &paths.db_path);
                        let legacy_att = legacy_dir.join("attachments");
                        if legacy_att.exists() {
                            if let Ok(entries) = std::fs::read_dir(&legacy_att) {
                                for entry in entries.flatten() {
                                    let p = entry.path();
                                    if p.is_file() {
                                        if let Some(fname) = p.file_name() {
                                            let _ = std::fs::copy(&p, paths.attachments_dir.join(fname));
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            let (conn, device_id) = db::open_and_init(&paths)
                .expect("Failed to initialize SQLite database");

            let _ = backup::ensure_daily_backup(&conn, &paths.backups_dir);

            app.manage(AppState {
                db: Mutex::new(conn),
                paths,
                device_id,
                mobile_upload: Mutex::new(None),
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::*;
    use crate::review::ReviewOutcome;

    #[test]
    fn fresh_db_has_zero_subjects_and_starter_companies() {
        let (conn, device_id) = db::open_in_memory().unwrap();
        assert!(!device_id.is_empty());

        let subjects = repo::subjects::list(&conn, true).unwrap();
        assert_eq!(subjects.len(), 0, "Fresh install must have zero subjects");

        let companies = repo::companies::list(&conn).unwrap();
        assert!(companies.len() >= 10);
    }

    #[test]
    fn create_subjects_with_zero_one_and_many_papers_and_auto_parts() {
        let (mut conn, _) = db::open_in_memory().unwrap();

        // 0-paper (SAC-only) subject
        let sac_only = repo::subjects::create(
            &mut conn,
            &SubjectInput {
                name: "Studio Art".into(),
                short_name: Some("Art".into()),
                icon: Some("🎨".into()),
                color: "pink".into(),
                units: Some("3/4".into()),
                academic_year: Some(2026),
                exam_date: None,
                target_study_score: None,
                ss_recency_mode: None,
                ss_recency_value: None,
                components: vec![ComponentInput {
                    id: None,
                    kind: "sac".into(),
                    name: "SAT".into(),
                    max_marks: None,
                    weight_pct: 100.0,
                    duration_min: None,
                    reading_min: None,
                    exam_date: None,
                    override_pct: None,
                }],
            },
        )
        .unwrap();
        assert_eq!(sac_only.components.len(), 1);

        // 2-paper subject (40 + 80)
        let two_paper = repo::subjects::create(
            &mut conn,
            &SubjectInput {
                name: "Maths Subject".into(),
                short_name: Some("Math".into()),
                icon: Some("➗".into()),
                color: "blue".into(),
                units: Some("3/4".into()),
                academic_year: Some(2026),
                exam_date: Some("2026-11-05".into()),
                target_study_score: Some(42.0),
                ss_recency_mode: None,
                ss_recency_value: None,
                components: vec![
                    ComponentInput {
                        id: None,
                        kind: "exam".into(),
                        name: "Exam 1".into(),
                        max_marks: Some(40.0),
                        weight_pct: 22.0,
                        duration_min: Some(60),
                        reading_min: Some(15),
                        exam_date: None,
                        override_pct: None,
                    },
                    ComponentInput {
                        id: None,
                        kind: "exam".into(),
                        name: "Exam 2".into(),
                        max_marks: Some(80.0),
                        weight_pct: 44.0,
                        duration_min: Some(120),
                        reading_min: Some(15),
                        exam_date: None,
                        override_pct: None,
                    },
                    ComponentInput {
                        id: None,
                        kind: "sac".into(),
                        name: "Unit 3 SACs".into(),
                        max_marks: None,
                        weight_pct: 17.0,
                        duration_min: None,
                        reading_min: None,
                        exam_date: None,
                        override_pct: None,
                    },
                    ComponentInput {
                        id: None,
                        kind: "sac".into(),
                        name: "Unit 4 SACs".into(),
                        max_marks: None,
                        weight_pct: 17.0,
                        duration_min: None,
                        reading_min: None,
                        exam_date: None,
                        override_pct: None,
                    },
                ],
            },
        )
        .unwrap();
        assert_eq!(two_paper.components.len(), 4);

        let companies = repo::companies::list(&conn).unwrap();
        let neap = companies.iter().find(|c| c.name == "NEAP").unwrap();

        let created = repo::assessments::create(
            &mut conn,
            &NewAssessment {
                subject_id: two_paper.subject.id.clone(),
                assessment_type: "practice_exam".into(),
                title: "NEAP 2023".into(),
                company_id: Some(neap.id.clone()),
                paper_year: Some(2023),
                status: Some("completed".into()),
                planned_date: None,
                date_sat: Some("2026-09-10".into()),
                conditions: Some("timed".into()),
                custom_max_marks: None,
            },
        )
        .unwrap();
        assert_eq!(created.parts.len(), 2);
        assert_eq!(created.parts[0].max_marks, 40.0);
        assert_eq!(created.parts[1].max_marks, 80.0);

        // Score both parts: 34/40 + 61/80 = 95/120 = 79.1667%
        repo::parts::upsert(
            &conn,
            &PartInput {
                id: Some(created.parts[0].id.clone()),
                assessment_id: created.assessment.id.clone(),
                component_id: created.parts[0].component_id.clone(),
                label: "Exam 1".into(),
                marks: Some(34.0),
                max_marks: 40.0,
                date_sat: None,
                time_taken_min: Some(60),
            },
        )
        .unwrap();
        repo::parts::upsert(
            &conn,
            &PartInput {
                id: Some(created.parts[1].id.clone()),
                assessment_id: created.assessment.id.clone(),
                component_id: created.parts[1].component_id.clone(),
                label: "Exam 2".into(),
                marks: Some(61.0),
                max_marks: 80.0,
                date_sat: None,
                time_taken_min: Some(120),
            },
        )
        .unwrap();

        let rows = repo::assessments::list(
            &conn,
            &AssessmentFilter {
                subject_id: Some(two_paper.subject.id.clone()),
                assessment_type: None,
                company_id: Some(neap.id.clone()),
                paper_year: Some(2023),
                status: None,
                query: None,
                include_archived_subjects: None,
            },
        )
        .unwrap();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].total_marks, Some(95.0));
        assert_eq!(rows[0].total_max_marks, 120.0);
        assert!((rows[0].total_pct.unwrap() - 79.1666).abs() < 0.01);

        // Add error + review it
        let err = repo::errors::create(
            &conn,
            &NewErrorEntry {
                assessment_id: created.assessment.id.clone(),
                part_id: Some(created.parts[1].id.clone()),
                question_ref: Some("Q3b".into()),
                marks_lost: Some(3.0),
                content_json: None,
                content_text: Some("Forgot chain rule".into()),
                status: None,
            },
        )
        .unwrap();
        let reviewed = repo::errors::review(&conn, &err.id, ReviewOutcome::Good).unwrap();
        assert_eq!(reviewed.review_box, 1);
        assert_eq!(reviewed.status, "reviewing");

        // Cascading delete + restore on subject
        let preview = repo::subjects::delete_preview(&conn, &two_paper.subject.id).unwrap();
        assert_eq!(preview.assessments_count, 1);
        assert_eq!(preview.errors_count, 1);

        repo::subjects::delete_cascade(&mut conn, &two_paper.subject.id).unwrap();
        assert_eq!(repo::subjects::list(&conn, true).unwrap().len(), 1);
        assert_eq!(
            repo::assessments::list(
                &conn,
                &AssessmentFilter {
                    subject_id: None,
                    assessment_type: None,
                    company_id: None,
                    paper_year: None,
                    status: None,
                    query: None,
                    include_archived_subjects: Some(true),
                },
            )
            .unwrap()
            .len(),
            0
        );

        repo::subjects::restore_cascade(&mut conn, &two_paper.subject.id).unwrap();
        assert_eq!(repo::subjects::list(&conn, true).unwrap().len(), 2);
        let restored_rows = repo::assessments::list(
            &conn,
            &AssessmentFilter {
                subject_id: Some(two_paper.subject.id),
                assessment_type: None,
                company_id: None,
                paper_year: None,
                status: None,
                query: None,
                include_archived_subjects: None,
            },
        )
        .unwrap();
        assert_eq!(restored_rows.len(), 1);
        assert_eq!(restored_rows[0].errors_total, 1);
    }

    #[test]
    fn json_export_import_round_trip() {
        let (mut conn1, _) = db::open_in_memory().unwrap();
        let dir = std::env::temp_dir().join(format!("examtrack-test-{}", db::new_id()));
        let att_dir1 = dir.join("att1");
        let att_dir2 = dir.join("att2");
        let zip_path = dir.join("export.zip");
        std::fs::create_dir_all(&dir).unwrap();

        let sub = repo::subjects::create(
            &mut conn1,
            &SubjectInput {
                name: "Physics".into(),
                short_name: Some("Phys".into()),
                icon: Some("⚛️".into()),
                color: "purple".into(),
                units: Some("3/4".into()),
                academic_year: Some(2026),
                exam_date: None,
                target_study_score: Some(40.0),
                ss_recency_mode: None,
                ss_recency_value: None,
                components: vec![ComponentInput {
                    id: None,
                    kind: "exam".into(),
                    name: "Exam".into(),
                    max_marks: Some(120.0),
                    weight_pct: 50.0,
                    duration_min: Some(150),
                    reading_min: Some(15),
                    exam_date: None,
                    override_pct: None,
                }],
            },
        )
        .unwrap();
        repo::assessments::create(
            &mut conn1,
            &NewAssessment {
                subject_id: sub.subject.id.clone(),
                assessment_type: "practice_exam".into(),
                title: "VCAA 2024".into(),
                company_id: None,
                paper_year: Some(2024),
                status: Some("completed".into()),
                planned_date: None,
                date_sat: Some("2026-08-01".into()),
                conditions: None,
                custom_max_marks: None,
            },
        )
        .unwrap();

        io::json::export_zip(&conn1, &att_dir1, &zip_path).unwrap();

        let (mut conn2, _) = db::open_in_memory().unwrap();
        io::json::import_zip(&mut conn2, &att_dir2, &zip_path).unwrap();

        let subs2 = repo::subjects::list(&conn2, true).unwrap();
        assert_eq!(subs2.len(), 1);
        assert_eq!(subs2[0].subject.name, "Physics");
        let rows2 = repo::assessments::list(
            &conn2,
            &AssessmentFilter {
                subject_id: None,
                assessment_type: None,
                company_id: None,
                paper_year: None,
                status: None,
                query: None,
                include_archived_subjects: Some(true),
            },
        )
        .unwrap();
        assert_eq!(rows2.len(), 1);
        assert_eq!(rows2[0].assessment.title, "VCAA 2024");

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn tasks_subtasks_attachments_cascade_and_gc() {
        let (mut conn, _) = db::open_in_memory().unwrap();
        let dir = std::env::temp_dir().join(format!("tracker-tasks-test-{}", db::new_id()));
        let att_dir = dir.join("att");
        std::fs::create_dir_all(&att_dir).unwrap();

        let task = repo::tasks::create(
            &conn,
            &NewTask {
                title: "Do Biz Math homework".into(),
                subject_id: None,
                due_date: Some("2026-11-30".into()),
                urgency: Some("urgent".into()),
                urgency_color: Some("#DC2626".into()),
            },
        )
        .unwrap();
        assert_eq!(task.task.title, "Do Biz Math homework");
        assert_eq!(task.task.urgency.as_deref(), Some("urgent"));
        assert_eq!(task.task.urgency_color.as_deref(), Some("#DC2626"));

        let st = repo::tasks::subtask_create(&conn, &task.task.id, "Exercise 4A").unwrap();
        let st_done = repo::tasks::subtask_update(
            &conn,
            &st.id,
            &SubtaskPatch {
                title: None,
                completed: Some(true),
            },
        )
        .unwrap();
        assert!(st_done.completed);

        let pdf = repo::tasks::attachment_add_file_bytes(
            &conn,
            &att_dir,
            &task.task.id,
            "sheet.pdf",
            b"%PDF-1.4 sample",
            Some("application/pdf"),
        )
        .unwrap();
        assert_eq!(pdf.ext.as_deref(), Some("pdf"));

        let link = repo::tasks::attachment_add_url(
            &conn,
            &task.task.id,
            Some("VCAA Study Design"),
            "https://www.vcaa.vic.edu.au",
        )
        .unwrap();
        assert_eq!(link.kind, "url");

        let rows = repo::tasks::list(
            &conn,
            &TaskFilter {
                status: None,
                subject_id: None,
                urgency: Some("urgent".into()),
                query: None,
            },
        )
        .unwrap();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].subtasks_done, 1);
        assert_eq!(rows[0].subtasks_total, 1);
        assert_eq!(rows[0].attachments_count, 2);

        // GC must NOT remove task attachment files
        assert_eq!(repo::attachments::gc(&conn, &att_dir).unwrap(), 0);

        // Delete & restore cascade
        repo::tasks::delete(&mut conn, &task.task.id).unwrap();
        assert_eq!(
            repo::tasks::list(
                &conn,
                &TaskFilter {
                    status: None,
                    subject_id: None,
                    urgency: None,
                    query: None,
                },
            )
            .unwrap()
            .len(),
            0
        );
        let restored = repo::tasks::restore(&mut conn, &task.task.id).unwrap();
        assert_eq!(restored.subtasks.len(), 1);
        assert_eq!(restored.attachments.len(), 2);

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn specta_export_bindings_succeeds() {
        let bindings_path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../src/bindings.ts");
        specta_builder()
            .export(
                Typescript::default().header("/* eslint-disable */\n"),
                bindings_path,
            )
            .expect("Failed to export TypeScript bindings");
    }
}
