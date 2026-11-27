import { useEffect, useRef, useState } from 'react';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import {
  Check,
  ExternalLink,
  FileText,
  Link2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PropertyRow } from '@/components/ui/PropertyRow';
import { formatBytes } from '@/lib/format';
import { formatIpcError, type TaskAttachment, type TaskSubtask } from '@/lib/ipc';
import {
  URGENCY_SWATCHES,
  resolveTaskUrgency,
  urgencyBadgeStyle,
  useUrgencies,
} from '@/lib/urgencies';
import {
  useAddTaskFileBytes,
  useAddTaskFilePath,
  useAddTaskUrl,
  useCreateSubtask,
  useDeleteSubtask,
  useDeleteTask,
  useDeleteTaskAttachment,
  useOpenTaskAttachment,
  useRestoreTask,
  useSubjects,
  useTask,
  useUpdateSubtask,
  useUpdateTask,
} from '@/lib/queries';
import { useUiStore } from '@/stores/uiStore';

interface TaskDrawerProps {
  taskId: string | null;
  onClose: () => void;
}

function SubtaskRow({
  subtask,
  onToggle,
  onRename,
  onDelete,
}: {
  subtask: TaskSubtask;
  onToggle: (completed: boolean) => void;
  onRename: (title: string) => void;
  onDelete: () => void;
}) {
  const [text, setText] = useState(subtask.title);

  useEffect(() => {
    setText(subtask.title);
  }, [subtask.id, subtask.title]);

  return (
    <div className="group flex items-center gap-2 py-1 px-1.5 rounded-[4px] hover:bg-[var(--hover)]/50">
      <button
        type="button"
        onClick={() => onToggle(!subtask.completed)}
        aria-label={subtask.completed ? 'Mark subtask incomplete' : 'Mark subtask complete'}
        className={`w-4 h-4 rounded-[3px] border flex items-center justify-center shrink-0 cursor-pointer ${
          subtask.completed
            ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]'
            : 'border-[var(--border-strong)] bg-[var(--bg)]'
        }`}
      >
        {subtask.completed && <Check size={11} strokeWidth={2.5} />}
      </button>

      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const trimmed = text.trim();
          if (trimmed && trimmed !== subtask.title) {
            onRename(trimmed);
          } else if (!trimmed) {
            setText(subtask.title);
          }
        }}
        className={`flex-1 min-w-0 bg-transparent text-[13.5px] outline-none ${
          subtask.completed ? 'line-through text-[var(--text-tertiary)]' : 'text-[var(--text)]'
        }`}
      />

      <button
        type="button"
        onClick={onDelete}
        aria-label="Delete subtask"
        className="opacity-0 group-hover:opacity-100 p-1 rounded-[4px] text-[var(--text-tertiary)] hover:text-[var(--text)] cursor-pointer transition-opacity"
      >
        <X size={13} />
      </button>
    </div>
  );
}

function AttachmentRow({
  attachment,
  onOpen,
  onDelete,
}: {
  attachment: TaskAttachment;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const isUrl = attachment.kind === 'url';
  const metaLabel = isUrl
    ? attachment.url ?? ''
    : attachment.bytes !== null && attachment.bytes !== undefined
      ? formatBytes(attachment.bytes)
      : attachment.ext?.toUpperCase() ?? 'FILE';

  return (
    <div className="group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[5px] border border-[var(--divider)] bg-[var(--bg-card)] hover:bg-[var(--hover)]/45">
      <button
        type="button"
        onClick={onOpen}
        className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
        title={isUrl ? attachment.url ?? attachment.name : attachment.name}
      >
        {isUrl ? (
          <Link2 size={14} className="shrink-0 text-[var(--text-secondary)]" />
        ) : (
          <FileText size={14} className="shrink-0 text-[var(--text-secondary)]" />
        )}
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-medium truncate text-[var(--text)]">
            {attachment.name}
          </div>
          <div className="text-[11.5px] text-[var(--text-tertiary)] truncate">{metaLabel}</div>
        </div>
        <ExternalLink
          size={12}
          className="shrink-0 text-[var(--text-tertiary)] opacity-0 group-hover:opacity-100"
        />
      </button>

      <button
        type="button"
        onClick={onDelete}
        aria-label={`Remove ${attachment.name}`}
        className="p-1 rounded-[4px] text-[var(--text-tertiary)] hover:text-[var(--text)] hover:bg-[var(--hover)] cursor-pointer shrink-0"
      >
        <Trash2 size={13} />
      </button>
    </div>
  );
}

export function TaskDrawer({ taskId, onClose }: TaskDrawerProps) {
  const { data: detail, isLoading } = useTask(taskId);
  const { data: subjects = [] } = useSubjects(false);
  const { urgencies } = useUrgencies();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const restoreTask = useRestoreTask();
  const createSubtask = useCreateSubtask();
  const updateSubtask = useUpdateSubtask();
  const deleteSubtask = useDeleteSubtask();
  const addFilePath = useAddTaskFilePath();
  const addFileBytes = useAddTaskFileBytes();
  const addUrl = useAddTaskUrl();
  const deleteAttachment = useDeleteTaskAttachment();
  const openAttachment = useOpenTaskAttachment();
  const pushToast = useUiStore((s) => s.pushToast);

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [urlValue, setUrlValue] = useState('');
  const [urlName, setUrlName] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!detail) return;
    setTitle(detail.task.title);
    setNotes(detail.task.notes ?? '');
    setAttachError(null);
  }, [detail]);

  // Escape closes drawer
  useEffect(() => {
    if (!taskId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [taskId, onClose]);

  // Native Tauri OS file drag-and-drop listener when drawer is open
  useEffect(() => {
    if (!taskId) return;
    let unlisten: (() => void) | null = null;

    void (async () => {
      try {
        unlisten = await getCurrentWebview().onDragDropEvent((event) => {
          const type = event.payload.type;
          if (type === 'enter' || type === 'over') {
            setIsDragging(true);
          } else if (type === 'leave') {
            setIsDragging(false);
          } else if (type === 'drop') {
            setIsDragging(false);
            const paths = event.payload.paths ?? [];
            void (async () => {
              for (const p of paths) {
                try {
                  await addFilePath.mutateAsync({ taskId, path: p });
                } catch (err) {
                  setAttachError(formatIpcError(err));
                }
              }
            })();
          }
        });
      } catch {
        // Non-Tauri environment uses HTML5 drop handlers below
      }
    })();

    return () => {
      if (unlisten) unlisten();
    };
  }, [taskId, addFilePath]);

  if (!taskId) return null;

  const task = detail?.task;
  const resolvedUrgency = task ? resolveTaskUrgency(task, urgencies) : null;
  const subtasks = detail?.subtasks ?? [];
  const attachments = detail?.attachments ?? [];
  const subtasksDone = subtasks.filter((s) => s.completed).length;
  const progressPct = subtasks.length > 0 ? (subtasksDone / subtasks.length) * 100 : 0;

  const handleTitleBlur = () => {
    if (!task) return;
    const trimmed = title.trim();
    if (!trimmed) {
      setTitle(task.title);
      return;
    }
    if (trimmed !== task.title) {
      updateTask.mutate({ id: task.id, patch: { title: trimmed } });
    }
  };

  const handleNotesBlur = () => {
    if (!task) return;
    if ((notes || '') !== (task.notes ?? '')) {
      updateTask.mutate({ id: task.id, patch: { notes } });
    }
  };

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed || !task) return;
    await createSubtask.mutateAsync({ taskId: task.id, title: trimmed });
    setNewSubtaskTitle('');
  };

  const handlePickFiles = async () => {
    if (!task) return;
    setAttachError(null);
    try {
      const selected = await openDialog({ multiple: true });
      if (!selected) return;
      const paths = Array.isArray(selected) ? selected : [selected];
      for (const path of paths) {
        await addFilePath.mutateAsync({ taskId: task.id, path });
      }
    } catch {
      fileInputRef.current?.click();
    }
  };

  const handleFileList = async (files: FileList | null) => {
    if (!files || !task) return;
    setAttachError(null);
    for (const file of Array.from(files)) {
      try {
        const buf = await file.arrayBuffer();
        await addFileBytes.mutateAsync({
          taskId: task.id,
          name: file.name,
          bytes: Array.from(new Uint8Array(buf)),
          mime: file.type || null,
        });
      } catch (err) {
        setAttachError(formatIpcError(err));
      }
    }
  };

  const handleAddUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !urlValue.trim()) return;
    setAttachError(null);
    try {
      await addUrl.mutateAsync({
        taskId: task.id,
        name: urlName.trim() || null,
        url: urlValue.trim(),
      });
      setUrlValue('');
      setUrlName('');
    } catch (err) {
      setAttachError(formatIpcError(err));
    }
  };

  const handleDeleteTask = async () => {
    if (!task) return;
    const deletedTitle = task.title;
    const deletedId = task.id;
    onClose();
    await deleteTask.mutateAsync(deletedId);
    pushToast({
      message: `Deleted task "${deletedTitle}"`,
      onUndo: () => restoreTask.mutateAsync(deletedId).then(() => {}),
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/20"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        aria-label="Task details"
        className="w-[460px] max-w-[92vw] h-full border-l border-[var(--divider)] bg-[var(--bg)] flex flex-col overflow-hidden"
        style={{ boxShadow: 'var(--shadow-popover)' }}
      >
        {/* Top bar */}
        <div className="h-[44px] shrink-0 px-4 border-b border-[var(--divider)] flex items-center justify-between gap-2">
          <span className="text-[12px] font-medium text-[var(--text-secondary)]">Task</span>
          <div className="flex items-center gap-1">
            {task && (
              <button
                type="button"
                onClick={handleDeleteTask}
                aria-label="Delete task"
                title="Delete task"
                className="p-1.5 rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--hover)] cursor-pointer"
              >
                <Trash2 size={14} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-1.5 rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--hover)] cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Drawer body */}
        <div
          className="flex-1 overflow-y-auto px-5 py-5 space-y-6"
          style={{ scrollbarGutter: 'stable' }}
        >
          {isLoading || !task ? (
            <div className="text-[13.5px] text-[var(--text-secondary)]">Loading task…</div>
          ) : (
            <>
              {/* Title */}
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={handleTitleBlur}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                placeholder="Untitled task"
                className="w-full bg-transparent text-[22px] font-bold tracking-tight outline-none text-[var(--text)] placeholder:text-[var(--text-tertiary)]"
              />

              {/* Properties */}
              <div className="divide-y divide-[var(--divider)]/60 border-y border-[var(--divider)] py-1">
                <PropertyRow label="Status">
                  <select
                    aria-label="Task status"
                    value={task.status}
                    onChange={(e) =>
                      updateTask.mutate({ id: task.id, patch: { status: e.target.value } })
                    }
                    className="h-7 px-2 rounded-[4px] bg-transparent hover:bg-[var(--hover)] text-[13.5px] text-[var(--text)] outline-none cursor-pointer"
                  >
                    <option value="todo">To do</option>
                    <option value="in_progress">In progress</option>
                    <option value="done">Done</option>
                  </select>
                </PropertyRow>

                <PropertyRow label="Urgency">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Task urgency"
                      value={task.urgency ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        const preset = urgencies.find((u) => u.id === val);
                        updateTask.mutate({
                          id: task.id,
                          patch: {
                            urgency: val,
                            urgency_color: preset ? preset.color : '',
                          },
                        });
                      }}
                      className="h-7 px-2 rounded-[4px] bg-transparent hover:bg-[var(--hover)] text-[13.5px] text-[var(--text)] outline-none cursor-pointer"
                    >
                      <option value="">None</option>
                      {urgencies.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.label}
                        </option>
                      ))}
                    </select>

                    {task.urgency && resolvedUrgency && (
                      <div className="flex items-center gap-1.5">
                        <span
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] border text-[11.5px] font-medium"
                          style={urgencyBadgeStyle(resolvedUrgency.color)}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: resolvedUrgency.color }}
                          />
                          {resolvedUrgency.label}
                        </span>
                        <input
                          type="color"
                          aria-label="Task custom urgency colour"
                          title="Custom colour for this task"
                          value={resolvedUrgency.color}
                          onChange={(e) =>
                            updateTask.mutate({
                              id: task.id,
                              patch: { urgency_color: e.target.value },
                            })
                          }
                          className="w-6 h-6 p-0 rounded-[4px] border border-[var(--divider)] bg-transparent cursor-pointer"
                        />
                        {URGENCY_SWATCHES.slice(0, 4).map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            aria-label={`Use urgency colour ${hex}`}
                            onClick={() =>
                              updateTask.mutate({
                                id: task.id,
                                patch: { urgency_color: hex },
                              })
                            }
                            className={`w-3.5 h-3.5 rounded-full cursor-pointer border ${
                              resolvedUrgency.color.toLowerCase() === hex.toLowerCase()
                                ? 'border-[var(--text)]'
                                : 'border-transparent opacity-70 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </PropertyRow>

                <PropertyRow label="Subject">
                  <select
                    aria-label="Task subject"
                    value={task.subject_id ?? ''}
                    onChange={(e) =>
                      updateTask.mutate({
                        id: task.id,
                        patch: { subject_id: e.target.value },
                      })
                    }
                    className="h-7 px-2 rounded-[4px] bg-transparent hover:bg-[var(--hover)] text-[13.5px] text-[var(--text)] outline-none cursor-pointer max-w-[240px]"
                  >
                    <option value="">None (general)</option>
                    {subjects.map(({ subject }) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}
                      </option>
                    ))}
                  </select>
                </PropertyRow>

                <PropertyRow label="Due date">
                  <input
                    type="date"
                    aria-label="Due date"
                    value={task.due_date ?? ''}
                    onChange={(e) =>
                      updateTask.mutate({
                        id: task.id,
                        patch: { due_date: e.target.value },
                      })
                    }
                    className="h-7 px-2 rounded-[4px] bg-transparent hover:bg-[var(--hover)] text-[13.5px] text-[var(--text)] outline-none"
                  />
                </PropertyRow>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
                  Notes
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  onBlur={handleNotesBlur}
                  rows={3}
                  placeholder="Add homework details, chapter numbers, or reminders…"
                  className="w-full px-3 py-2 rounded-[6px] bg-[var(--bg-sidebar)]/50 border border-[var(--divider)] focus:border-[var(--accent)] text-[13.5px] text-[var(--text)] placeholder:text-[var(--text-tertiary)] outline-none resize-none"
                />
              </div>

              {/* Subtasks */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-[var(--text-secondary)]">
                    Subtasks
                  </span>
                  {subtasks.length > 0 && (
                    <span className="text-[12px] text-[var(--text-tertiary)]">
                      {subtasksDone}/{subtasks.length}
                    </span>
                  )}
                </div>

                {subtasks.length > 0 && (
                  <div className="h-[2px] w-full bg-[var(--hover)] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--text)] transition-all duration-150"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                )}

                {subtasks.length > 0 && (
                  <div className="space-y-0.5">
                    {subtasks.map((st) => (
                      <SubtaskRow
                        key={st.id}
                        subtask={st}
                        onToggle={(completed) =>
                          updateSubtask.mutate({ id: st.id, patch: { completed } })
                        }
                        onRename={(nextTitle) =>
                          updateSubtask.mutate({ id: st.id, patch: { title: nextTitle } })
                        }
                        onDelete={() => deleteSubtask.mutate(st.id)}
                      />
                    ))}
                  </div>
                )}

                <form onSubmit={handleAddSubtask} className="flex items-center gap-2 pt-0.5">
                  <Plus size={14} className="text-[var(--text-tertiary)] shrink-0 ml-1" />
                  <input
                    type="text"
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    placeholder="Add a subtask…"
                    className="flex-1 h-8 px-1 bg-transparent text-[13.5px] text-[var(--text)] placeholder:text-[var(--text-tertiary)] outline-none border-b border-transparent focus:border-[var(--border-strong)]"
                  />
                  {newSubtaskTitle.trim() && (
                    <Button type="submit" size="sm" variant="secondary">
                      Add
                    </Button>
                  )}
                </form>
              </div>

              {/* Attachments */}
              <div className="space-y-3 pt-2 border-t border-[var(--divider)]">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-[var(--text-secondary)]">
                    Attachments
                  </span>
                  <Button type="button" size="sm" variant="secondary" onClick={handlePickFiles}>
                    <Upload size={13} />
                    Upload PDF / file
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      void handleFileList(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </div>

                {/* Drag-and-drop dropzone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    void handleFileList(e.dataTransfer.files);
                  }}
                  className={`rounded-[6px] border border-dashed px-3 py-4 text-center text-[12.5px] transition-colors ${
                    isDragging
                      ? 'border-[var(--text)] bg-[var(--hover)] text-[var(--text)]'
                      : 'border-[var(--border-strong)] text-[var(--text-tertiary)]'
                  }`}
                >
                  Drag &amp; drop PDFs or files here
                </div>

                {/* Add URL form */}
                <form onSubmit={handleAddUrl} className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="url"
                      value={urlValue}
                      onChange={(e) => setUrlValue(e.target.value)}
                      placeholder="https://… (attach a link)"
                      className="flex-1 min-w-0 h-8 px-2.5 rounded-[5px] bg-[var(--bg)] border border-[var(--divider)] focus:border-[var(--accent)] text-[13px] outline-none"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      variant="secondary"
                      disabled={!urlValue.trim() || addUrl.isPending}
                    >
                      Add link
                    </Button>
                  </div>
                  {urlValue.trim() && (
                    <input
                      type="text"
                      value={urlName}
                      onChange={(e) => setUrlName(e.target.value)}
                      placeholder="Optional link label"
                      className="w-full h-8 px-2.5 rounded-[5px] bg-[var(--bg)] border border-[var(--divider)] focus:border-[var(--accent)] text-[12.5px] outline-none"
                    />
                  )}
                </form>

                {attachError && (
                  <div className="p-2 rounded-[5px] border border-[var(--divider)] bg-[var(--bg-sidebar)] text-[12px] text-[var(--text)]">
                    {attachError}
                  </div>
                )}

                {attachments.length > 0 && (
                  <div className="space-y-1.5">
                    {attachments.map((att) => (
                      <AttachmentRow
                        key={att.id}
                        attachment={att}
                        onOpen={() =>
                          openAttachment.mutate(att.id, {
                            onError: (err) => setAttachError(formatIpcError(err)),
                          })
                        }
                        onDelete={() => deleteAttachment.mutate(att.id)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
