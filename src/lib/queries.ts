import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ipc,
  type AssessmentFilter,
  type AssessmentPatch,
  type CalibrationPointInput,
  type CompanyInput,
  type ComponentInput,
  type CsvMapping,
  type ErrorFilter,
  type ErrorPatch,
  type NewAssessment,
  type NewErrorEntry,
  type NewTask,
  type PartInput,
  type ReviewOutcome,
  type SubjectInput,
  type SubjectUpdateInput,
  type SubtaskPatch,
  type TaskFilter,
  type TaskPatch,
} from './ipc';
import { todayIso } from './dates';

export const qk = {
  subjects: (includeArchived = false) => ['subjects', includeArchived] as const,
  subject: (id: string) => ['subject', id] as const,
  companies: () => ['companies'] as const,
  assessments: (filter: AssessmentFilter) => ['assessments', filter] as const,
  assessment: (id: string) => ['assessment', id] as const,
  errors: (filter: ErrorFilter) => ['errors', filter] as const,
  dueErrors: (today: string) => ['dueErrors', today] as const,
  settings: () => ['settings'] as const,
  appPaths: () => ['appPaths'] as const,
  backups: () => ['backups'] as const,
  trash: () => ['trash'] as const,
  tasks: (filter: TaskFilter) => ['tasks', filter] as const,
  task: (id: string) => ['task', id] as const,
};

export function useSubjects(includeArchived = false) {
  return useQuery({
    queryKey: qk.subjects(includeArchived),
    queryFn: () => ipc.subjectsList(includeArchived),
  });
}

export function useSubject(id: string) {
  return useQuery({
    queryKey: qk.subject(id),
    queryFn: () => ipc.subjectGet(id),
    enabled: Boolean(id),
  });
}

export function useCompanies() {
  return useQuery({
    queryKey: qk.companies(),
    queryFn: () => ipc.companiesList(),
  });
}

export function useAssessments(filter: AssessmentFilter = {}) {
  return useQuery({
    queryKey: qk.assessments(filter),
    queryFn: () => ipc.assessmentsList(filter),
  });
}

export function useAssessment(id: string) {
  return useQuery({
    queryKey: qk.assessment(id),
    queryFn: () => ipc.assessmentGet(id),
    enabled: Boolean(id),
  });
}

export function useErrors(filter: ErrorFilter = {}) {
  return useQuery({
    queryKey: qk.errors(filter),
    queryFn: () => ipc.errorsList(filter),
  });
}

export function useDueErrors() {
  const today = todayIso();
  return useQuery({
    queryKey: qk.dueErrors(today),
    queryFn: () => ipc.errorsList({ due_on_or_before: today }),
  });
}

export function useSettings() {
  return useQuery({
    queryKey: qk.settings(),
    queryFn: () => ipc.settingsGetAll(),
  });
}

export function useAppPaths() {
  return useQuery({
    queryKey: qk.appPaths(),
    queryFn: () => ipc.appPathsGet(),
    staleTime: Infinity,
  });
}

export function useBackups() {
  return useQuery({
    queryKey: qk.backups(),
    queryFn: () => ipc.backupsList(),
  });
}

export function useTrash() {
  return useQuery({
    queryKey: qk.trash(),
    queryFn: () => ipc.trashList(),
  });
}

export function useInvalidateApp() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['subjects'] });
    qc.invalidateQueries({ queryKey: ['subject'] });
    qc.invalidateQueries({ queryKey: ['assessments'] });
    qc.invalidateQueries({ queryKey: ['assessment'] });
    qc.invalidateQueries({ queryKey: ['errors'] });
    qc.invalidateQueries({ queryKey: ['dueErrors'] });
    qc.invalidateQueries({ queryKey: ['trash'] });
    qc.invalidateQueries({ queryKey: ['tasks'] });
    qc.invalidateQueries({ queryKey: ['task'] });
  };
}

export function useCreateSubject() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (input: SubjectInput) => ipc.subjectCreate(input),
    onSuccess: invalidate,
  });
}

export function useUpdateSubject() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: SubjectUpdateInput }) =>
      ipc.subjectUpdate(id, input),
    onSuccess: invalidate,
  });
}

export function useSaveComponents() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: ({ subjectId, items }: { subjectId: string; items: ComponentInput[] }) =>
      ipc.componentsSave(subjectId, items),
    onSuccess: invalidate,
  });
}

export function useSaveCalibration() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: ({ subjectId, points }: { subjectId: string; points: CalibrationPointInput[] }) =>
      ipc.calibrationSave(subjectId, points),
    onSuccess: invalidate,
  });
}

export function useReorderSubjects() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (ids: string[]) => ipc.subjectReorder(ids),
    onSuccess: invalidate,
  });
}

export function useArchiveSubject() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
      ipc.subjectArchive(id, archived),
    onSuccess: invalidate,
  });
}

export function useDeleteSubject() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (id: string) => ipc.subjectDelete(id),
    onSuccess: invalidate,
  });
}

export function useRestoreSubject() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (id: string) => ipc.subjectRestore(id),
    onSuccess: invalidate,
  });
}

export function useUpsertCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CompanyInput) => ipc.companyUpsert(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['companies'] });
      qc.invalidateQueries({ queryKey: ['assessments'] });
    },
  });
}

export function useMergeCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ fromId, intoId }: { fromId: string; intoId: string }) =>
      ipc.companyMerge(fromId, intoId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['companies'] });
      qc.invalidateQueries({ queryKey: ['assessments'] });
    },
  });
}

export function useDeleteCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => ipc.companyDelete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['companies'] });
      qc.invalidateQueries({ queryKey: ['assessments'] });
    },
  });
}

export function useCreateAssessment() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (input: NewAssessment) => ipc.assessmentCreate(input),
    onSuccess: invalidate,
  });
}

export function useUpdateAssessment() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: AssessmentPatch }) =>
      ipc.assessmentUpdate(id, patch),
    onSuccess: invalidate,
  });
}

export function useDuplicateAssessment() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (id: string) => ipc.assessmentDuplicate(id),
    onSuccess: invalidate,
  });
}

export function useDeleteAssessment() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (id: string) => ipc.assessmentDelete(id),
    onSuccess: invalidate,
  });
}

export function useRestoreAssessment() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (id: string) => ipc.assessmentRestore(id),
    onSuccess: invalidate,
  });
}

export function useUpsertPart() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (input: PartInput) => ipc.partUpsert(input),
    onSuccess: invalidate,
  });
}

export function useDeletePart() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (id: string) => ipc.partDelete(id),
    onSuccess: invalidate,
  });
}

export function useCreateError() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (input: NewErrorEntry) => ipc.errorCreate(input),
    onSuccess: invalidate,
  });
}

export function useUpdateError() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ErrorPatch }) =>
      ipc.errorUpdate(id, patch),
    onSuccess: invalidate,
  });
}

export function useReorderErrors() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: ({ assessmentId, ids }: { assessmentId: string; ids: string[] }) =>
      ipc.errorReorder(assessmentId, ids),
    onSuccess: invalidate,
  });
}

export function useReviewError() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: ({ id, outcome }: { id: string; outcome: ReviewOutcome }) =>
      ipc.errorReview(id, outcome),
    onSuccess: invalidate,
  });
}

export function useDeleteError() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (id: string) => ipc.errorDelete(id),
    onSuccess: invalidate,
  });
}

export function useRestoreError() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (id: string) => ipc.errorRestore(id),
    onSuccess: invalidate,
  });
}

export function useSetSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) => ipc.settingSet(key, value),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['settings'] }),
  });
}

export function useBackupNow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => ipc.backupNow(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['backups'] }),
  });
}

export function useCsvImport() {
  const invalidate = useInvalidateApp();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ path, mapping }: { path: string; mapping: CsvMapping }) =>
      ipc.csvImport(path, mapping),
    onSuccess: () => {
      invalidate();
      qc.invalidateQueries({ queryKey: ['companies'] });
    },
  });
}

export function useTasks(filter: TaskFilter = {}) {
  return useQuery({
    queryKey: qk.tasks(filter),
    queryFn: () => ipc.tasksList(filter),
  });
}

export function useTask(id: string | null) {
  return useQuery({
    queryKey: qk.task(id ?? ''),
    queryFn: () => ipc.taskGet(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateTask() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (input: NewTask) => ipc.taskCreate(input),
    onSuccess: invalidate,
  });
}

export function useUpdateTask() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: TaskPatch }) => ipc.taskUpdate(id, patch),
    onSuccess: invalidate,
  });
}

export function useDeleteTask() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (id: string) => ipc.taskDelete(id),
    onSuccess: invalidate,
  });
}

export function useRestoreTask() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (id: string) => ipc.taskRestore(id),
    onSuccess: invalidate,
  });
}

export function useCreateSubtask() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: ({ taskId, title }: { taskId: string; title: string }) =>
      ipc.subtaskCreate(taskId, title),
    onSuccess: invalidate,
  });
}

export function useUpdateSubtask() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: SubtaskPatch }) =>
      ipc.subtaskUpdate(id, patch),
    onSuccess: invalidate,
  });
}

export function useDeleteSubtask() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (id: string) => ipc.subtaskDelete(id),
    onSuccess: invalidate,
  });
}

export function useAddTaskFilePath() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: ({ taskId, path }: { taskId: string; path: string }) =>
      ipc.taskAttachmentAddFilePath(taskId, path),
    onSuccess: invalidate,
  });
}

export function useAddTaskFileBytes() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: ({
      taskId,
      name,
      bytes,
      mime,
    }: {
      taskId: string;
      name: string;
      bytes: number[];
      mime: string | null;
    }) => ipc.taskAttachmentAddFileBytes(taskId, name, bytes, mime),
    onSuccess: invalidate,
  });
}

export function useAddTaskUrl() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: ({ taskId, name, url }: { taskId: string; name: string | null; url: string }) =>
      ipc.taskAttachmentAddUrl(taskId, name, url),
    onSuccess: invalidate,
  });
}

export function useDeleteTaskAttachment() {
  const invalidate = useInvalidateApp();
  return useMutation({
    mutationFn: (id: string) => ipc.taskAttachmentDelete(id),
    onSuccess: invalidate,
  });
}

export function useOpenTaskAttachment() {
  return useMutation({
    mutationFn: (id: string) => ipc.taskAttachmentOpen(id),
  });
}
