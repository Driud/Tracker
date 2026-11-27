import { useEffect, useState } from 'react';
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { Tag } from '@/components/ui/Tag';
import { EmptyState } from '@/components/ui/EmptyState';
import { SubjectEditor } from '@/features/subjects/SubjectEditor';
import {
  useArchiveSubject,
  useDeleteSubject,
  useReorderSubjects,
  useRestoreSubject,
  useSubjects,
} from '@/lib/queries';
import { ipc, type SubjectDeletePreview, type SubjectDetail, type SubjectSummary } from '@/lib/ipc';
import { useUiStore } from '@/stores/uiStore';

export function SubjectsManager({ defaultAdd = false }: { defaultAdd?: boolean }) {
  const [showArchived, setShowArchived] = useState(false);
  const { data: subjects = [] } = useSubjects(showArchived);
  const reorder = useReorderSubjects();
  const archive = useArchiveSubject();
  const deleteSub = useDeleteSubject();
  const restoreSub = useRestoreSubject();
  const pushToast = useUiStore((s) => s.pushToast);
  const isAdvanced = useUiStore((s) => s.appMode === 'advanced');

  const [addOpen, setAddOpen] = useState(defaultAdd);
  const [editingDetail, setEditingDetail] = useState<SubjectDetail | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    summary: SubjectSummary;
    preview: SubjectDeletePreview;
  } | null>(null);

  useEffect(() => {
    if (defaultAdd) setAddOpen(true);
  }, [defaultAdd]);

  const activeSubjects = subjects.filter((s) => !s.subject.archived);

  const move = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= activeSubjects.length) return;
    const ids = activeSubjects.map((s) => s.subject.id);
    const [item] = ids.splice(idx, 1);
    ids.splice(target, 0, item);
    await reorder.mutateAsync(ids);
  };

  const openEdit = async (id: string) => {
    const detail = await ipc.subjectGet(id);
    setEditingDetail(detail);
  };

  const openDelete = async (summary: SubjectSummary) => {
    const preview = await ipc.subjectDeletePreview(summary.subject.id);
    setDeleteTarget({ summary, preview });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.summary.subject.id;
    const name = deleteTarget.summary.subject.name;
    await deleteSub.mutateAsync(id);
    setDeleteTarget(null);
    pushToast({
      message: `Moved "${name}" to Trash.`,
      onUndo: () => restoreSub.mutateAsync(id).then(() => {}),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold">Subjects</h2>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Add, edit, reorder, archive or delete your subjects. Each subject defines its own exam papers and SAC groups.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="rounded"
            />
            Show archived
          </label>
          <Button variant="primary" onClick={() => setAddOpen(true)}>
            <Plus size={14} />
            Add subject
          </Button>
        </div>
      </div>

      {subjects.length === 0 ? (
        <EmptyState
          title="No subjects yet"
          description="Add your first subject to configure its exam papers, SAC groups, and study score calibration."
          action={
            <Button variant="primary" onClick={() => setAddOpen(true)}>
              <Plus size={14} />
              Add subject
            </Button>
          }
        />
      ) : (
        <div className="border border-[var(--divider)] rounded-[6px] divide-y divide-[var(--divider)]">
          {subjects.map((summary) => {
            const { subject, paper_count, total_weight_pct, assessment_count } = summary;
            const activeIdx = activeSubjects.findIndex((s) => s.subject.id === subject.id);
            const weightsOk = Math.abs(total_weight_pct - 100) < 0.05;

            return (
              <div
                key={subject.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[var(--hover)]/50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <SubjectIcon
                    name={subject.icon}
                    size={18}
                    className="shrink-0 text-[var(--text-secondary)]"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-[14.5px] truncate">{subject.name}</span>
                      {isAdvanced && subject.units && (
                        <Tag color={subject.color}>
                          Units {subject.units}
                          {subject.academic_year ? ` · ${subject.academic_year}` : ''}
                        </Tag>
                      )}
                      {subject.archived && <Tag color="gray">Archived</Tag>}
                    </div>
                    <div className="text-[12.5px] text-[var(--text-secondary)] flex items-center gap-3 mt-0.5">
                      <span>
                        {paper_count} {paper_count === 1 ? 'exam paper' : 'exam papers'}
                      </span>
                      {isAdvanced && (
                        <span
                          className={
                            weightsOk ? 'text-[var(--success)]' : 'text-[var(--warning)]'
                          }
                        >
                          Weights: {total_weight_pct.toFixed(0)}%
                        </span>
                      )}
                      <span>
                        {assessment_count} {assessment_count === 1 ? 'assessment' : 'assessments'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {!subject.archived && activeIdx >= 0 && (
                    <>
                      <button
                        type="button"
                        disabled={activeIdx === 0}
                        onClick={() => move(activeIdx, -1)}
                        title="Move up"
                        className="p-1.5 rounded-[4px] text-[var(--text-secondary)] hover:bg-[var(--hover)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={activeIdx === activeSubjects.length - 1}
                        onClick={() => move(activeIdx, 1)}
                        title="Move down"
                        className="p-1.5 rounded-[4px] text-[var(--text-secondary)] hover:bg-[var(--hover)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown size={14} />
                      </button>
                    </>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => openEdit(subject.id)}>
                    <Pencil size={13} />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      archive.mutate({ id: subject.id, archived: !subject.archived })
                    }
                    title={subject.archived ? 'Unarchive subject' : 'Archive subject'}
                  >
                    {subject.archived ? <ArchiveRestore size={13} /> : <Archive size={13} />}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openDelete(summary)}
                    title="Delete subject"
                    className="hover:!text-[var(--danger)]"
                  >
                    <Trash2 size={13} />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add subject modal */}
      <Dialog
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Add subject"
        description="Define your subject's exam papers, SAC groups, and weightings."
        maxWidth="max-w-[740px]"
      >
        <SubjectEditor onSaved={() => setAddOpen(false)} onCancel={() => setAddOpen(false)} />
      </Dialog>

      {/* Edit subject modal */}
      <Dialog
        open={Boolean(editingDetail)}
        onOpenChange={(open) => {
          if (!open) setEditingDetail(null);
        }}
        title={`Edit ${editingDetail?.subject.name ?? 'subject'}`}
        maxWidth="max-w-[740px]"
      >
        {editingDetail && (
          <SubjectEditor
            initial={editingDetail}
            onSaved={() => setEditingDetail(null)}
            onCancel={() => setEditingDetail(null)}
          />
        )}
      </Dialog>

      {/* Delete confirmation modal */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete "${deleteTarget?.summary.subject.name ?? ''}"?`}
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-[14px] text-[var(--text-secondary)]">
              This subject has{' '}
              <strong className="text-[var(--text)]">
                {deleteTarget.preview.assessments_count}{' '}
                {deleteTarget.preview.assessments_count === 1 ? 'assessment' : 'assessments'}
              </strong>{' '}
              and{' '}
              <strong className="text-[var(--text)]">
                {deleteTarget.preview.errors_count}{' '}
                {deleteTarget.preview.errors_count === 1 ? 'error card' : 'error cards'}
              </strong>
              . Deleting will move the subject and all its data to Trash, where you can restore them together.
            </p>
            <div className="flex items-center justify-end gap-2">
              <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="secondary"
                onClick={async () => {
                  await archive.mutateAsync({
                    id: deleteTarget.summary.subject.id,
                    archived: true,
                  });
                  setDeleteTarget(null);
                }}
              >
                Archive instead
              </Button>
              <Button variant="danger" onClick={confirmDelete}>
                Move to Trash
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
