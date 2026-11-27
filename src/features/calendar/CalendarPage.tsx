import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQueries } from '@tanstack/react-query';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Flag, List, Calendar as CalendarIcon, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Tag } from '@/components/ui/Tag';
import { formatShortDate, todayIso } from '@/lib/dates';
import { formatPct } from '@/lib/format';
import { ipc } from '@/lib/ipc';
import { qk, useAssessments, useSubjects } from '@/lib/queries';
import { useUiStore } from '@/stores/uiStore';

interface CalendarEvent {
  id: string;
  date: string;
  kind: 'planned' | 'completed' | 'exam_date';
  title: string;
  to: string;
  color: string;
  pct?: number | null;
}

export function CalendarPage() {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [mode, setMode] = useState<'month' | 'list'>('month');
  const openNewAssessment = useUiStore((s) => s.openNewAssessment);

  const { data: assessments = [] } = useAssessments({});
  const { data: subjects = [] } = useSubjects(false);
  const subjectDetails = useQueries({
    queries: subjects.map(({ subject }) => ({
      queryKey: qk.subject(subject.id),
      queryFn: () => ipc.subjectGet(subject.id),
    })),
  });

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    const push = (d: string, ev: CalendarEvent) => {
      const list = map.get(d) ?? [];
      list.push(ev);
      map.set(d, list);
    };

    for (const r of assessments) {
      const d =
        r.assessment.status === 'planned' ? r.assessment.planned_date : r.effective_date;
      if (!d) continue;
      push(d, {
        id: r.assessment.id,
        date: d,
        kind: r.assessment.status === 'planned' ? 'planned' : 'completed',
        title: `${r.subject_short_name || r.subject_name}: ${r.assessment.title || 'Untitled'}`,
        to: `/assessments/${r.assessment.id}`,
        color: r.subject_color,
        pct: r.total_pct,
      });
    }

    subjects.forEach((s, idx) => {
      const detail = subjectDetails[idx]?.data;
      if (s.subject.exam_date) {
        push(s.subject.exam_date, {
          id: `exam-${s.subject.id}`,
          date: s.subject.exam_date,
          kind: 'exam_date',
          title: `${s.subject.name} Exam`,
          to: `/subjects/${s.subject.id}`,
          color: 'red',
        });
      }
      for (const comp of detail?.components ?? []) {
        if (comp.exam_date) {
          push(comp.exam_date, {
            id: `comp-${comp.id}`,
            date: comp.exam_date,
            kind: 'exam_date',
            title: `${s.subject.short_name || s.subject.name} ${comp.name}`,
            to: `/subjects/${s.subject.id}`,
            color: 'red',
          });
        }
      }
    });

    return map;
  }, [assessments, subjects, subjectDetails]);

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [month]);

  const upcomingList = useMemo(() => {
    const today = todayIso();
    const list: CalendarEvent[] = [];
    for (const evs of eventsByDate.values()) {
      for (const ev of evs) {
        if (ev.date >= today && (ev.kind === 'planned' || ev.kind === 'exam_date')) {
          list.push(ev);
        }
      }
    }
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [eventsByDate]);

  const today = todayIso();

  return (
    <div className="notion-page full-width max-w-[1160px] mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[32px] font-bold tracking-tight">Calendar</h1>
          <p className="text-[14px] text-[var(--text-secondary)]">
            Click any day to plan a practice assessment. Real exam dates are marked in red.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={mode === 'month' ? 'primary' : 'secondary'}
            onClick={() => setMode('month')}
          >
            <CalendarIcon size={13} />
            Month
          </Button>
          <Button
            size="sm"
            variant={mode === 'list' ? 'primary' : 'secondary'}
            onClick={() => setMode('list')}
          >
            <List size={13} />
            Upcoming
          </Button>
        </div>
      </div>

      {mode === 'month' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[18px] font-semibold">{format(month, 'MMMM yyyy')}</h2>
            <div className="flex items-center gap-1">
              <Button size="sm" onClick={() => setMonth(subMonths(month, 1))}>
                <ChevronLeft size={14} />
              </Button>
              <Button size="sm" onClick={() => setMonth(startOfMonth(new Date()))}>
                Today
              </Button>
              <Button size="sm" onClick={() => setMonth(addMonths(month, 1))}>
                <ChevronRight size={14} />
              </Button>
            </div>
          </div>

          <div className="border border-[var(--divider)] rounded-[6px] overflow-hidden">
            <div className="grid grid-cols-7 bg-[var(--bg-sidebar)] border-b border-[var(--divider)]">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <div
                  key={d}
                  className="px-2 py-1.5 text-[11.5px] font-semibold text-[var(--text-secondary)] text-center"
                >
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {days.map((day) => {
                const iso = format(day, 'yyyy-MM-dd');
                const inMonth = isSameMonth(day, month);
                const isToday = iso === today;
                const evs = eventsByDate.get(iso) ?? [];

                return (
                  <div
                    key={iso}
                    onClick={() =>
                      openNewAssessment({ status: 'planned', date: iso })
                    }
                    className={`min-h-[104px] p-1.5 border-b border-r border-[var(--divider)] cursor-pointer hover:bg-[var(--hover)]/45 transition-colors ${
                      inMonth ? 'bg-[var(--bg)]' : 'bg-[var(--bg-sidebar)]/40 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`text-[12px] w-6 h-6 inline-flex items-center justify-center rounded-full ${
                          isToday
                            ? 'bg-[var(--accent)] text-white font-semibold'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {format(day, 'd')}
                      </span>
                    </div>

                    <div className="space-y-1">
                      {evs.map((ev) => (
                        <Link
                          key={ev.id}
                          to={ev.to as never}
                          onClick={(e) => e.stopPropagation()}
                          className={`block px-1.5 py-0.5 rounded-[4px] text-[11.5px] truncate ${
                            ev.kind === 'exam_date'
                              ? 'bg-[var(--tag-red-bg)] text-[var(--tag-red-fg)] font-semibold'
                              : ev.kind === 'planned'
                                ? 'border border-dashed border-[var(--border-strong)] text-[var(--text-secondary)] bg-[var(--bg)]'
                                : 'bg-[var(--tag-blue-bg)] text-[var(--tag-blue-fg)] font-medium'
                          }`}
                        >
                          {ev.kind === 'exam_date' && (
                            <Flag size={10} className="inline mr-1" />
                          )}
                          {ev.title}
                          {ev.pct !== null && ev.pct !== undefined
                            ? ` (${formatPct(ev.pct, 0)})`
                            : ''}
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="border border-[var(--divider)] rounded-[6px] divide-y divide-[var(--divider)]">
          {upcomingList.length === 0 ? (
            <div className="p-8 text-center text-[13.5px] text-[var(--text-secondary)] space-y-3">
              <p>No upcoming planned papers or exam dates.</p>
              <Button size="sm" onClick={() => openNewAssessment({ status: 'planned' })}>
                <Plus size={13} />
                Plan an assessment
              </Button>
            </div>
          ) : (
            upcomingList.map((ev) => (
              <Link
                key={ev.id}
                to={ev.to as never}
                className="flex items-center justify-between px-4 py-2.5 hover:bg-[var(--hover)]/60"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Tag color={ev.kind === 'exam_date' ? 'red' : 'gray'}>
                    {ev.kind === 'exam_date' ? 'Final exam' : 'Planned'}
                  </Tag>
                  <span className="text-[14px] font-medium truncate">{ev.title}</span>
                </div>
                <span className="text-[13px] text-[var(--text-secondary)] shrink-0">
                  {formatShortDate(ev.date)}
                </span>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}
