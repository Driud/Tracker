import { useMemo } from 'react';
import { Link } from '@tanstack/react-router';
import { useQueries } from '@tanstack/react-query';
import { format, startOfWeek } from 'date-fns';
import { Calendar, CheckCircle2, Plus, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { Tag } from '@/components/ui/Tag';
import { Sparkline } from '@/components/charts/SubjectCharts';
import { daysUntil, formatCountdown, formatShortDate, parseIsoDate, todayIso } from '@/lib/dates';
import { formatPct } from '@/lib/format';
import { ipc } from '@/lib/ipc';
import { qk, useAssessments, useDueErrors, useSubjects } from '@/lib/queries';
import { calculateStudyScore } from '@/lib/studyScore';
import { useUiStore } from '@/stores/uiStore';

function greetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function HomePage() {
  const { data: subjects = [], isLoading } = useSubjects(false);
  const { data: assessments = [] } = useAssessments({});
  const { data: dueErrors = [] } = useDueErrors();
  const openNewAssessment = useUiStore((s) => s.openNewAssessment);
  const isAdvanced = useUiStore((s) => s.appMode === 'advanced');

  const subjectDetails = useQueries({
    queries: isAdvanced
      ? subjects.map(({ subject }) => ({
          queryKey: qk.subject(subject.id),
          queryFn: () => ipc.subjectGet(subject.id),
        }))
      : [],
  });

  const detailMap = useMemo(() => {
    const m = new Map<string, (typeof subjectDetails)[number]['data']>();
    subjects.forEach((s, idx) => {
      if (subjectDetails[idx]?.data) m.set(s.subject.id, subjectDetails[idx].data);
    });
    return m;
  }, [subjects, subjectDetails]);

  const now = useMemo(() => new Date(), []);
  const today = todayIso();
  const weekStart = format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd');

  const papersThisWeek = useMemo(() => {
    return assessments.filter(
      (r) =>
        r.assessment.status === 'completed' &&
        r.effective_date &&
        r.effective_date >= weekStart &&
        r.effective_date <= today,
    ).length;
  }, [assessments, today, weekStart]);

  const upcomingPlanned = useMemo(() => {
    return assessments
      .filter((r) => {
        if (r.assessment.status !== 'planned' || !r.assessment.planned_date) return false;
        const d = daysUntil(r.assessment.planned_date, now);
        return d !== null && d >= 0 && d <= 14;
      })
      .sort((a, b) =>
        (a.assessment.planned_date ?? '').localeCompare(b.assessment.planned_date ?? ''),
      );
  }, [assessments, now]);

  if (isLoading) {
    return <div className="notion-page text-[var(--text-secondary)]">Loading…</div>;
  }

  if (subjects.length === 0) {
    return (
      <div className="notion-page">
        <div className="mb-8">
          <div className="text-[13px] text-[var(--text-secondary)]">
            {format(now, 'EEEE, d MMMM yyyy')}
          </div>
          <h1 className="text-[34px] font-bold tracking-tight mt-1">
            {greetingForHour(now.getHours())}
          </h1>
        </div>
        <EmptyState
          title="No subjects set up yet"
          description="Add your subjects in Settings to define each subject's exam papers, SAC groups, and mark structures."
          action={
            <div className="flex items-center gap-2">
              <Link to="/onboarding">
                <Button variant="primary">
                  <Plus size={14} />
                  Set up your subjects
                </Button>
              </Link>
              <Link to="/settings" search={{ tab: 'subjects', add: '1' }}>
                <Button>Settings → Subjects</Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="notion-page full-width max-w-[1160px] mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[13px] text-[var(--text-secondary)]">
            {format(now, 'EEEE, d MMMM yyyy')}
          </div>
          <h1 className="text-[34px] font-bold tracking-tight mt-0.5">
            {greetingForHour(now.getHours())}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => openNewAssessment({ status: 'planned' })}>
            <Calendar size={14} />
            Plan paper
          </Button>
          <Button variant="primary" onClick={() => openNewAssessment({ status: 'completed' })}>
            <Plus size={14} />
            Log assessment
          </Button>
        </div>
      </div>

      {/* Quick stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)] flex items-center justify-between">
          <div>
            <div className="text-[12.5px] text-[var(--text-secondary)]">Done this week</div>
            <div className="text-[26px] font-bold mt-0.5">{papersThisWeek}</div>
          </div>
          <CheckCircle2 size={20} className="text-[var(--success)]" />
        </div>

        <Link
          to="/review"
          className="p-4 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)] hover:bg-[var(--hover)]/40 transition-colors flex items-center justify-between"
        >
          <div>
            <div className="text-[12.5px] text-[var(--text-secondary)]">Errors due today</div>
            <div className="text-[26px] font-bold mt-0.5">{dueErrors.length}</div>
          </div>
          <Repeat size={20} className="text-[var(--accent)]" />
        </Link>

        <Link
          to="/calendar"
          className="p-4 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)] hover:bg-[var(--hover)]/40 transition-colors flex items-center justify-between"
        >
          <div>
            <div className="text-[12.5px] text-[var(--text-secondary)]">Upcoming (14 days)</div>
            <div className="text-[26px] font-bold mt-0.5">{upcomingPlanned.length}</div>
          </div>
          <Calendar size={20} className="text-[var(--text-secondary)]" />
        </Link>
      </div>

      {/* Subject cards */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[16px] font-semibold">Subjects</h2>
          <Link
            to="/settings"
            search={{ tab: 'subjects' }}
            className="text-[12.5px] text-[var(--text-secondary)] hover:text-[var(--text)]"
          >
            Manage subjects →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {subjects.map(({ subject }) => {
            const subRows = assessments.filter((r) => r.assessment.subject_id === subject.id);
            const scored = subRows
              .filter((r) => r.assessment.status !== 'planned' && r.total_pct !== null)
              .slice()
              .sort((a, b) => (a.effective_date ?? '').localeCompare(b.effective_date ?? ''));
            const last10 = scored.slice(-10).map((r) => Number((r.total_pct ?? 0).toFixed(1)));
            const latestPct = scored.at(-1)?.total_pct ?? null;

            const detail = isAdvanced ? detailMap.get(subject.id) : undefined;
            const ss = detail
              ? calculateStudyScore({
                  subject,
                  components: detail.components,
                  calibrationPoints: detail.calibration_points,
                  assessments: subRows,
                })
              : null;

            // Find soonest exam date across components or subject (Advanced mode)
            const examDates = isAdvanced
              ? [
                  ...(detail?.components
                    .filter((c) => c.exam_date)
                    .map((c) => ({ label: c.name, date: c.exam_date! })) ?? []),
                  ...(subject.exam_date ? [{ label: 'Exam', date: subject.exam_date }] : []),
                ]
                  .filter((d) => {
                    const parsed = parseIsoDate(d.date);
                    return parsed !== null && (daysUntil(d.date, now) ?? -1) >= 0;
                  })
                  .sort((a, b) => a.date.localeCompare(b.date))
              : [];

            const nextExam = examDates[0];
            const countdown = nextExam ? formatCountdown(daysUntil(nextExam.date, now)) : null;

            return (
              <Link
                key={subject.id}
                to="/subjects/$id"
                params={{ id: subject.id }}
                className="p-4 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)] hover:bg-[var(--hover)]/35 transition-colors flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-[6px] border border-[var(--divider)] bg-[var(--bg-sidebar)] flex items-center justify-center shrink-0">
                      <SubjectIcon
                        name={subject.icon}
                        size={16}
                        className="text-[var(--text)]"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-[15px] truncate">{subject.name}</div>
                      {isAdvanced && countdown && nextExam && (
                        <div className="text-[12px] text-[var(--text-secondary)]">
                          {nextExam.label} {countdown}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[16px] font-bold">{formatPct(latestPct)}</div>
                    <div className="text-[11px] text-[var(--text-tertiary)]">latest</div>
                  </div>
                </div>

                <Sparkline values={last10} color={subject.color} />

                <div className="flex items-center justify-between pt-2 border-t border-[var(--divider)] text-[12.5px]">
                  {isAdvanced && ss?.hasCalibration && ss.expected !== null ? (
                    <span>
                      Est. SS{' '}
                      <strong className="text-[var(--text)]">{ss.expected.toFixed(1)}</strong>{' '}
                      <span className="text-[var(--text-secondary)]">
                        ({ss.low?.toFixed(1)}–{ss.high?.toFixed(1)})
                      </span>
                    </span>
                  ) : (
                    <span className="text-[var(--text-tertiary)]">
                      {scored.length} {scored.length === 1 ? 'result' : 'results'}
                    </span>
                  )}
                  <span className="text-[var(--text-tertiary)]">View →</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Upcoming planned & due errors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="p-4 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Upcoming planned (next 14 days)</h2>
            <Button size="sm" variant="ghost" onClick={() => openNewAssessment({ status: 'planned' })}>
              <Plus size={13} />
              Plan
            </Button>
          </div>

          {upcomingPlanned.length === 0 ? (
            <p className="text-[13px] text-[var(--text-secondary)] py-4">
              Nothing planned for the next two weeks.
            </p>
          ) : (
            <div className="divide-y divide-[var(--divider)]">
              {upcomingPlanned.map((r) => (
                <Link
                  key={r.assessment.id}
                  to="/assessments/$id"
                  params={{ id: r.assessment.id }}
                  className="flex items-center justify-between py-2 hover:bg-[var(--hover)]/50 px-1.5 rounded-[4px]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <SubjectIcon
                      name={r.subject_icon}
                      size={14}
                      className="shrink-0 text-[var(--text-secondary)]"
                    />
                    <span className="text-[13.5px] font-medium truncate">
                      {r.assessment.title || 'Planned assessment'}
                    </span>
                    <Tag color={r.subject_color}>
                      {r.subject_short_name || r.subject_name}
                    </Tag>
                  </div>
                  <span className="text-[12.5px] text-[var(--text-secondary)] shrink-0 ml-2">
                    {formatShortDate(r.assessment.planned_date)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="p-4 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Errors due for review</h2>
            <Link to="/review">
              <Button size="sm" variant="ghost">
                Start review →
              </Button>
            </Link>
          </div>

          {dueErrors.length === 0 ? (
            <p className="text-[13px] text-[var(--text-secondary)] py-4">
              All error cards are up to date.
            </p>
          ) : (
            <div className="divide-y divide-[var(--divider)]">
              {dueErrors.slice(0, 6).map((ev) => (
                <Link
                  key={ev.error.id}
                  to="/review"
                  className="flex items-center justify-between py-2 hover:bg-[var(--hover)]/50 px-1.5 rounded-[4px]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Tag color={ev.subject_color}>{ev.subject_name}</Tag>
                    <span className="text-[13.5px] font-medium shrink-0">
                      {ev.error.question_ref || 'Error'}
                    </span>
                    <span className="text-[12.5px] text-[var(--text-secondary)] truncate">
                      {ev.assessment_title}
                    </span>
                  </div>
                  {ev.error.marks_lost !== null && (
                    <span className="text-[12px] text-[var(--danger)] shrink-0 ml-2">
                      −{ev.error.marks_lost}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
