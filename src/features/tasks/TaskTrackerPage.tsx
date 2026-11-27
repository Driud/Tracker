import { useMemo, useState } from 'react';
import { Calendar, Check, CheckSquare, Palette, Paperclip, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { Tag } from '@/components/ui/Tag';
import { TaskDrawer } from './TaskDrawer';
import { formatShortDate } from '@/lib/dates';
import {
  useCreateTask,
  useSubjects,
  useTasks,
  useUpdateTask,
} from '@/lib/queries';
import {
  DEFAULT_URGENCIES,
  URGENCY_SWATCHES,
  resolveTaskUrgency,
  urgencyBadgeStyle,
  useUrgencies,
  type UrgencyOption,
} from '@/lib/urgencies';

type StatusTab = 'active' | 'completed' | 'all';

export function TaskTrackerPage() {
  const [statusTab, setStatusTab] = useState<StatusTab>('active');
  const [subjectId, setSubjectId] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskUrgency, setNewTaskUrgency] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [draftUrgencies, setDraftUrgencies] = useState<UrgencyOption[]>(DEFAULT_URGENCIES);
  const [newUrgLabel, setNewUrgLabel] = useState('');
  const [newUrgColor, setNewUrgColor] = useState('#2563EB');

  const { data: subjects = [] } = useSubjects(false);
  const { urgencies, saveUrgencies } = useUrgencies();
  const { data: rows = [], isLoading } = useTasks({
    subject_id: subjectId || null,
    urgency: urgencyFilter || null,
    query: searchQuery.trim() || null,
  });
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();

  const visibleRows = useMemo(() => {
    return rows.filter(({ task }) => {
      if (statusTab === 'active') return task.status !== 'done';
      if (statusTab === 'completed') return task.status === 'done';
      return true;
    });
  }, [rows, statusTab]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    const preset = urgencies.find((u) => u.id === newTaskUrgency);
    const created = await createTask.mutateAsync({
      title: trimmed,
      subject_id: subjectId || null,
      due_date: null,
      urgency: preset ? preset.id : null,
      urgency_color: preset ? preset.color : null,
    });
    setNewTaskTitle('');
    setSelectedTaskId(created.task.id);
  };

  const openManageUrgencies = () => {
    setDraftUrgencies(urgencies.map((u) => ({ ...u })));
    setNewUrgLabel('');
    setNewUrgColor('#2563EB');
    setManageOpen(true);
  };

  const handleAddDraftUrgency = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newUrgLabel.trim();
    if (!label) return;
    const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `u-${Date.now()}`;
    if (draftUrgencies.some((u) => u.id === id)) return;
    setDraftUrgencies((prev) => [...prev, { id, label, color: newUrgColor }]);
    setNewUrgLabel('');
  };

  const handleSaveUrgencies = async () => {
    const cleaned = draftUrgencies.filter((u) => u.label.trim().length > 0);
    if (cleaned.length === 0) return;
    await saveUrgencies(cleaned);
    setManageOpen(false);
  };

  return (
    <div className="notion-page full-width max-w-[960px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[30px] font-bold tracking-tight">Task Tracker</h1>
          <p className="text-[13.5px] text-[var(--text-secondary)]">
            Track homework, study checklists, urgency tags, and attach PDFs or links in a focused side view.
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={openManageUrgencies}>
          <Palette size={13} />
          Urgency colours
        </Button>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Filter tasks by status"
          className="inline-flex items-center p-0.5 rounded-[5px] bg-[var(--hover)] text-[12.5px] font-medium"
        >
          {(['active', 'completed', 'all'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusTab(tab)}
              className={`px-3 py-1 rounded-[4px] capitalize cursor-pointer transition-colors ${
                statusTab === tab
                  ? 'bg-[var(--bg)] text-[var(--text)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks…"
              className="h-8 pl-8 pr-2.5 w-44 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13px] outline-none focus:border-[var(--accent)]"
            />
          </div>

          <select
            aria-label="Filter by urgency"
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value)}
            className="h-8 px-2.5 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13px]"
          >
            <option value="">All urgencies</option>
            {urgencies.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by subject"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="h-8 px-2.5 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13px]"
          >
            <option value="">All subjects</option>
            {subjects.map(({ subject }) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Inline quick task creation */}
      <form
        onSubmit={handleCreateTask}
        className="flex flex-wrap items-center gap-2 p-2 rounded-[6px] border border-[var(--divider)] bg-[var(--bg-card)] focus-within:border-[var(--accent)]"
      >
        <Plus size={15} className="text-[var(--text-tertiary)] ml-1.5 shrink-0" />
        <input
          type="text"
          value={newTaskTitle}
          onChange={(e) => setNewTaskTitle(e.target.value)}
          placeholder="New task (e.g. Do Biz Math homework)… press Enter to add"
          className="flex-1 min-w-[200px] h-8 bg-transparent text-[14px] outline-none text-[var(--text)] placeholder:text-[var(--text-tertiary)]"
        />
        <select
          aria-label="New task urgency"
          value={newTaskUrgency}
          onChange={(e) => setNewTaskUrgency(e.target.value)}
          className="h-7 px-2 rounded-[4px] bg-[var(--bg-sidebar)] border border-[var(--divider)] text-[12.5px] text-[var(--text)]"
        >
          <option value="">No urgency</option>
          {urgencies.map((u) => (
            <option key={u.id} value={u.id}>
              {u.label}
            </option>
          ))}
        </select>
        {newTaskTitle.trim() && (
          <Button type="submit" size="sm" variant="primary" disabled={createTask.isPending}>
            Add task
          </Button>
        )}
      </form>

      {/* Task rows */}
      {isLoading ? (
        <div className="text-[13.5px] text-[var(--text-secondary)] py-6">Loading tasks…</div>
      ) : visibleRows.length === 0 ? (
        <EmptyState
          icon={<CheckSquare size={22} />}
          title={statusTab === 'completed' ? 'No completed tasks yet' : 'No tasks here yet'}
          description="Type a task above and click it to add subtasks, notes, urgency colour tags, PDFs, or links."
        />
      ) : (
        <div className="border border-[var(--divider)] rounded-[6px] divide-y divide-[var(--divider)] bg-[var(--bg-card)]">
          {visibleRows.map((row) => {
            const { task, subject_name, subject_icon, subtasks_done, subtasks_total, attachments_count } =
              row;
            const done = task.status === 'done';
            const selected = selectedTaskId === task.id;
            const resolvedUrgency = resolveTaskUrgency(task, urgencies);

            return (
              <div
                key={task.id}
                onClick={() => setSelectedTaskId(task.id)}
                className={`flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer transition-colors ${
                  selected ? 'bg-[var(--active)]' : 'hover:bg-[var(--hover)]/50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateTask.mutate({
                        id: task.id,
                        patch: { status: done ? 'todo' : 'done' },
                      });
                    }}
                    aria-label={done ? `Mark "${task.title}" active` : `Mark "${task.title}" done`}
                    className={`w-4 h-4 rounded-[3px] border flex items-center justify-center shrink-0 cursor-pointer ${
                      done
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg)]'
                    }`}
                  >
                    {done && <Check size={11} strokeWidth={2.5} />}
                  </button>

                  <span
                    className={`text-[14px] font-medium truncate ${
                      done ? 'line-through text-[var(--text-tertiary)]' : 'text-[var(--text)]'
                    }`}
                  >
                    {task.title}
                  </span>

                  {resolvedUrgency && (
                    <span
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] border text-[11.5px] font-medium shrink-0"
                      style={urgencyBadgeStyle(resolvedUrgency.color)}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: resolvedUrgency.color }}
                      />
                      {resolvedUrgency.label}
                    </span>
                  )}

                  {task.status === 'in_progress' && <Tag>In progress</Tag>}

                  {subject_name && (
                    <Tag>
                      <SubjectIcon name={subject_icon} size={11} />
                      {subject_name}
                    </Tag>
                  )}
                </div>

                <div className="flex items-center gap-3 text-[12px] text-[var(--text-secondary)] shrink-0">
                  {subtasks_total > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <CheckSquare size={12} />
                      {subtasks_done}/{subtasks_total}
                    </span>
                  )}
                  {attachments_count > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Paperclip size={12} />
                      {attachments_count}
                    </span>
                  )}
                  {task.due_date && (
                    <span className="inline-flex items-center gap-1 text-[var(--text-tertiary)]">
                      <Calendar size={12} />
                      {formatShortDate(task.due_date)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TaskDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />

      {/* Manage urgencies dialog */}
      <Dialog
        open={manageOpen}
        onOpenChange={setManageOpen}
        title="Customise urgency colours"
        description="Pick custom colours, rename urgency levels, or add your own urgency tags for tasks."
      >
        <div className="space-y-4">
          <div className="divide-y divide-[var(--divider)] border border-[var(--divider)] rounded-[6px]">
            {draftUrgencies.map((item, idx) => (
              <div key={item.id} className="flex items-center gap-2.5 px-3 py-2">
                <input
                  type="color"
                  aria-label={`Colour for ${item.label}`}
                  value={item.color}
                  onChange={(e) => {
                    const nextColor = e.target.value;
                    setDraftUrgencies((prev) =>
                      prev.map((u, i) => (i === idx ? { ...u, color: nextColor } : u)),
                    );
                  }}
                  className="w-7 h-7 p-0 rounded-[4px] border border-[var(--divider)] bg-transparent cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={item.label}
                  onChange={(e) => {
                    const nextLabel = e.target.value;
                    setDraftUrgencies((prev) =>
                      prev.map((u, i) => (i === idx ? { ...u, label: nextLabel } : u)),
                    );
                  }}
                  aria-label={`Urgency label ${idx + 1}`}
                  className="flex-1 h-8 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--divider)] focus:border-[var(--accent)] text-[13.5px] outline-none"
                />
                <div className="hidden sm:flex items-center gap-1">
                  {URGENCY_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        setDraftUrgencies((prev) =>
                          prev.map((u, i) => (i === idx ? { ...u, color: hex } : u)),
                        )
                      }
                      className={`w-3.5 h-3.5 rounded-full cursor-pointer border ${
                        item.color.toLowerCase() === hex.toLowerCase()
                          ? 'border-[var(--text)]'
                          : 'border-transparent opacity-65 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                {draftUrgencies.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraftUrgencies((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label={`Remove ${item.label}`}
                    className="p-1 rounded-[4px] text-[var(--text-tertiary)] hover:text-[var(--text)] cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleAddDraftUrgency} className="flex items-center gap-2">
            <input
              type="color"
              aria-label="New urgency colour"
              value={newUrgColor}
              onChange={(e) => setNewUrgColor(e.target.value)}
              className="w-8 h-8 p-0 rounded-[4px] border border-[var(--divider)] bg-transparent cursor-pointer shrink-0"
            />
            <input
              type="text"
              value={newUrgLabel}
              onChange={(e) => setNewUrgLabel(e.target.value)}
              placeholder="Add urgency (e.g. Exam Week, Critical)…"
              className="flex-1 h-8 px-2.5 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13.5px] outline-none focus:border-[var(--accent)]"
            />
            <Button type="submit" size="sm" variant="secondary">
              <Plus size={13} />
              Add
            </Button>
          </form>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--divider)]">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setDraftUrgencies(DEFAULT_URGENCIES.map((u) => ({ ...u })))}
            >
              Reset defaults
            </Button>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={() => setManageOpen(false)}>
                Cancel
              </Button>
              <Button type="button" variant="primary" onClick={handleSaveUrgencies}>
                Save colours
              </Button>
            </div>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
