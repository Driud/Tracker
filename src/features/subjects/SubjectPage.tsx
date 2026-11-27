import { useMemo, useState } from 'react';
import { Link, useParams } from '@tanstack/react-router';
import { Calendar, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { Tabs, TabContent } from '@/components/ui/Tabs';
import { Tag } from '@/components/ui/Tag';
import {
  BarByCategoryChart,
  MarksLostChart,
  TrendChart,
} from '@/components/charts/SubjectCharts';
import { AssessmentsTable } from '@/features/assessments/AssessmentsTable';
import { ErrorCard } from '@/features/errors/ErrorCard';
import { StudyScorePanel } from './StudyScorePanel';
import { SubjectEditor } from './SubjectEditor';
import {
  buildMarksLostSeries,
  buildTrendSeries,
  countErrorsByStatus,
  groupAvgByCompany,
  groupAvgByYear,
} from '@/lib/analytics';
import { daysUntil, formatCountdown } from '@/lib/dates';
import { formatPct } from '@/lib/format';
import { invertStudyScore } from '@/lib/studyScore';
import { useAssessments, useErrors, useSubject } from '@/lib/queries';
import { useUiStore } from '@/stores/uiStore';

export function SubjectPage() {
  const { id } = useParams({ from: '/subjects/$id' });
  const { data: detail, isLoading } = useSubject(id);
  const { data: assessments = [] } = useAssessments({
    subject_id: id,
    include_archived_subjects: true,
  });
  const { data: errors = [] } = useErrors({ subject_id: id });
  const openNewAssessment = useUiStore((s) => s.openNewAssessment);
  const isAdvanced = useUiStore((s) => s.appMode === 'advanced');

  const [tab, setTab] = useState('overview');
  const [errorStatusFilter, setErrorStatusFilter] = useState('');
  const [errorQuery, setErrorQuery] = useState('');

  const trend = useMemo(() => buildTrendSeries(assessments, 3), [assessments]);
  const byCompany = useMemo(() => groupAvgByCompany(assessments), [assessments]);
  const byYear = useMemo(() => groupAvgByYear(assessments), [assessments]);
  const marksLost = useMemo(() => buildMarksLostSeries(assessments), [assessments]);
  const errCounts = useMemo(() => countErrorsByStatus(errors), [errors]);

  const filteredErrors = useMemo(() => {
    const q = errorQuery.trim().toLowerCase();
    return errors.filter((ev) => {
      if (errorStatusFilter && ev.error.status !== errorStatusFilter) return false;
      if (q) {
        const hay = `${ev.error.question_ref} ${ev.error.content_text ?? ''} ${ev.assessment_title}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [errors, errorQuery, errorStatusFilter]);

  if (isLoading) {
    return <div className="notion-page text-[var(--text-secondary)]">Loading subject…</div>;
  }
  if (!detail) {
    return (
      <div className="notion-page">
        <EmptyState
          title="Subject not found"
          description="This subject may have been moved to Trash."
          action={
            <Link to="/">
              <Button>Go home</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const { subject, calibration_points } = detail;
  const countdown = isAdvanced ? formatCountdown(daysUntil(subject.exam_date)) : null;
  const targetPct =
    isAdvanced && subject.target_study_score !== null && calibration_points.length > 0
      ? invertStudyScore(
          calibration_points.map((p) => ({ percent: p.percent, study_score: p.study_score })),
          subject.target_study_score,
        )
      : null;

  const latestResultPct = trend.points.at(-1)?.pct ?? null;
  const avgResultPct =
    trend.points.length > 0
      ? trend.points.reduce((s, p) => s + p.pct, 0) / trend.points.length
      : null;

  return (
    <div className="notion-page full-width max-w-[1160px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-sidebar)] flex items-center justify-center shrink-0">
            <SubjectIcon name={subject.icon} size={22} className="text-[var(--text)]" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-[32px] font-bold tracking-tight leading-tight">
                {subject.name}
              </h1>
              {isAdvanced && subject.units && (
                <Tag color={subject.color}>
                  Units {subject.units}
                  {subject.academic_year ? ` · ${subject.academic_year}` : ''}
                </Tag>
              )}
              {subject.archived && <Tag color="gray">Archived</Tag>}
            </div>
            {countdown && (
              <div className="flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)] mt-1">
                <Calendar size={13} />
                <span>Final exam {countdown}</span>
              </div>
            )}
          </div>
        </div>

        <Button
          variant="primary"
          onClick={() => openNewAssessment({ subjectId: subject.id })}
        >
          <Plus size={14} />
          Log assessment
        </Button>
      </div>

      <Tabs
        value={tab}
        onValueChange={setTab}
        items={[
          { value: 'overview', label: 'Overview' },
          { value: 'assessments', label: 'Assessments', badge: assessments.length },
          { value: 'errors', label: 'Errors', badge: errCounts.open },
          { value: 'settings', label: 'Settings' },
        ]}
      >
        <TabContent value="overview" className="space-y-6">
          {isAdvanced ? (
            <StudyScorePanel
              detail={detail}
              assessments={assessments}
              onGoToSettings={() => setTab('settings')}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)]">
                <div className="text-[12.5px] text-[var(--text-secondary)]">Latest result</div>
                <div className="text-[26px] font-bold mt-0.5">{formatPct(latestResultPct)}</div>
              </div>
              <div className="p-4 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)]">
                <div className="text-[12.5px] text-[var(--text-secondary)]">Average</div>
                <div className="text-[26px] font-bold mt-0.5">{formatPct(avgResultPct)}</div>
              </div>
              <div className="p-4 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)]">
                <div className="text-[12.5px] text-[var(--text-secondary)]">Open errors</div>
                <div className="text-[26px] font-bold mt-0.5">{errCounts.open}</div>
              </div>
            </div>
          )}

          <div className="p-4 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)]">
            <h3 className="text-[14.5px] font-semibold mb-3">Performance over time</h3>
            <TrendChart
              points={trend.points}
              partLabels={trend.partLabels}
              targetPct={targetPct}
            />
          </div>

          <div className={isAdvanced ? 'grid grid-cols-1 lg:grid-cols-2 gap-4' : ''}>
            <div className="p-4 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)]">
              <h3 className="text-[14.5px] font-semibold mb-3">Average % by company</h3>
              <BarByCategoryChart data={byCompany} emptyLabel="No company exam data yet" />
            </div>

            {isAdvanced && (
              <div className="p-4 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)]">
                <h3 className="text-[14.5px] font-semibold mb-3">Average % by paper year</h3>
                <BarByCategoryChart data={byYear} emptyLabel="No paper year data yet" />
              </div>
            )}
          </div>

          {isAdvanced && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)]">
                <h3 className="text-[14.5px] font-semibold mb-3">Marks lost over time</h3>
                <MarksLostChart data={marksLost} />
              </div>

              <div className="p-4 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)] flex flex-col justify-between">
                <h3 className="text-[14.5px] font-semibold mb-3">Error log summary</h3>
                <div className="grid grid-cols-3 gap-3 my-auto">
                  <div className="p-3 rounded-[6px] bg-[var(--bg-sidebar)]">
                    <div className="text-[12px] text-[var(--text-secondary)]">Open</div>
                    <div className="text-[26px] font-bold text-[var(--danger)]">
                      {errCounts.open}
                    </div>
                  </div>
                  <div className="p-3 rounded-[6px] bg-[var(--bg-sidebar)]">
                    <div className="text-[12px] text-[var(--text-secondary)]">Reviewing</div>
                    <div className="text-[26px] font-bold text-[var(--warning)]">
                      {errCounts.reviewing}
                    </div>
                  </div>
                  <div className="p-3 rounded-[6px] bg-[var(--bg-sidebar)]">
                    <div className="text-[12px] text-[var(--text-secondary)]">Resolved</div>
                    <div className="text-[26px] font-bold text-[var(--success)]">
                      {errCounts.resolved}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </TabContent>

        <TabContent value="assessments">
          <AssessmentsTable rows={assessments} lockedSubjectId={subject.id} />
        </TabContent>

        <TabContent value="errors" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]"
              />
              <input
                type="text"
                value={errorQuery}
                onChange={(e) => setErrorQuery(e.target.value)}
                placeholder="Search question or notes…"
                className="h-8 pl-8 pr-2.5 w-60 rounded-[5px] bg-[var(--bg)] border border-[var(--divider)] text-[13px] outline-none focus:border-[var(--accent)]"
              />
            </div>

            <select
              value={errorStatusFilter}
              onChange={(e) => setErrorStatusFilter(e.target.value)}
              className="h-8 px-2 rounded-[5px] bg-[var(--bg)] border border-[var(--divider)] text-[13px]"
            >
              <option value="">All statuses</option>
              <option value="open">Open</option>
              <option value="reviewing">Reviewing</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>

          {filteredErrors.length === 0 ? (
            <EmptyState
              title="No matching error cards"
              description="Error cards logged inside this subject's assessments will appear here."
            />
          ) : (
            <div className="space-y-3">
              {filteredErrors.map((ev) => (
                <ErrorCard
                  key={ev.error.id}
                  entry={ev.error}
                  parts={[]}
                  contextLabel={`${ev.assessment_title}${ev.part_label ? ` · ${ev.part_label}` : ''}`}
                />
              ))}
            </div>
          )}
        </TabContent>

        <TabContent value="settings">
          <div className="max-w-[780px] p-5 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)]">
            <SubjectEditor initial={detail} />
          </div>
        </TabContent>
      </Tabs>
    </div>
  );
}
