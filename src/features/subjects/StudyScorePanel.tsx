import { useMemo, useState } from 'react';
import { AlertCircle, RotateCcw, SlidersHorizontal, Target } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Tag } from '@/components/ui/Tag';
import { formatPct } from '@/lib/format';
import type { AssessmentRow, SubjectDetail } from '@/lib/ipc';
import { calculateScoreNeeded, calculateStudyScore } from '@/lib/studyScore';

interface StudyScorePanelProps {
  detail: SubjectDetail;
  assessments: AssessmentRow[];
  onGoToSettings: () => void;
}

const COMP_COLORS = ['#111111', '#4A4A4A', '#737373', '#9A9A9A', '#C2C2C2'];

export function StudyScorePanel({ detail, assessments, onGoToSettings }: StudyScorePanelProps) {
  const [whatIf, setWhatIf] = useState<Record<string, number | undefined>>({});
  const [showWhatIf, setShowWhatIf] = useState(false);

  const hasWhatIf = Object.values(whatIf).some((v) => v !== undefined);

  const result = useMemo(
    () =>
      calculateStudyScore({
        subject: detail.subject,
        components: detail.components,
        calibrationPoints: detail.calibration_points,
        assessments,
        whatIfOverrides: whatIf,
      }),
    [assessments, detail.calibration_points, detail.components, detail.subject, whatIf],
  );

  const scoreNeeded = useMemo(() => {
    if (!detail.subject.target_study_score) return null;
    return calculateScoreNeeded({
      calibrationPoints: detail.calibration_points,
      perComponent: result.perComponent,
      targetStudyScore: detail.subject.target_study_score,
    });
  }, [detail.calibration_points, detail.subject.target_study_score, result.perComponent]);

  const totalWeight = result.perComponent.reduce((s, c) => s + c.weightPct, 0);

  return (
    <div className="rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[12.5px] font-medium text-[var(--text-secondary)]">
              Expected study score
            </span>
            {result.incomplete && (
              <Tag color="yellow">
                <AlertCircle size={11} />
                Incomplete estimate
              </Tag>
            )}
            {hasWhatIf && <Tag color="purple">What-if active</Tag>}
          </div>

          {!result.hasCalibration ? (
            <div className="py-2 space-y-2">
              <div className="text-[18px] font-semibold text-[var(--text)]">
                Set up calibration to estimate study score
              </div>
              <p className="text-[13px] text-[var(--text-secondary)]">
                Weighted average so far: <strong>{formatPct(result.weightedPct)}</strong>. Add % → study score pairs in subject Settings.
              </p>
              <Button size="sm" variant="primary" onClick={onGoToSettings}>
                Set up calibration
              </Button>
            </div>
          ) : result.expected === null ? (
            <div className="py-1 text-[15px] text-[var(--text-secondary)]">
              Log results or set expected % in Settings to compute an estimate.
            </div>
          ) : (
            <div className="flex items-baseline gap-3">
              <span className="text-[40px] font-bold tracking-tight leading-none">
                {result.expected.toFixed(1)}
              </span>
              <span className="text-[14px] text-[var(--text-secondary)]">
                range {result.low?.toFixed(1)} – {result.high?.toFixed(1)} · weighted{' '}
                {formatPct(result.weightedPct)}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasWhatIf && (
            <Button size="sm" variant="ghost" onClick={() => setWhatIf({})}>
              <RotateCcw size={13} />
              Reset what-if
            </Button>
          )}
          {result.perComponent.length > 0 && (
            <Button
              size="sm"
              variant={showWhatIf ? 'primary' : 'secondary'}
              onClick={() => setShowWhatIf((v) => !v)}
            >
              <SlidersHorizontal size={13} />
              What-if sliders
            </Button>
          )}
        </div>
      </div>

      {/* Stacked contribution bar */}
      {totalWeight > 0 && (
        <div className="space-y-1.5">
          <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[var(--bg-sidebar)]">
            {result.perComponent.map((comp, idx) => {
              const widthPct = (comp.weightPct / totalWeight) * 100;
              return (
                <div
                  key={comp.componentId}
                  title={`${comp.name}: ${comp.weightPct}% weight · ${formatPct(comp.estimatePct)}`}
                  style={{
                    width: `${widthPct}%`,
                    backgroundColor:
                      comp.estimatePct !== null
                        ? COMP_COLORS[idx % COMP_COLORS.length]
                        : 'var(--divider)',
                  }}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[var(--text-secondary)]">
            {result.perComponent.map((comp, idx) => (
              <span key={comp.componentId} className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{
                    backgroundColor:
                      comp.estimatePct !== null
                        ? COMP_COLORS[idx % COMP_COLORS.length]
                        : 'var(--text-tertiary)',
                  }}
                />
                <span className="font-medium text-[var(--text)]">{comp.name}</span>
                <span>({comp.weightPct}%):</span>
                <span>{formatPct(comp.estimatePct)}</span>
                {comp.source === 'override' && (
                  <span className="text-[11px] text-[var(--text-tertiary)]">(est)</span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Score needed for target */}
      {detail.subject.target_study_score !== null && scoreNeeded && (
        <div className="flex items-center gap-2 text-[13px] px-3 py-2 rounded-[5px] bg-[var(--bg-sidebar)]">
          <Target size={14} className="text-[var(--accent)] shrink-0" />
          <span>
            For target <strong>{detail.subject.target_study_score}</strong> (≈
            {scoreNeeded.targetPct.toFixed(1)}% weighted):{' '}
            {scoreNeeded.neededExamPct !== null ? (
              scoreNeeded.reachable ? (
                <span>
                  need an average of <strong>{scoreNeeded.neededExamPct.toFixed(1)}%</strong> across exam papers.
                </span>
              ) : (
                <span className="text-[var(--danger)] font-medium">
                  not reachable ({scoreNeeded.neededExamPct.toFixed(1)}% needed).
                </span>
              )
            ) : (
              'configure exam paper weights to calculate.'
            )}
          </span>
        </div>
      )}

      {/* What-if sliders */}
      {showWhatIf && result.perComponent.length > 0 && (
        <div className="pt-3 border-t border-[var(--divider)] space-y-2.5">
          <div className="text-[12.5px] font-medium text-[var(--text-secondary)]">
            Adjust component % to preview impact on study score
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {result.perComponent.map((comp) => {
              const val = whatIf[comp.componentId] ?? comp.estimatePct ?? 75;
              return (
                <div key={comp.componentId} className="space-y-1">
                  <div className="flex justify-between text-[12.5px]">
                    <span className="font-medium">{comp.name}</span>
                    <span>{val.toFixed(0)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={val}
                    onChange={(e) =>
                      setWhatIf((prev) => ({
                        ...prev,
                        [comp.componentId]: parseFloat(e.target.value),
                      }))
                    }
                    className="w-full accent-[var(--accent)]"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      <p className="text-[11.5px] text-[var(--text-tertiary)]">
        Estimate only. Real study scores depend on SAC moderation and the statewide cohort.
      </p>
    </div>
  );
}
