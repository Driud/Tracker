import { describe, expect, it } from 'vitest';
import { buildMarksLostSeries, buildTrendSeries, groupAvgByCompany, groupAvgByYear } from './analytics';
import type { AssessmentRow } from './ipc';

function row(opts: {
  id: string;
  date: string;
  marks: number;
  max: number;
  company?: string;
  year?: number;
}): AssessmentRow {
  return {
    assessment: {
      id: opts.id,
      subject_id: 's1',
      assessment_type: 'practice_exam',
      title: opts.id,
      company_id: opts.company ?? null,
      paper_year: opts.year ?? null,
      status: 'completed',
      planned_date: null,
      date_sat: opts.date,
      conditions: null,
      notes_json: null,
      notes_text: null,
      created_at: 1,
      updated_at: 1,
      deleted_at: null,
    },
    subject_name: 'Sub',
    subject_short_name: null,
    subject_icon: null,
    subject_color: 'blue',
    company_name: opts.company ?? null,
    company_color: 'purple',
    parts: [
      {
        id: `${opts.id}-p`,
        assessment_id: opts.id,
        component_id: null,
        label: 'Exam',
        marks: opts.marks,
        max_marks: opts.max,
        date_sat: null,
        time_taken_min: null,
        sort_order: 0,
        created_at: 1,
        updated_at: 1,
        deleted_at: null,
      },
    ],
    total_marks: opts.marks,
    total_max_marks: opts.max,
    total_pct: (opts.marks / opts.max) * 100,
    effective_date: opts.date,
    errors_open: 1,
    errors_total: 2,
    marks_lost_logged: 3,
  };
}

describe('analytics', () => {
  it('builds chronological trend series with rolling averages', () => {
    const rows = [
      row({ id: 'b', date: '2026-08-10', marks: 80, max: 100 }),
      row({ id: 'a', date: '2026-08-01', marks: 60, max: 100 }),
      row({ id: 'c', date: '2026-08-20', marks: 100, max: 100 }),
    ];
    const { points } = buildTrendSeries(rows, 2);
    expect(points.map((p) => p.title)).toEqual(['a', 'b', 'c']);
    expect(points[0].rollingAvg).toBe(60);
    expect(points[1].rollingAvg).toBe(70);
    expect(points[2].rollingAvg).toBe(90);
  });

  it('aggregates by company and paper year', () => {
    const rows = [
      row({ id: '1', date: '2026-08-01', marks: 70, max: 100, company: 'NEAP', year: 2023 }),
      row({ id: '2', date: '2026-08-02', marks: 90, max: 100, company: 'NEAP', year: 2024 }),
      row({ id: '3', date: '2026-08-03', marks: 85, max: 100, company: 'VCAA', year: 2024 }),
    ];
    const byComp = groupAvgByCompany(rows);
    expect(byComp[0]).toMatchObject({ name: 'VCAA', avgPct: 85, count: 1 });
    expect(byComp[1]).toMatchObject({ name: 'NEAP', avgPct: 80, count: 2 });

    const byYear = groupAvgByYear(rows);
    expect(byYear.map((y) => y.name)).toEqual(['2023', '2024']);
    expect(byYear[1].avgPct).toBe(87.5);
  });

  it('builds marks lost series', () => {
    const rows = [row({ id: '1', date: '2026-08-01', marks: 95, max: 120 })];
    const ml = buildMarksLostSeries(rows);
    expect(ml[0].marksLost).toBe(25);
    expect(ml[0].loggedMarksLost).toBe(3);
  });
});
