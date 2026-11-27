use serde::{Deserialize, Serialize};
use specta::Type;
use specta_typescript::Number;

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct Subject {
    pub id: String,
    pub name: String,
    pub short_name: Option<String>,
    pub icon: Option<String>,
    pub color: String,
    pub units: Option<String>,
    #[specta(type = Option<Number>)]
    pub academic_year: Option<i64>,
    pub exam_date: Option<String>,
    pub target_study_score: Option<f64>,
    pub ss_recency_mode: String,
    #[specta(type = Number)]
    pub ss_recency_value: i64,
    #[specta(type = Number)]
    pub sort_order: i64,
    pub archived: bool,
    #[specta(type = Number)]
    pub created_at: i64,
    #[specta(type = Number)]
    pub updated_at: i64,
    #[specta(type = Option<Number>)]
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct SubjectSummary {
    pub subject: Subject,
    #[specta(type = Number)]
    pub paper_count: i64,
    pub total_weight_pct: f64,
    #[specta(type = Number)]
    pub assessment_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct Component {
    pub id: String,
    pub subject_id: String,
    pub kind: String, // "exam" | "sac"
    pub name: String,
    pub max_marks: Option<f64>,
    pub weight_pct: f64,
    #[specta(type = Option<Number>)]
    pub duration_min: Option<i64>,
    #[specta(type = Option<Number>)]
    pub reading_min: Option<i64>,
    pub exam_date: Option<String>,
    pub override_pct: Option<f64>,
    #[specta(type = Number)]
    pub sort_order: i64,
    #[specta(type = Number)]
    pub created_at: i64,
    #[specta(type = Number)]
    pub updated_at: i64,
    #[specta(type = Option<Number>)]
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct CalibrationPoint {
    pub id: String,
    pub subject_id: String,
    pub percent: f64,
    pub study_score: f64,
    #[specta(type = Number)]
    pub created_at: i64,
    #[specta(type = Number)]
    pub updated_at: i64,
    #[specta(type = Option<Number>)]
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct SubjectDetail {
    pub subject: Subject,
    pub components: Vec<Component>,
    pub calibration_points: Vec<CalibrationPoint>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct ComponentInput {
    pub id: Option<String>,
    pub kind: String,
    pub name: String,
    pub max_marks: Option<f64>,
    pub weight_pct: f64,
    #[specta(type = Option<Number>)]
    pub duration_min: Option<i64>,
    #[specta(type = Option<Number>)]
    pub reading_min: Option<i64>,
    pub exam_date: Option<String>,
    pub override_pct: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct CalibrationPointInput {
    pub percent: f64,
    pub study_score: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct SubjectInput {
    pub name: String,
    pub short_name: Option<String>,
    pub icon: Option<String>,
    pub color: String,
    pub units: Option<String>,
    #[specta(type = Option<Number>)]
    pub academic_year: Option<i64>,
    pub exam_date: Option<String>,
    pub target_study_score: Option<f64>,
    pub ss_recency_mode: Option<String>,
    #[specta(type = Option<Number>)]
    pub ss_recency_value: Option<i64>,
    pub components: Vec<ComponentInput>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct SubjectUpdateInput {
    pub name: String,
    pub short_name: Option<String>,
    pub icon: Option<String>,
    pub color: String,
    pub units: Option<String>,
    #[specta(type = Option<Number>)]
    pub academic_year: Option<i64>,
    pub exam_date: Option<String>,
    pub target_study_score: Option<f64>,
    pub ss_recency_mode: String,
    #[specta(type = Number)]
    pub ss_recency_value: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct SubjectDeletePreview {
    #[specta(type = Number)]
    pub assessments_count: i64,
    #[specta(type = Number)]
    pub errors_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct Company {
    pub id: String,
    pub name: String,
    pub color: String,
    #[specta(type = Number)]
    pub created_at: i64,
    #[specta(type = Number)]
    pub updated_at: i64,
    #[specta(type = Option<Number>)]
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct CompanyInput {
    pub id: Option<String>,
    pub name: String,
    pub color: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct AssessmentPart {
    pub id: String,
    pub assessment_id: String,
    pub component_id: Option<String>,
    pub label: String,
    pub marks: Option<f64>,
    pub max_marks: f64,
    pub date_sat: Option<String>,
    #[specta(type = Option<Number>)]
    pub time_taken_min: Option<i64>,
    #[specta(type = Number)]
    pub sort_order: i64,
    #[specta(type = Number)]
    pub created_at: i64,
    #[specta(type = Number)]
    pub updated_at: i64,
    #[specta(type = Option<Number>)]
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct Assessment {
    pub id: String,
    pub subject_id: String,
    pub assessment_type: String,
    pub title: String,
    pub company_id: Option<String>,
    #[specta(type = Option<Number>)]
    pub paper_year: Option<i64>,
    pub status: String,
    pub planned_date: Option<String>,
    pub date_sat: Option<String>,
    pub conditions: Option<String>,
    pub notes_json: Option<String>,
    pub notes_text: Option<String>,
    #[specta(type = Number)]
    pub created_at: i64,
    #[specta(type = Number)]
    pub updated_at: i64,
    #[specta(type = Option<Number>)]
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct AssessmentRow {
    pub assessment: Assessment,
    pub subject_name: String,
    pub subject_short_name: Option<String>,
    pub subject_icon: Option<String>,
    pub subject_color: String,
    pub company_name: Option<String>,
    pub company_color: Option<String>,
    pub parts: Vec<AssessmentPart>,
    pub total_marks: Option<f64>,
    pub total_max_marks: f64,
    pub total_pct: Option<f64>,
    pub effective_date: Option<String>,
    #[specta(type = Number)]
    pub errors_open: i64,
    #[specta(type = Number)]
    pub errors_total: i64,
    pub marks_lost_logged: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct ErrorEntry {
    pub id: String,
    pub assessment_id: String,
    pub part_id: Option<String>,
    pub question_ref: String,
    pub marks_lost: Option<f64>,
    pub content_json: Option<String>,
    pub content_text: Option<String>,
    pub status: String,
    #[specta(type = Number)]
    pub review_box: i64,
    pub next_review_on: Option<String>,
    #[specta(type = Option<Number>)]
    pub last_reviewed_at: Option<i64>,
    #[specta(type = Number)]
    pub review_count: i64,
    #[specta(type = Number)]
    pub sort_order: i64,
    #[specta(type = Number)]
    pub created_at: i64,
    #[specta(type = Number)]
    pub updated_at: i64,
    #[specta(type = Option<Number>)]
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct ErrorEntryView {
    pub error: ErrorEntry,
    pub subject_id: String,
    pub subject_name: String,
    pub subject_icon: Option<String>,
    pub subject_color: String,
    pub assessment_title: String,
    pub part_label: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct AssessmentDetail {
    pub assessment: Assessment,
    pub parts: Vec<AssessmentPart>,
    pub errors: Vec<ErrorEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct AssessmentFilter {
    pub subject_id: Option<String>,
    pub assessment_type: Option<String>,
    pub company_id: Option<String>,
    #[specta(type = Option<Number>)]
    pub paper_year: Option<i64>,
    pub status: Option<String>,
    pub query: Option<String>,
    pub include_archived_subjects: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct NewAssessment {
    pub subject_id: String,
    pub assessment_type: String,
    pub title: String,
    pub company_id: Option<String>,
    #[specta(type = Option<Number>)]
    pub paper_year: Option<i64>,
    pub status: Option<String>,
    pub planned_date: Option<String>,
    pub date_sat: Option<String>,
    pub conditions: Option<String>,
    pub custom_max_marks: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct AssessmentPatch {
    pub subject_id: Option<String>,
    pub assessment_type: Option<String>,
    pub title: Option<String>,
    pub company_id: Option<Option<String>>,
    #[specta(type = Option<Option<Number>>)]
    pub paper_year: Option<Option<i64>>,
    pub status: Option<String>,
    pub planned_date: Option<Option<String>>,
    pub date_sat: Option<Option<String>>,
    pub conditions: Option<Option<String>>,
    pub notes_json: Option<Option<String>>,
    pub notes_text: Option<Option<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct PartInput {
    pub id: Option<String>,
    pub assessment_id: String,
    pub component_id: Option<String>,
    pub label: String,
    pub marks: Option<f64>,
    pub max_marks: f64,
    pub date_sat: Option<String>,
    #[specta(type = Option<Number>)]
    pub time_taken_min: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct ErrorFilter {
    pub subject_id: Option<String>,
    pub assessment_id: Option<String>,
    pub part_id: Option<String>,
    pub status: Option<String>,
    pub due_on_or_before: Option<String>,
    pub query: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct NewErrorEntry {
    pub assessment_id: String,
    pub part_id: Option<String>,
    pub question_ref: Option<String>,
    pub marks_lost: Option<f64>,
    pub content_json: Option<String>,
    pub content_text: Option<String>,
    pub status: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct ErrorPatch {
    pub part_id: Option<Option<String>>,
    pub question_ref: Option<String>,
    pub marks_lost: Option<Option<f64>>,
    pub content_json: Option<Option<String>>,
    pub content_text: Option<Option<String>>,
    pub status: Option<String>,
    pub next_review_on: Option<Option<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct AttachmentInfo {
    pub id: String,
    pub sha256: String,
    pub ext: String,
    #[specta(type = Option<Number>)]
    pub width: Option<i64>,
    #[specta(type = Option<Number>)]
    pub height: Option<i64>,
    #[specta(type = Option<Number>)]
    pub bytes: Option<i64>,
    pub file_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct SettingEntry {
    pub key: String,
    pub value: String,
    #[specta(type = Number)]
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct BackupInfo {
    pub name: String,
    pub path: String,
    #[specta(type = Number)]
    pub size_bytes: u64,
    #[specta(type = Number)]
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct TrashSubjectGroup {
    pub subject: Subject,
    #[specta(type = Number)]
    pub assessments_count: i64,
    #[specta(type = Number)]
    pub errors_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct TrashAssessmentItem {
    pub id: String,
    pub title: String,
    pub subject_name: String,
    #[specta(type = Number)]
    pub deleted_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct TrashErrorItem {
    pub id: String,
    pub question_ref: String,
    pub assessment_title: String,
    #[specta(type = Number)]
    pub deleted_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct TrashTaskItem {
    pub id: String,
    pub title: String,
    #[specta(type = Number)]
    pub deleted_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct TrashSummary {
    pub subjects: Vec<TrashSubjectGroup>,
    pub assessments: Vec<TrashAssessmentItem>,
    pub errors: Vec<TrashErrorItem>,
    pub tasks: Vec<TrashTaskItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct Task {
    pub id: String,
    pub title: String,
    pub subject_id: Option<String>,
    pub status: String,
    pub due_date: Option<String>,
    pub notes: Option<String>,
    #[serde(default)]
    pub urgency: Option<String>,
    #[serde(default)]
    pub urgency_color: Option<String>,
    #[specta(type = Number)]
    pub sort_order: i64,
    #[specta(type = Number)]
    pub created_at: i64,
    #[specta(type = Number)]
    pub updated_at: i64,
    #[specta(type = Option<Number>)]
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct TaskRow {
    pub task: Task,
    pub subject_name: Option<String>,
    pub subject_icon: Option<String>,
    #[specta(type = Number)]
    pub subtasks_done: i64,
    #[specta(type = Number)]
    pub subtasks_total: i64,
    #[specta(type = Number)]
    pub attachments_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct TaskSubtask {
    pub id: String,
    pub task_id: String,
    pub title: String,
    pub completed: bool,
    #[specta(type = Number)]
    pub sort_order: i64,
    #[specta(type = Number)]
    pub created_at: i64,
    #[specta(type = Number)]
    pub updated_at: i64,
    #[specta(type = Option<Number>)]
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct TaskAttachment {
    pub id: String,
    pub task_id: String,
    pub kind: String, // "file" | "url"
    pub name: String,
    pub url: Option<String>,
    pub sha256: Option<String>,
    pub ext: Option<String>,
    pub mime: Option<String>,
    #[specta(type = Option<Number>)]
    pub bytes: Option<i64>,
    #[specta(type = Number)]
    pub created_at: i64,
    #[specta(type = Number)]
    pub updated_at: i64,
    #[specta(type = Option<Number>)]
    pub deleted_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct TaskDetail {
    pub task: Task,
    pub subtasks: Vec<TaskSubtask>,
    pub attachments: Vec<TaskAttachment>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct TaskFilter {
    pub status: Option<String>,
    pub subject_id: Option<String>,
    pub urgency: Option<String>,
    pub query: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct NewTask {
    pub title: String,
    pub subject_id: Option<String>,
    pub due_date: Option<String>,
    #[serde(default)]
    pub urgency: Option<String>,
    #[serde(default)]
    pub urgency_color: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct TaskPatch {
    pub title: Option<String>,
    pub subject_id: Option<Option<String>>,
    pub status: Option<String>,
    pub due_date: Option<Option<String>>,
    pub notes: Option<Option<String>>,
    pub urgency: Option<Option<String>>,
    pub urgency_color: Option<Option<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct SubtaskPatch {
    pub title: Option<String>,
    pub completed: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct MobileUploadSession {
    pub url: String,
    pub qr_svg: String,
    pub token: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct CsvPreview {
    pub headers: Vec<String>,
    pub sample_rows: Vec<Vec<String>>,
    #[specta(type = Number)]
    pub total_rows: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct CsvMapping {
    pub subject_col: Option<String>,
    pub title_col: Option<String>,
    pub type_col: Option<String>,
    pub company_col: Option<String>,
    pub paper_year_col: Option<String>,
    pub date_col: Option<String>,
    pub marks_col: Option<String>,
    pub max_marks_col: Option<String>,
    pub status_col: Option<String>,
    pub notes_col: Option<String>,
    pub default_subject_name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct CsvImportResult {
    #[specta(type = Number)]
    pub imported_assessments: usize,
    #[specta(type = Number)]
    pub created_subjects: usize,
    #[specta(type = Number)]
    pub created_companies: usize,
    #[specta(type = Number)]
    pub skipped_rows: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct AppPathsInfo {
    pub app_data_dir: String,
    pub db_path: String,
    pub attachments_dir: String,
    pub backups_dir: String,
}
