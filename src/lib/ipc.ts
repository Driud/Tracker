import { convertFileSrc } from '@tauri-apps/api/core';
import { commands } from '@/bindings';
import type {
  AppPathsInfo,
  AssessmentDetail_Serialize,
  AssessmentFilter_Deserialize,
  AssessmentPart_Serialize,
  AssessmentPatch_Deserialize,
  AssessmentRow_Serialize,
  AttachmentInfo_Serialize,
  BackupInfo,
  CalibrationPointInput,
  CalibrationPoint_Serialize,
  CompanyInput_Deserialize,
  Company_Serialize,
  ComponentInput_Deserialize,
  Component_Serialize,
  CsvImportResult,
  CsvMapping_Deserialize,
  CsvPreview,
  ErrorEntryView_Serialize,
  ErrorEntry_Serialize,
  ErrorFilter_Deserialize,
  ErrorPatch_Deserialize,
  MobileUploadSession,
  NewAssessment_Deserialize,
  NewErrorEntry_Deserialize,
  NewTask_Deserialize,
  PartInput_Deserialize,
  ReviewOutcome,
  SettingEntry,
  SubjectDeletePreview,
  SubjectDetail_Serialize,
  SubjectInput_Deserialize,
  SubjectSummary_Serialize,
  SubjectUpdateInput_Deserialize,
  SubtaskPatch_Deserialize,
  TaskAttachment_Serialize,
  TaskDetail_Serialize,
  TaskFilter_Deserialize,
  TaskPatch_Deserialize,
  TaskRow_Serialize,
  TaskSubtask_Serialize,
  Task_Serialize,
  TrashSummary_Serialize,
} from '@/bindings';

export type Component = Omit<Component_Serialize, 'weight_pct'> & {
  weight_pct: number;
};
export type CalibrationPoint = Omit<CalibrationPoint_Serialize, 'percent' | 'study_score'> & {
  percent: number;
  study_score: number;
};
export type SubjectSummary = Omit<SubjectSummary_Serialize, 'total_weight_pct'> & {
  total_weight_pct: number;
};
export type SubjectDetail = Omit<SubjectDetail_Serialize, 'components' | 'calibration_points'> & {
  components: Component[];
  calibration_points: CalibrationPoint[];
};
export type Subject = SubjectDetail['subject'];
export type Company = Company_Serialize;
export type AssessmentPart = Omit<AssessmentPart_Serialize, 'max_marks'> & {
  max_marks: number;
};
export type AssessmentRow = Omit<
  AssessmentRow_Serialize,
  'parts' | 'total_max_marks' | 'marks_lost_logged'
> & {
  parts: AssessmentPart[];
  total_max_marks: number;
  marks_lost_logged: number;
};
export type Assessment = AssessmentRow['assessment'];
export type AssessmentDetail = Omit<AssessmentDetail_Serialize, 'parts'> & {
  parts: AssessmentPart[];
};
export type ErrorEntry = ErrorEntry_Serialize;
export type ErrorEntryView = ErrorEntryView_Serialize;
export type AttachmentInfo = AttachmentInfo_Serialize;
export type Task = Task_Serialize;
export type TaskSubtask = TaskSubtask_Serialize;
export type TaskAttachment = TaskAttachment_Serialize;
export type TaskRow = TaskRow_Serialize;
export type TaskDetail = TaskDetail_Serialize;
export type TrashSummary = TrashSummary_Serialize;
export type {
  AppPathsInfo,
  AssessmentFilter_Deserialize as AssessmentFilter,
  AssessmentPatch_Deserialize as AssessmentPatch,
  BackupInfo,
  CalibrationPointInput,
  CompanyInput_Deserialize as CompanyInput,
  ComponentInput_Deserialize as ComponentInput,
  CsvImportResult,
  CsvMapping_Deserialize as CsvMapping,
  CsvPreview,
  ErrorFilter_Deserialize as ErrorFilter,
  ErrorPatch_Deserialize as ErrorPatch,
  MobileUploadSession,
  NewAssessment_Deserialize as NewAssessment,
  NewErrorEntry_Deserialize as NewErrorEntry,
  NewTask_Deserialize as NewTask,
  PartInput_Deserialize as PartInput,
  ReviewOutcome,
  SettingEntry,
  SubjectDeletePreview,
  SubjectInput_Deserialize as SubjectInput,
  SubjectUpdateInput_Deserialize as SubjectUpdateInput,
  SubtaskPatch_Deserialize as SubtaskPatch,
  TaskFilter_Deserialize as TaskFilter,
  TaskPatch_Deserialize as TaskPatch,
};

export const ipc = commands as unknown as {
  subjectsList: (includeArchived: boolean) => Promise<SubjectSummary[]>;
  subjectGet: (id: string) => Promise<SubjectDetail>;
  subjectCreate: (input: SubjectInput_Deserialize) => Promise<SubjectDetail>;
  subjectUpdate: (id: string, input: SubjectUpdateInput_Deserialize) => Promise<SubjectDetail>;
  subjectReorder: (ids: string[]) => Promise<null>;
  subjectArchive: (id: string, archived: boolean) => Promise<null>;
  subjectDeletePreview: (id: string) => Promise<SubjectDeletePreview>;
  subjectDelete: (id: string) => Promise<null>;
  subjectRestore: (id: string) => Promise<SubjectDetail>;
  componentsSave: (subjectId: string, items: ComponentInput_Deserialize[]) => Promise<Component[]>;
  calibrationSave: (
    subjectId: string,
    points: CalibrationPointInput[],
  ) => Promise<CalibrationPoint[]>;
  companiesList: () => Promise<Company[]>;
  companyUpsert: (input: CompanyInput_Deserialize) => Promise<Company>;
  companyMerge: (fromId: string, intoId: string) => Promise<null>;
  companyDelete: (id: string) => Promise<null>;
  assessmentsList: (filter: AssessmentFilter_Deserialize) => Promise<AssessmentRow[]>;
  assessmentGet: (id: string) => Promise<AssessmentDetail>;
  assessmentCreate: (input: NewAssessment_Deserialize) => Promise<AssessmentDetail>;
  assessmentUpdate: (id: string, patch: AssessmentPatch_Deserialize) => Promise<AssessmentDetail>;
  assessmentDuplicate: (id: string) => Promise<AssessmentDetail>;
  assessmentDelete: (id: string) => Promise<null>;
  assessmentRestore: (id: string) => Promise<AssessmentDetail>;
  partUpsert: (input: PartInput_Deserialize) => Promise<AssessmentPart>;
  partDelete: (id: string) => Promise<null>;
  partsReorder: (assessmentId: string, ids: string[]) => Promise<null>;
  errorsList: (filter: ErrorFilter_Deserialize) => Promise<ErrorEntryView[]>;
  errorCreate: (input: NewErrorEntry_Deserialize) => Promise<ErrorEntry>;
  errorUpdate: (id: string, patch: ErrorPatch_Deserialize) => Promise<ErrorEntry>;
  errorReorder: (assessmentId: string, ids: string[]) => Promise<null>;
  errorReview: (id: string, outcome: ReviewOutcome) => Promise<ErrorEntry>;
  errorDelete: (id: string) => Promise<null>;
  errorRestore: (id: string) => Promise<ErrorEntry>;
  attachmentImportBytes: (
    bytes: number[],
    mime: string | null,
    errorEntryId: string | null,
    assessmentId: string | null,
  ) => Promise<AttachmentInfo>;
  attachmentImportPath: (
    path: string,
    errorEntryId: string | null,
    assessmentId: string | null,
  ) => Promise<AttachmentInfo>;
  attachmentsGc: () => Promise<number>;
  backupNow: () => Promise<BackupInfo>;
  backupsList: () => Promise<BackupInfo[]>;
  backupRestore: (name: string) => Promise<null>;
  exportJson: (path: string) => Promise<null>;
  importJson: (path: string) => Promise<null>;
  exportCsv: (path: string) => Promise<null>;
  csvPreview: (path: string) => Promise<CsvPreview>;
  csvImport: (path: string, mapping: CsvMapping_Deserialize) => Promise<CsvImportResult>;
  trashList: () => Promise<TrashSummary>;
  trashEmpty: () => Promise<number>;
  settingsGetAll: () => Promise<SettingEntry[]>;
  settingSet: (key: string, value: string) => Promise<null>;
  appPathsGet: () => Promise<AppPathsInfo>;
  tasksList: (filter: TaskFilter_Deserialize) => Promise<TaskRow[]>;
  taskGet: (id: string) => Promise<TaskDetail>;
  taskCreate: (input: NewTask_Deserialize) => Promise<TaskDetail>;
  taskUpdate: (id: string, patch: TaskPatch_Deserialize) => Promise<TaskDetail>;
  taskDelete: (id: string) => Promise<null>;
  taskRestore: (id: string) => Promise<TaskDetail>;
  subtaskCreate: (taskId: string, title: string) => Promise<TaskSubtask>;
  subtaskUpdate: (id: string, patch: SubtaskPatch_Deserialize) => Promise<TaskSubtask>;
  subtaskDelete: (id: string) => Promise<null>;
  taskAttachmentAddFilePath: (taskId: string, path: string) => Promise<TaskAttachment>;
  taskAttachmentAddFileBytes: (
    taskId: string,
    name: string,
    bytes: number[],
    mime: string | null,
  ) => Promise<TaskAttachment>;
  taskAttachmentAddUrl: (taskId: string, name: string | null, url: string) => Promise<TaskAttachment>;
  taskAttachmentDelete: (id: string) => Promise<null>;
  taskAttachmentOpen: (id: string) => Promise<null>;
  mobileUploadStart: (
    errorEntryId: string | null,
    assessmentId: string | null,
  ) => Promise<MobileUploadSession>;
  mobileUploadStop: () => Promise<null>;
};

export function attachmentUrl(
  attachmentsDir: string | undefined,
  sha256: string,
  ext: string,
): string {
  if (!attachmentsDir) return '';
  if (attachmentsDir.startsWith('mock://')) {
    return `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==`;
  }
  const sep = attachmentsDir.includes('\\') ? '\\' : '/';
  const fullPath = `${attachmentsDir}${attachmentsDir.endsWith(sep) ? '' : sep}${sha256}.${ext}`;
  return convertFileSrc(fullPath);
}

export function formatIpcError(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  if (err instanceof Error) return err.message;
  return String(err);
}
