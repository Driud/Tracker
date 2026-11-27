import { formatShortDate } from './dates';
import type { AssessmentRow, ErrorEntryView } from './ipc';

export interface TrendPoint {
  assessmentId: string;
  title: string;
  date: string;
  dateLabel: string;
  pct: number;
  rollingAvg: number;
  parts: Record<string, number>;
}

export interface CategoryBarPoint {
  name: string;
  avgPct: number;
  count: number;
  color: string;
}

export interface MarksLostPoint {
  date: string;
  dateLabel: string;
  title: string;
  marksLost: number;
  loggedMarksLost: number;
}

export function buildTrendSeries(
  assessments: readonly AssessmentRow[],
  rollingWindow = 3,
): { points: TrendPoint[]; partLabels: string[] } {
  const scored = assessments
    .filter((r) => r.assessment.status !== 'planned' && r.total_pct !== null)
    .slice()
    .sort((a, b) => {
      const da = a.effective_date ?? '';
      const db = b.effective_date ?? '';
      const c = da.localeCompare(db);
      return c !== 0 ? c : a.assessment.created_at - b.assessment.created_at;
    });

  const labelSet = new Set<string>();
  const points: TrendPoint[] = [];

  for (let i = 0; i < scored.length; i++) {
    const row = scored[i];
    const pct = row.total_pct ?? 0;
    const windowStart = Math.max(0, i - rollingWindow + 1);
    const slice = scored.slice(windowStart, i + 1);
    const rollingAvg =
      slice.reduce((sum, r) => sum + (r.total_pct ?? 0), 0) / Math.max(1, slice.length);

    const parts: Record<string, number> = {};
    for (const p of row.parts) {
      if (p.marks !== null && p.max_marks > 0) {
        labelSet.add(p.label);
        parts[p.label] = Number(((p.marks / p.max_marks) * 100).toFixed(1));
      }
    }

    const d = row.effective_date ?? '';
    points.push({
      assessmentId: row.assessment.id,
      title: row.assessment.title || 'Untitled',
      date: d,
      dateLabel: formatShortDate(d) || `#${i + 1}`,
      pct: Number(pct.toFixed(1)),
      rollingAvg: Number(rollingAvg.toFixed(1)),
      parts,
    });
  }

  return { points, partLabels: Array.from(labelSet) };
}

export function groupAvgByCompany(assessments: readonly AssessmentRow[]): CategoryBarPoint[] {
  const map = new Map<string, { sum: number; count: number; color: string }>();
  for (const row of assessments) {
    if (row.assessment.status === 'planned' || row.total_pct === null) continue;
    const name = row.company_name ?? 'No company';
    const color = row.company_color ?? 'gray';
    const cur = map.get(name) ?? { sum: 0, count: 0, color };
    cur.sum += row.total_pct;
    cur.count += 1;
    map.set(name, cur);
  }
  return Array.from(map.entries())
    .map(([name, v]) => ({
      name,
      avgPct: Number((v.sum / v.count).toFixed(1)),
      count: v.count,
      color: v.color,
    }))
    .sort((a, b) => b.avgPct - a.avgPct);
}

export function groupAvgByYear(assessments: readonly AssessmentRow[]): CategoryBarPoint[] {
  const map = new Map<number, { sum: number; count: number }>();
  for (const row of assessments) {
    if (row.assessment.status === 'planned' || row.total_pct === null) continue;
    if (row.assessment.paper_year === null) continue;
    const yr = row.assessment.paper_year;
    const cur = map.get(yr) ?? { sum: 0, count: 0 };
    cur.sum += row.total_pct;
    cur.count += 1;
    map.set(yr, cur);
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([yr, v]) => ({
      name: String(yr),
      avgPct: Number((v.sum / v.count).toFixed(1)),
      count: v.count,
      color: 'blue',
    }));
}

export function buildMarksLostSeries(assessments: readonly AssessmentRow[]): MarksLostPoint[] {
  return assessments
    .filter((r) => r.assessment.status !== 'planned' && r.total_marks !== null)
    .slice()
    .sort((a, b) => (a.effective_date ?? '').localeCompare(b.effective_date ?? ''))
    .map((r, i) => {
      const d = r.effective_date ?? '';
      return {
        date: d,
        dateLabel: formatShortDate(d) || `#${i + 1}`,
        title: r.assessment.title || 'Untitled',
        marksLost: Number(Math.max(0, r.total_max_marks - (r.total_marks ?? 0)).toFixed(1)),
        loggedMarksLost: Number(r.marks_lost_logged.toFixed(1)),
      };
    });
}

export function countErrorsByStatus(errors: readonly ErrorEntryView[]): {
  open: number;
  reviewing: number;
  resolved: number;
  total: number;
} {
  let open = 0;
  let reviewing = 0;
  let resolved = 0;
  for (const e of errors) {
    if (e.error.status === 'resolved') resolved++;
    else if (e.error.status === 'reviewing') reviewing++;
    else open++;
  }
  return { open, reviewing, resolved, total: errors.length };
}
