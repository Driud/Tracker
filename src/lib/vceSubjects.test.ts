import { describe, expect, it } from 'vitest';
import { VCE_SUBJECTS, formatPapersSummary } from './vceSubjects';

describe('vceSubjects catalog', () => {
  it('has unique IDs and valid weights & positive exam marks', () => {
    const ids = new Set<string>();
    for (const subj of VCE_SUBJECTS) {
      expect(ids.has(subj.id)).toBe(false);
      ids.add(subj.id);
      expect(subj.name.trim().length).toBeGreaterThan(0);
      const totalWeight = subj.components.reduce((s, c) => s + (c.weight_pct ?? 0), 0);
      expect(totalWeight).toBeCloseTo(100, 1);
      for (const comp of subj.components) {
        if (comp.kind === 'exam') {
          expect(comp.max_marks).toBeGreaterThan(0);
        }
      }
    }
  });

  it('includes accurate structures for key VCE subjects', () => {
    const spec = VCE_SUBJECTS.find((s) => s.id === 'spec')!;
    expect(spec.components.filter((c) => c.kind === 'exam').map((c) => c.max_marks)).toEqual([40, 80]);
    expect(formatPapersSummary(spec)).toBe('/40 + /80');

    const gen = VCE_SUBJECTS.find((s) => s.id === 'genmaths')!;
    expect(gen.components.filter((c) => c.kind === 'exam').map((c) => c.max_marks)).toEqual([40, 60]);

    const chem = VCE_SUBJECTS.find((s) => s.id === 'chem')!;
    expect(chem.components.filter((c) => c.kind === 'exam').map((c) => c.max_marks)).toEqual([120]);
  });
});
