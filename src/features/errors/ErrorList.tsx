import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorCard } from './ErrorCard';
import type { AssessmentPart, ErrorEntry } from '@/lib/ipc';
import { useCreateError, useReorderErrors } from '@/lib/queries';

interface ErrorListProps {
  assessmentId: string;
  errors: ErrorEntry[];
  parts: AssessmentPart[];
}

export function ErrorList({ assessmentId, errors, parts }: ErrorListProps) {
  const createError = useCreateError();
  const reorderErrors = useReorderErrors();

  const handleAdd = async () => {
    await createError.mutateAsync({
      assessment_id: assessmentId,
      part_id: parts.length === 1 ? parts[0].id : null,
      question_ref: '',
      marks_lost: null,
      content_json: null,
      content_text: null,
      status: 'open',
    });
  };

  const moveError = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= errors.length) return;
    const ids = errors.map((e) => e.id);
    const [item] = ids.splice(index, 1);
    ids.splice(target, 0, item);
    await reorderErrors.mutateAsync({ assessmentId, ids });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-[16px] font-semibold">Error log</h2>
          <span className="text-[12.5px] text-[var(--text-secondary)]">
            {errors.length} {errors.length === 1 ? 'card' : 'cards'}
          </span>
        </div>
        <Button size="sm" onClick={handleAdd} disabled={createError.isPending}>
          <Plus size={14} />
          Add error
          <kbd className="ml-1 text-[11px] text-[var(--text-tertiary)]">⌘⏎</kbd>
        </Button>
      </div>

      {errors.length === 0 ? (
        <EmptyState
          title="No error cards yet"
          description="Log each mistake as a separate card with its question number, marks lost, notes, and screenshots."
          action={
            <Button size="sm" variant="primary" onClick={handleAdd}>
              <Plus size={14} />
              Add error card
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {errors.map((entry, idx) => (
            <ErrorCard
              key={entry.id}
              entry={entry}
              parts={parts}
              onMoveUp={errors.length > 1 && idx > 0 ? () => moveError(idx, -1) : undefined}
              onMoveDown={
                errors.length > 1 && idx < errors.length - 1 ? () => moveError(idx, 1) : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
