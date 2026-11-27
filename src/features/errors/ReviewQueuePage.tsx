import { useCallback, useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { CheckCircle2, Eye, Repeat, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Tag } from '@/components/ui/Tag';
import { RichEditor } from '@/components/editor/RichEditor';
import { useDueErrors, useReviewError } from '@/lib/queries';
import { formatShortDate } from '@/lib/dates';

export function ReviewQueuePage() {
  const { data: due = [], isLoading } = useDueErrors();
  const reviewError = useReviewError();
  const [revealed, setRevealed] = useState(false);

  const current = due[0];

  useEffect(() => {
    setRevealed(false);
  }, [current?.error.id]);

  const submitOutcome = useCallback(
    async (outcome: 'again' | 'good') => {
      if (!current) return;
      await reviewError.mutateAsync({ id: current.error.id, outcome });
      setRevealed(false);
    },
    [current, reviewError],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!current) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space' && !revealed) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && e.key === '1') {
        e.preventDefault();
        void submitOutcome('again');
      } else if (revealed && e.key === '2') {
        e.preventDefault();
        void submitOutcome('good');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [current, revealed, submitOutcome]);

  return (
    <div className="notion-page">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-[32px] font-bold tracking-tight">Review queue</h1>
          <p className="text-[14px] text-[var(--text-secondary)]">
            Spaced re-review for errors due today. Space to reveal, 1 for still shaky, 2 for got it.
          </p>
        </div>
        {due.length > 0 && (
          <span className="text-[13px] font-medium text-[var(--text-secondary)]">
            {due.length} due
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="text-[14px] text-[var(--text-secondary)] py-10">Loading queue…</div>
      ) : !current ? (
        <EmptyState
          icon={<CheckCircle2 size={32} className="text-[var(--success)]" />}
          title="All caught up"
          description="No error cards are due for review today. New errors and cards due on upcoming dates will appear here automatically."
          action={
            <Link to="/assessments">
              <Button>Browse assessments</Button>
            </Link>
          }
        />
      ) : (
        <div className="rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--divider)] flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-sidebar)]/50">
            <div className="flex items-center gap-2 flex-wrap">
              <Tag color={current.subject_color}>
                {current.subject_icon ? `${current.subject_icon} ` : ''}
                {current.subject_name}
              </Tag>
              <Link
                to="/assessments/$id"
                params={{ id: current.error.assessment_id }}
                className="text-[13.5px] font-medium hover:underline"
              >
                {current.assessment_title}
              </Link>
              {current.part_label && (
                <span className="text-[13px] text-[var(--text-secondary)]">
                  · {current.part_label}
                </span>
              )}
            </div>
            <div className="text-[12.5px] text-[var(--text-secondary)] flex items-center gap-2">
              <Repeat size={13} />
              Box {current.error.review_box} · Due{' '}
              {formatShortDate(current.error.next_review_on) || 'today'}
            </div>
          </div>

          <div className="p-6 space-y-5">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <div className="text-[12px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">
                  Question
                </div>
                <div className="text-[26px] font-bold">
                  {current.error.question_ref || 'Untitled error'}
                </div>
              </div>
              {current.error.marks_lost !== null && (
                <Tag color="red">−{current.error.marks_lost} marks</Tag>
              )}
            </div>

            {!revealed ? (
              <div className="py-10 flex flex-col items-center justify-center border border-dashed border-[var(--divider)] rounded-[6px] gap-3">
                <p className="text-[13.5px] text-[var(--text-secondary)]">
                  Try recalling the mistake and correct method before revealing.
                </p>
                <Button variant="primary" onClick={() => setRevealed(true)}>
                  <Eye size={14} />
                  Reveal notes (Space)
                </Button>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="p-4 rounded-[6px] border border-[var(--divider)] bg-[var(--bg-sidebar)]/40">
                  {current.error.content_json ? (
                    <RichEditor
                      key={current.error.id}
                      initialJson={current.error.content_json}
                      readOnly={true}
                      onChange={() => {}}
                    />
                  ) : (
                    <p className="text-[14px] text-[var(--text-secondary)] italic">
                      {current.error.content_text || 'No notes recorded for this card.'}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--divider)]">
                  <Button
                    variant="secondary"
                    onClick={() => submitOutcome('again')}
                    disabled={reviewError.isPending}
                  >
                    <RotateCcw size={14} />
                    Still shaky · tomorrow (1)
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => submitOutcome('good')}
                    disabled={reviewError.isPending}
                  >
                    <CheckCircle2 size={14} />
                    Got it · box {Math.min(5, current.error.review_box + 1)} (2)
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
