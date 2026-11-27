use chrono::{Duration, NaiveDate};
use serde::{Deserialize, Serialize};
use specta::Type;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum ReviewOutcome {
    Again,
    Good,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ReviewSchedule {
    pub review_box: i64,
    pub status: &'static str,
    pub next_review_on: Option<String>,
}

const BOX_INTERVALS_DAYS: [i64; 5] = [1, 3, 7, 14, 30];

/// Compute the next Leitner box, status, and scheduled review date.
/// Box intervals: 1 -> +1d, 2 -> +3d, 3 -> +7d, 4 -> +14d, 5 -> +30d.
/// Passing box 5 (`Good` when already at box >= 5) marks the error `resolved` with no next review date.
pub fn next_review_schedule(
    current_box: i64,
    outcome: ReviewOutcome,
    today: NaiveDate,
) -> ReviewSchedule {
    match outcome {
        ReviewOutcome::Again => {
            let next_date = today + Duration::days(1);
            ReviewSchedule {
                review_box: 1,
                status: "reviewing",
                next_review_on: Some(next_date.format("%Y-%m-%d").to_string()),
            }
        }
        ReviewOutcome::Good => {
            if current_box >= 5 {
                ReviewSchedule {
                    review_box: 5,
                    status: "resolved",
                    next_review_on: None,
                }
            } else {
                let next_box = (current_box.max(0) + 1).min(5);
                let interval = BOX_INTERVALS_DAYS[(next_box - 1) as usize];
                let next_date = today + Duration::days(interval);
                ReviewSchedule {
                    review_box: next_box,
                    status: "reviewing",
                    next_review_on: Some(next_date.format("%Y-%m-%d").to_string()),
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_leitner_progression_and_reset() {
        let today = NaiveDate::from_ymd_opt(2026, 6, 1).unwrap();

        let s1 = next_review_schedule(0, ReviewOutcome::Good, today);
        assert_eq!(s1.review_box, 1);
        assert_eq!(s1.status, "reviewing");
        assert_eq!(s1.next_review_on.as_deref(), Some("2026-06-02"));

        let s2 = next_review_schedule(1, ReviewOutcome::Good, today);
        assert_eq!(s2.review_box, 2);
        assert_eq!(s2.next_review_on.as_deref(), Some("2026-06-04"));

        let s3 = next_review_schedule(2, ReviewOutcome::Good, today);
        assert_eq!(s3.review_box, 3);
        assert_eq!(s3.next_review_on.as_deref(), Some("2026-06-08"));

        let s4 = next_review_schedule(3, ReviewOutcome::Good, today);
        assert_eq!(s4.review_box, 4);
        assert_eq!(s4.next_review_on.as_deref(), Some("2026-06-15"));

        let s5 = next_review_schedule(4, ReviewOutcome::Good, today);
        assert_eq!(s5.review_box, 5);
        assert_eq!(s5.next_review_on.as_deref(), Some("2026-07-01"));

        let resolved = next_review_schedule(5, ReviewOutcome::Good, today);
        assert_eq!(resolved.review_box, 5);
        assert_eq!(resolved.status, "resolved");
        assert_eq!(resolved.next_review_on, None);

        let again = next_review_schedule(4, ReviewOutcome::Again, today);
        assert_eq!(again.review_box, 1);
        assert_eq!(again.status, "reviewing");
        assert_eq!(again.next_review_on.as_deref(), Some("2026-06-02"));
    }
}
