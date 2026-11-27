import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Trash2 } from 'lucide-react';
import { RichEditor } from '@/components/editor/RichEditor';
import { Tag } from '@/components/ui/Tag';
import { formatShortDate } from '@/lib/dates';
import { formatStatus, statusBadgeColor } from '@/lib/format';
import type { AssessmentPart, ErrorEntry } from '@/lib/ipc';
import { useDeleteError, useRestoreError, useUpdateError } from '@/lib/queries';
import { useUiStore } from '@/stores/uiStore';

interface ErrorCardProps {
  entry: ErrorEntry;
  parts: AssessmentPart[];
  contextLabel?: string;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

export function ErrorCard({
  entry,
  parts,
  contextLabel,
  onMoveUp,
  onMoveDown,
}: ErrorCardProps) {
  const updateError = useUpdateError();
  const deleteError = useDeleteError();
  const restoreError = useRestoreError();
  const pushToast = useUiStore((s) => s.pushToast);

  const [collapsed, setCollapsed] = useState(false);
  const [questionRef, setQuestionRef] = useState(entry.question_ref);
  const [marksLost, setMarksLost] = useState(
    entry.marks_lost !== null ? String(entry.marks_lost) : '',
  );
  const [partId, setPartId] = useState(entry.part_id ?? '');
  const [status, setStatus] = useState(entry.status);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setQuestionRef(entry.question_ref);
    setMarksLost(entry.marks_lost !== null ? String(entry.marks_lost) : '');
    setPartId(entry.part_id ?? '');
    setStatus(entry.status);
  }, [entry.id, entry.question_ref, entry.marks_lost, entry.part_id, entry.status]);

  const scheduleContentSave = (json: string, text: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      updateError.mutate({
        id: entry.id,
        patch: { content_json: json, content_text: text },
      });
    }, 400);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const nextStatus = (cur: string): 'open' | 'reviewing' | 'resolved' => {
    if (cur === 'open') return 'reviewing';
    if (cur === 'reviewing') return 'resolved';
    return 'open';
  };

  const handleDelete = async () => {
    await deleteError.mutateAsync(entry.id);
    pushToast({
      message: `Deleted error "${questionRef || 'Untitled'}"`,
      onUndo: () => restoreError.mutateAsync(entry.id).then(() => {}),
    });
  };

  return (
    <div className="w-full min-w-0 rounded-[6px] border border-[var(--divider)] bg-[var(--bg-card)] overflow-hidden transition-colors">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-[var(--bg-sidebar)]/55 border-b border-[var(--divider)]">
        {(onMoveUp || onMoveDown) && (
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={onMoveUp}
              disabled={!onMoveUp}
              aria-label="Move error card up"
              title="Move up"
              className="p-0.5 rounded-[4px] text-[var(--text-tertiary)] hover:text-[var(--text)] hover:bg-[var(--hover)] disabled:opacity-30 cursor-pointer disabled:cursor-default"
            >
              <ArrowUp size={13} />
            </button>
            <button
              type="button"
              onClick={onMoveDown}
              disabled={!onMoveDown}
              aria-label="Move error card down"
              title="Move down"
              className="p-0.5 rounded-[4px] text-[var(--text-tertiary)] hover:text-[var(--text)] hover:bg-[var(--hover)] disabled:opacity-30 cursor-pointer disabled:cursor-default"
            >
              <ArrowDown size={13} />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand error card' : 'Collapse error card'}
          className="text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer"
        >
          {collapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
        </button>

        {contextLabel && (
          <span className="text-[12px] text-[var(--text-secondary)] font-medium mr-1">
            {contextLabel}
          </span>
        )}

        <input
          type="text"
          value={questionRef}
          onChange={(e) => setQuestionRef(e.target.value)}
          onBlur={() => {
            if (questionRef.trim() !== entry.question_ref) {
              updateError.mutate({ id: entry.id, patch: { question_ref: questionRef.trim() } });
            }
          }}
          placeholder="Question (e.g. Q3b)"
          className="w-28 sm:w-32 h-7 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--divider)] focus:border-[var(--accent)] text-[13px] font-medium outline-none"
        />

        {parts.length > 1 && (
          <select
            value={partId}
            onChange={(e) => {
              const v = e.target.value;
              setPartId(v);
              updateError.mutate({ id: entry.id, patch: { part_id: v || null } });
            }}
            aria-label="Part"
            className="h-7 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--divider)] text-[12.5px] text-[var(--text-secondary)]"
          >
            <option value="">All / general</option>
            {parts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        )}

        <div className="flex items-center gap-1">
          <span className="text-[12px] text-[var(--text-secondary)]">−</span>
          <input
            type="number"
            step="0.5"
            min="0"
            value={marksLost}
            onChange={(e) => setMarksLost(e.target.value)}
            onBlur={() => {
              const val = marksLost.trim() ? parseFloat(marksLost) : null;
              updateError.mutate({
                id: entry.id,
                patch: { marks_lost: val !== null && !Number.isNaN(val) ? val : null },
              });
            }}
            placeholder="0"
            aria-label="Marks lost"
            className="w-14 h-7 px-1.5 rounded-[4px] bg-[var(--bg)] border border-[var(--divider)] focus:border-[var(--accent)] text-[13px] text-center outline-none"
          />
          <span className="text-[12px] text-[var(--text-secondary)]">marks</span>
        </div>

        <div className="flex-1" />

        {entry.next_review_on && status !== 'resolved' && (
          <span className="text-[12px] text-[var(--text-secondary)]">
            Next review: {formatShortDate(entry.next_review_on)}
          </span>
        )}

        <Tag
          color={statusBadgeColor(status)}
          onClick={() => {
            const next = nextStatus(status);
            setStatus(next);
            updateError.mutate({ id: entry.id, patch: { status: next } });
          }}
        >
          {formatStatus(status)}
        </Tag>

        <button
          type="button"
          onClick={handleDelete}
          aria-label="Delete error card"
          className="p-1 rounded-[4px] text-[var(--text-tertiary)] hover:text-[var(--danger)] hover:bg-[var(--hover)] cursor-pointer"
        >
          <Trash2 size={14} />
        </button>
      </div>

      {/* Body */}
      {!collapsed && (
        <div className="p-3 min-w-0">
          <RichEditor
            initialJson={entry.content_json}
            assessmentId={entry.assessment_id}
            errorEntryId={entry.id}
            onChange={scheduleContentSave}
          />
        </div>
      )}
    </div>
  );
}
