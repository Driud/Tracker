import { differenceInCalendarDays, parseISO, isValid } from 'date-fns';
import type { AssessmentRow, CalibrationPoint, Component, Subject } from './ipc';

export interface CalPoint {
  percent: number;
  study_score: number;
}

export interface ComponentEstimate {
  componentId: string;
  name: string;
  kind: string;
  weightPct: number;
  sampleCount: number;
  estimatePct: number | null;
  sigmaPct: number;
  source: 'samples' | 'override' | 'what_if' | 'missing';
}

export interface StudyScoreResult {
  hasCalibration: boolean;
  expected: number | null;
  low: number | null;
  high: number | null;
  weightedPct: number | null;
  sigmaPct: number;
  perComponent: ComponentEstimate[];
  incomplete: boolean;
}

export interface ScoreNeededResult {
  targetPct: number;
  neededExamPct: number | null;
  reachable: boolean;
}

export const PLACEHOLDER_CALIBRATION: CalPoint[] = [
  { percent: 55, study_score: 30 },
  { percent: 77, study_score: 40 },
  { percent: 87, study_score: 45 },
  { percent: 97, study_score: 50 },
];

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function withAnchors(points: readonly CalPoint[]): CalPoint[] {
  const sorted = [...points]
    .filter((p) => Number.isFinite(p.percent) && Number.isFinite(p.study_score))
    .sort((a, b) => a.percent - b.percent);

  const out: CalPoint[] = [];
  if (sorted.length === 0 || sorted[0].percent > 0) {
    out.push({ percent: 0, study_score: 0 });
  }
  for (const p of sorted) {
    const prev = out[out.length - 1];
    if (prev && Math.abs(prev.percent - p.percent) < 1e-9) {
      out[out.length - 1] = p;
    } else {
      out.push(p);
    }
  }
  const last = out[out.length - 1];
  if (!last || last.percent < 100) {
    out.push({ percent: 100, study_score: 50 });
  }
  return out;
}

export function interpolate(points: readonly CalPoint[], percent: number): number {
  const pts = withAnchors(points);
  const x = clamp(percent, 0, 100);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (x <= b.percent) {
      const t = b.percent === a.percent ? 1 : (x - a.percent) / (b.percent - a.percent);
      return clamp(a.study_score + t * (b.study_score - a.study_score), 0, 50);
    }
  }
  return 50;
}

export function invertStudyScore(points: readonly CalPoint[], targetSS: number): number {
  const pts = withAnchors(points);
  const y = clamp(targetSS, 0, 50);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (y <= b.study_score) {
      const t =
        b.study_score === a.study_score
          ? 1
          : (y - a.study_score) / (b.study_score - a.study_score);
      return clamp(a.percent + t * (b.percent - a.percent), 0, 100);
    }
  }
  return 100;
}

interface Sample {
  pct: number;
  dateStr: string;
  createdAt: number;
}

function parseDateSafe(s: string | null | undefined): Date | null {
  if (!s) return null;
  const d = parseISO(s);
  return isValid(d) ? d : null;
}

function computeComponentStats(
  samples: Sample[],
  mode: string,
  value: number,
  referenceDate: Date,
): { mean: number | null; sigma: number; usedCount: number } {
  if (samples.length === 0) {
    return { mean: null, sigma: 8, usedCount: 0 };
  }

  const sorted = [...samples].sort((a, b) => {
    const cmp = b.dateStr.localeCompare(a.dateStr);
    return cmp !== 0 ? cmp : b.createdAt - a.createdAt;
  });

  if (mode === 'decay') {
    const halfLife = Math.max(1, value || 30);
    let wSum = 0;
    let wxSum = 0;
    for (const s of sorted) {
      const d = parseDateSafe(s.dateStr);
      const age = d ? Math.max(0, differenceInCalendarDays(referenceDate, d)) : 0;
      const w = Math.pow(0.5, age / halfLife);
      wSum += w;
      wxSum += w * s.pct;
    }
    const mean = wSum > 0 ? wxSum / wSum : sorted[0].pct;
    const variance =
      sorted.length >= 2 && wSum > 0
        ? sorted.reduce((acc, s) => {
            const d = parseDateSafe(s.dateStr);
            const age = d ? Math.max(0, differenceInCalendarDays(referenceDate, d)) : 0;
            const w = Math.pow(0.5, age / halfLife);
            return acc + w * Math.pow(s.pct - mean, 2);
          }, 0) / wSum
        : 0;
    const sigma = sorted.length >= 2 ? Math.max(4, Math.sqrt(variance)) : 8;
    return { mean, sigma, usedCount: sorted.length };
  }

  let filtered = sorted;
  if (mode === 'last_n') {
    const n = Math.max(1, value || 5);
    filtered = sorted.slice(0, n);
  } else if (mode === 'days') {
    const days = Math.max(1, value || 30);
    filtered = sorted.filter((s) => {
      const d = parseDateSafe(s.dateStr);
      if (!d) return true;
      return differenceInCalendarDays(referenceDate, d) <= days;
    });
  }

  if (filtered.length === 0) {
    return { mean: null, sigma: 8, usedCount: 0 };
  }

  const mean = filtered.reduce((sum, s) => sum + s.pct, 0) / filtered.length;
  let sigma = 8;
  if (filtered.length >= 2) {
    const variance =
      filtered.reduce((sum, s) => sum + Math.pow(s.pct - mean, 2), 0) / (filtered.length - 1);
    sigma = Math.max(4, Math.sqrt(variance));
  }
  return { mean, sigma, usedCount: filtered.length };
}

export function calculateStudyScore(params: {
  subject: Pick<Subject, 'ss_recency_mode' | 'ss_recency_value'>;
  components: readonly Component[];
  calibrationPoints: readonly CalibrationPoint[];
  assessments: readonly AssessmentRow[];
  whatIfOverrides?: Record<string, number | undefined>;
  referenceDate?: Date;
}): StudyScoreResult {
  const {
    subject,
    components,
    calibrationPoints,
    assessments,
    whatIfOverrides = {},
    referenceDate = new Date(),
  } = params;

  const hasCalibration = calibrationPoints.length > 0;
  const perComponent: ComponentEstimate[] = [];

  for (const comp of components) {
    if (comp.deleted_at !== null) continue;

    // Gather samples matching component kind
    const rawSamples: { pct: number; dateStr: string; createdAt: number; type: string }[] = [];
    for (const row of assessments) {
      if (row.assessment.deleted_at !== null) continue;
      if (row.assessment.status === 'planned') continue;
      for (const part of row.parts) {
        if (part.deleted_at !== null) continue;
        if (part.component_id !== comp.id) continue;
        if (part.marks === null || part.max_marks <= 0) continue;
        const t = row.assessment.assessment_type;
        if (comp.kind === 'exam' && t !== 'practice_exam') continue;
        if (comp.kind === 'sac' && t !== 'real_sac' && t !== 'practice_sac') continue;
        rawSamples.push({
          pct: clamp((part.marks / part.max_marks) * 100, 0, 100),
          dateStr:
            part.date_sat ??
            row.assessment.date_sat ??
            row.assessment.planned_date ??
            '1970-01-01',
          createdAt: part.created_at,
          type: t,
        });
      }
    }

    // For SAC components: prefer real_sac if any exist; otherwise fall back to practice_sac
    const selectedSamples: Sample[] =
      comp.kind === 'sac' && rawSamples.some((s) => s.type === 'real_sac')
        ? rawSamples.filter((s) => s.type === 'real_sac')
        : rawSamples;

    const stats = computeComponentStats(
      selectedSamples,
      subject.ss_recency_mode,
      subject.ss_recency_value,
      referenceDate,
    );

    const whatIf = whatIfOverrides[comp.id];
    let estimatePct: number | null = null;
    let source: ComponentEstimate['source'] = 'missing';
    let sigmaPct = stats.sigma;

    if (whatIf !== undefined && Number.isFinite(whatIf)) {
      estimatePct = clamp(whatIf, 0, 100);
      source = 'what_if';
      sigmaPct = stats.usedCount >= 2 ? stats.sigma : 4;
    } else if (stats.mean !== null) {
      estimatePct = stats.mean;
      source = 'samples';
    } else if (comp.override_pct !== null && Number.isFinite(comp.override_pct)) {
      estimatePct = clamp(comp.override_pct, 0, 100);
      source = 'override';
      sigmaPct = 8;
    }

    perComponent.push({
      componentId: comp.id,
      name: comp.name,
      kind: comp.kind,
      weightPct: comp.weight_pct,
      sampleCount: stats.usedCount,
      estimatePct,
      sigmaPct,
      source,
    });
  }

  const active = perComponent.filter((c) => c.estimatePct !== null && c.weightPct > 0);
  const incomplete = perComponent.some((c) => c.weightPct > 0 && c.estimatePct === null);
  const totalW = active.reduce((sum, c) => sum + c.weightPct, 0);

  if (totalW <= 0) {
    return {
      hasCalibration,
      expected: null,
      low: null,
      high: null,
      weightedPct: null,
      sigmaPct: 0,
      perComponent,
      incomplete: true,
    };
  }

  const weightedPct = active.reduce((sum, c) => sum + c.weightPct * (c.estimatePct ?? 0), 0) / totalW;
  const sigmaPct = Math.sqrt(
    active.reduce((sum, c) => sum + Math.pow(c.weightPct / totalW, 2) * Math.pow(c.sigmaPct, 2), 0),
  );

  if (!hasCalibration) {
    return {
      hasCalibration: false,
      expected: null,
      low: null,
      high: null,
      weightedPct,
      sigmaPct,
      perComponent,
      incomplete,
    };
  }

  const calPts = calibrationPoints.map((p) => ({
    percent: p.percent,
    study_score: p.study_score,
  }));

  const expected = Math.round(interpolate(calPts, weightedPct) * 10) / 10;
  const low = Math.round(interpolate(calPts, weightedPct - sigmaPct) * 10) / 10;
  const high = Math.round(interpolate(calPts, weightedPct + sigmaPct) * 10) / 10;

  return {
    hasCalibration: true,
    expected,
    low,
    high,
    weightedPct,
    sigmaPct,
    perComponent,
    incomplete,
  };
}

export function calculateScoreNeeded(params: {
  calibrationPoints: readonly CalibrationPoint[];
  perComponent: readonly ComponentEstimate[];
  targetStudyScore: number;
}): ScoreNeededResult | null {
  const { calibrationPoints, perComponent, targetStudyScore } = params;
  if (calibrationPoints.length === 0) return null;

  const calPts = calibrationPoints.map((p) => ({
    percent: p.percent,
    study_score: p.study_score,
  }));
  const targetPct = invertStudyScore(calPts, targetStudyScore);

  const examWeight = perComponent
    .filter((c) => c.kind === 'exam')
    .reduce((s, c) => s + c.weightPct, 0);
  if (examWeight <= 0) return null;

  const sacComps = perComponent.filter((c) => c.kind === 'sac');
  const sacWeight = sacComps.reduce((s, c) => s + c.weightPct, 0);
  const totalWeight = examWeight + sacWeight;

  const sacContribution = sacComps.reduce(
    (s, c) => s + c.weightPct * (c.estimatePct ?? targetPct),
    0,
  );

  const neededExamPct = (targetPct * totalWeight - sacContribution) / examWeight;
  return {
    targetPct,
    neededExamPct,
    reachable: neededExamPct <= 100,
  };
}
