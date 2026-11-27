CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT,
  icon TEXT,
  color TEXT NOT NULL DEFAULT 'gray',
  units TEXT,
  academic_year INTEGER,
  exam_date TEXT,
  target_study_score REAL,
  ss_recency_mode TEXT NOT NULL DEFAULT 'last_n',
  ss_recency_value INTEGER NOT NULL DEFAULT 5,
  sort_order INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE TABLE IF NOT EXISTS components (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  kind TEXT NOT NULL CHECK (kind IN ('exam','sac')),
  name TEXT NOT NULL,
  max_marks REAL,
  weight_pct REAL NOT NULL DEFAULT 0,
  duration_min INTEGER,
  reading_min INTEGER,
  exam_date TEXT,
  override_pct REAL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE TABLE IF NOT EXISTS calibration_points (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  percent REAL NOT NULL CHECK (percent BETWEEN 0 AND 100),
  study_score REAL NOT NULL CHECK (study_score BETWEEN 0 AND 50),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'gray',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE TABLE IF NOT EXISTS assessments (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  type TEXT NOT NULL CHECK (type IN ('practice_exam','practice_sac','real_sac')),
  title TEXT NOT NULL DEFAULT '',
  company_id TEXT REFERENCES companies(id),
  paper_year INTEGER,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('planned','in_progress','completed')),
  planned_date TEXT,
  date_sat TEXT,
  conditions TEXT,
  notes_json TEXT,
  notes_text TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE TABLE IF NOT EXISTS assessment_parts (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES assessments(id),
  component_id TEXT REFERENCES components(id),
  label TEXT NOT NULL,
  marks REAL,
  max_marks REAL NOT NULL CHECK (max_marks > 0),
  date_sat TEXT,
  time_taken_min INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE TABLE IF NOT EXISTS error_entries (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES assessments(id),
  part_id TEXT REFERENCES assessment_parts(id),
  question_ref TEXT NOT NULL DEFAULT '',
  marks_lost REAL,
  content_json TEXT,
  content_text TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewing','resolved')),
  review_box INTEGER NOT NULL DEFAULT 0,
  next_review_on TEXT,
  last_reviewed_at INTEGER,
  review_count INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE TABLE IF NOT EXISTS attachments (
  id TEXT PRIMARY KEY,
  error_entry_id TEXT REFERENCES error_entries(id),
  assessment_id TEXT REFERENCES assessments(id),
  sha256 TEXT NOT NULL,
  ext TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  bytes INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_assess_subject ON assessments(subject_id, deleted_at);
CREATE INDEX IF NOT EXISTS idx_assess_dates   ON assessments(date_sat, planned_date);
CREATE INDEX IF NOT EXISTS idx_parts_assess   ON assessment_parts(assessment_id);
CREATE INDEX IF NOT EXISTS idx_parts_comp     ON assessment_parts(component_id);
CREATE INDEX IF NOT EXISTS idx_err_assess     ON error_entries(assessment_id);
CREATE INDEX IF NOT EXISTS idx_err_review     ON error_entries(status, next_review_on);
