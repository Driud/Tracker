use crate::db::{new_id, now_ms};
use crate::error::AppError;
use crate::models::{CalibrationPoint, CalibrationPointInput};
use crate::repo::record_change_log;
use rusqlite::{params, Connection, Row};

fn map_point(row: &Row) -> rusqlite::Result<CalibrationPoint> {
    Ok(CalibrationPoint {
        id: row.get("id")?,
        subject_id: row.get("subject_id")?,
        percent: row.get("percent")?,
        study_score: row.get("study_score")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
        deleted_at: row.get("deleted_at")?,
    })
}

pub fn list_for_subject(
    conn: &Connection,
    subject_id: &str,
) -> Result<Vec<CalibrationPoint>, AppError> {
    let mut stmt = conn.prepare(
        "SELECT * FROM calibration_points
         WHERE subject_id = ?1 AND deleted_at IS NULL
         ORDER BY percent ASC",
    )?;
    let rows = stmt.query_map(params![subject_id], map_point)?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn save(
    conn: &mut Connection,
    subject_id: &str,
    points: &[CalibrationPointInput],
) -> Result<Vec<CalibrationPoint>, AppError> {
    for pt in points {
        if !(0.0..=100.0).contains(&pt.percent) {
            return Err(AppError::Validation(
                "Percent must be between 0 and 100".into(),
            ));
        }
        if !(0.0..=50.0).contains(&pt.study_score) {
            return Err(AppError::Validation(
                "Study score must be between 0 and 50".into(),
            ));
        }
    }

    let tx = conn.transaction()?;
    let now = now_ms();

    tx.execute(
        "UPDATE calibration_points SET deleted_at = ?1, updated_at = ?1
         WHERE subject_id = ?2 AND deleted_at IS NULL",
        params![now, subject_id],
    )?;

    for pt in points {
        let id = new_id();
        tx.execute(
            "INSERT INTO calibration_points (id, subject_id, percent, study_score, created_at, updated_at, deleted_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?5, NULL)",
            params![id, subject_id, pt.percent, pt.study_score, now],
        )?;
        record_change_log(&tx, "calibration_points", &id, "insert");
    }

    tx.commit()?;
    list_for_subject(conn, subject_id)
}
