import { describe, expect, it } from 'vitest';
import {
  calculateScoreNeeded,
  calculateStudyScore,
  interpolate,
  invertStudyScore,
  PLACEHOLDER_CALIBRATION,
} from './studyScore';
import type { AssessmentRow, CalibrationPoint, Component } from './ipc';

function makeComp(overrides: Partial<Component>): Component {
  return {
    id: 'c1',
    subject_id: 's1',
    kind: 'exam',
    name: 'Exam 1',
    max_marks: 40,
    weight_pct: 50,
    duration_min: null,
    reading_min: null,
    exam_date: null,
    override_pct: null,
    sort_order: 0,
    created_at: 1,
    updated_at: 1,
    deleted_at: null,
    ...overrides,
  };
}

function makeCal(pts: { percent: number; study_score: number }[]): CalibrationPoint[] {
  return pts.map((p, i) => ({
    id: `cal-${i}`,
    subject_id: 's1',
    percent: p.percent,
    study_score: p.study_score,
    created_at: 1,
    updated_at: 1,
    deleted_at: null,
  }));
}

function makeRow(opts: {
  id: string;
  type: 'practice_exam' | 'practice_sac' | 'real_sac';
  date: string;
  parts: { componentId: string; marks: number; max: number }[];
}): AssessmentRow {
  return {
    assessment: {
      id: opts.id,
      subject_id: 's1',
      assessment_type: opts.type,
      title: opts.id,
      company_id: null,
      paper_year: 2024,
      status: 'completed',
      planned_date: null,
      date_sat: opts.date,
      conditions: 'timed',
      notes_json: null,
      notes_text: null,
      created_at: 1,
      updated_at: 1,
      deleted_at: null,
    },
    subject_name: 'Subject',
    subject_short_name: null,
    subject_icon: null,
    subject_color: 'blue',
    company_name: null,
    company_color: null,
    parts: opts.parts.map((p, idx) => ({
      id: `${opts.id}-p${idx}`,
      assessment_id: opts.id,
      component_id: p.componentId,
      label: 'Part',
      marks: p.marks,
      max_marks: p.max,
      date_sat: null,
      time_taken_min: null,
      sort_order: idx,
      created_at: idx + 1,
      updated_at: idx + 1,
      deleted_at: null,
    })),
    total_marks: null,
    total_max_marks: 100,
    total_pct: null,
    effective_date: opts.date,
    errors_open: 0,
    errors_total: 0,
    marks_lost_logged: 0,
  };
}

describe('studyScore', () => {
  it('interpolates piecewise-linearly with implicit (0,0) and (100,50) anchors', () => {
    expect(interpolate(PLACEHOLDER_CALIBRATION, 0)).toBe(0);
    expect(interpolate(PLACEHOLDER_CALIBRATION, 55)).toBe(30);
    expect(interpolate(PLACEHOLDER_CALIBRATION, 66)).toBeCloseTo(35, 4);
    expect(interpolate(PLACEHOLDER_CALIBRATION, 97)).toBe(50);
    expect(interpolate(PLACEHOLDER_CALIBRATION, 100)).toBe(50);
  });

  it('inverts study score back to percent', () => {
    expect(invertStudyScore(PLACEHOLDER_CALIBRATION, 30)).toBeCloseTo(55, 4);
    expect(invertStudyScore(PLACEHOLDER_CALIBRATION, 35)).toBeCloseTo(66, 4);
    expect(invertStudyScore(PLACEHOLDER_CALIBRATION, 45)).toBeCloseTo(87, 4);
  });

  it('returns hasCalibration=false when calibration table is empty', () => {
    const res = calculateStudyScore({
      subject: { ss_recency_mode: 'last_n', ss_recency_value: 5 },
      components: [makeComp({ id: 'e1', weight_pct: 100, override_pct: 80 })],
      calibrationPoints: [],
      assessments: [],
    });
    expect(res.hasCalibration).toBe(false);
    expect(res.expected).toBeNull();
    expect(res.weightedPct).toBeCloseTo(80, 4);
  });

  it('prefers real_sac over practice_sac and falls back to practice_sac when none', () => {
    const comps = [
      makeComp({ id: 'sac', kind: 'sac', name: 'U3 SAC', weight_pct: 40, max_marks: null }),
      makeComp({ id: 'exam', kind: 'exam', name: 'Exam', weight_pct: 60, max_marks: 100 }),
    ];
    const cal = makeCal(PLACEHOLDER_CALIBRATION);

    const practiceOnly = calculateStudyScore({
      subject: { ss_recency_mode: 'last_n', ss_recency_value: 5 },
      components: comps,
      calibrationPoints: cal,
      assessments: [
        makeRow({
          id: 'psac',
          type: 'practice_sac',
          date: '2026-05-01',
          parts: [{ componentId: 'sac', marks: 40, max: 50 }], // 80%
        }),
        makeRow({
          id: 'ex1',
          type: 'practice_exam',
          date: '2026-05-02',
          parts: [{ componentId: 'exam', marks: 80, max: 100 }], // 80%
        }),
      ],
    });
    expect(practiceOnly.weightedPct).toBeCloseTo(80, 4);

    const withRealSac = calculateStudyScore({
      subject: { ss_recency_mode: 'last_n', ss_recency_value: 5 },
      components: comps,
      calibrationPoints: cal,
      assessments: [
        makeRow({
          id: 'psac',
          type: 'practice_sac',
          date: '2026-05-01',
          parts: [{ componentId: 'sac', marks: 20, max: 50 }], // 40% (should be ignored)
        }),
        makeRow({
          id: 'rsac',
          type: 'real_sac',
          date: '2026-05-05',
          parts: [{ componentId: 'sac', marks: 45, max: 50 }], // 90%
        }),
        makeRow({
          id: 'ex1',
          type: 'practice_exam',
          date: '2026-05-06',
          parts: [{ componentId: 'exam', marks: 80, max: 100 }], // 80%
        }),
      ],
    });
    expect(withRealSac.weightedPct).toBeCloseTo(0.4 * 90 + 0.6 * 80, 4);
  });

  it('handles missing components by redistributing weights and marking incomplete', () => {
    const comps = [
      makeComp({ id: 'e1', weight_pct: 50 }),
      makeComp({ id: 'e2', weight_pct: 50 }),
    ];
    const res = calculateStudyScore({
      subject: { ss_recency_mode: 'all', ss_recency_value: 5 },
      components: comps,
      calibrationPoints: makeCal(PLACEHOLDER_CALIBRATION),
      assessments: [
        makeRow({
          id: 'a1',
          type: 'practice_exam',
          date: '2026-05-01',
          parts: [{ componentId: 'e1', marks: 77, max: 100 }],
        }),
      ],
    });
    expect(res.incomplete).toBe(true);
    expect(res.weightedPct).toBeCloseTo(77, 4);
    expect(res.expected).toBe(40);
  });

  it('supports last_n, days, all, and decay recency modes', () => {
    const comps = [makeComp({ id: 'e1', weight_pct: 100 })];
    const cal = makeCal(PLACEHOLDER_CALIBRATION);
    const ref = new Date('2026-06-10T12:00:00Z');
    const rows = [
      makeRow({
        id: 'old',
        type: 'practice_exam',
        date: '2026-01-01',
        parts: [{ componentId: 'e1', marks: 50, max: 100 }],
      }),
      makeRow({
        id: 'recent1',
        type: 'practice_exam',
        date: '2026-06-05',
        parts: [{ componentId: 'e1', marks: 90, max: 100 }],
      }),
    ];

    const last1 = calculateStudyScore({
      subject: { ss_recency_mode: 'last_n', ss_recency_value: 1 },
      components: comps,
      calibrationPoints: cal,
      assessments: rows,
      referenceDate: ref,
    });
    expect(last1.weightedPct).toBeCloseTo(90, 4);

    const days10 = calculateStudyScore({
      subject: { ss_recency_mode: 'days', ss_recency_value: 10 },
      components: comps,
      calibrationPoints: cal,
      assessments: rows,
      referenceDate: ref,
    });
    expect(days10.weightedPct).toBeCloseTo(90, 4);

    const all = calculateStudyScore({
      subject: { ss_recency_mode: 'all', ss_recency_value: 5 },
      components: comps,
      calibrationPoints: cal,
      assessments: rows,
      referenceDate: ref,
    });
    expect(all.weightedPct).toBeCloseTo(70, 4);

    const decay = calculateStudyScore({
      subject: { ss_recency_mode: 'decay', ss_recency_value: 14 },
      components: comps,
      calibrationPoints: cal,
      assessments: rows,
      referenceDate: ref,
    });
    expect(decay.weightedPct!).toBeGreaterThan(85);
  });

  it('computes score needed and marks unreachable targets above 100%', () => {
    const cal = makeCal(PLACEHOLDER_CALIBRATION);
    const perComponent = [
      {
        componentId: 'sac',
        name: 'SACs',
        kind: 'sac',
        weightPct: 50,
        sampleCount: 1,
        estimatePct: 50,
        sigmaPct: 4,
        source: 'samples' as const,
      },
      {
        componentId: 'ex',
        name: 'Exam',
        kind: 'exam',
        weightPct: 50,
        sampleCount: 0,
        estimatePct: null,
        sigmaPct: 8,
        source: 'missing' as const,
      },
    ];

    const reachable = calculateScoreNeeded({
      calibrationPoints: cal,
      perComponent,
      targetStudyScore: 35, // targetPct = 66 => needed = 2*66 - 50 = 82
    });
    expect(reachable?.reachable).toBe(true);
    expect(reachable?.neededExamPct).toBeCloseTo(82, 3);

    const impossible = calculateScoreNeeded({
      calibrationPoints: cal,
      perComponent,
      targetStudyScore: 45, // targetPct = 87 => needed = 2*87 - 50 = 124
    });
    expect(impossible?.reachable).toBe(false);
    expect(impossible?.neededExamPct).toBeGreaterThan(100);
  });
});
