import { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { YearSelect } from '@/components/ui/YearSelect';
import { useCompanies, useCreateAssessment, useSubjects, useUpsertCompany } from '@/lib/queries';
import { useUiStore } from '@/stores/uiStore';
import { todayIso } from '@/lib/dates';
import { formatIpcError } from '@/lib/ipc';

function buildAutoTitle(
  type: 'practice_exam' | 'practice_sac' | 'real_sac',
  sourceName: string | undefined,
  year: number | null,
): string {
  if (type === 'practice_exam') {
    return [sourceName?.trim(), year ? String(year) : ''].filter(Boolean).join(' ');
  }
  if (type === 'practice_sac') {
    const base = [sourceName?.trim(), year ? String(year) : ''].filter(Boolean).join(' ');
    return base ? `${base} SAC` : 'Practice SAC';
  }
  return 'Real SAC';
}

export function NewAssessmentDialog() {
  const open = useUiStore((s) => s.newAssessmentOpen);
  const close = useUiStore((s) => s.closeNewAssessment);
  const defaultStatus = useUiStore((s) => s.newAssessmentDefaultStatus);
  const defaultDate = useUiStore((s) => s.newAssessmentDefaultDate);
  const defaultSubjectId = useUiStore((s) => s.newAssessmentDefaultSubjectId);
  const navigate = useNavigate();

  const { data: subjects = [] } = useSubjects(false);
  const { data: companies = [] } = useCompanies();
  const createAssessment = useCreateAssessment();
  const upsertCompany = useUpsertCompany();

  const [subjectId, setSubjectId] = useState('');
  const [type, setType] = useState<'practice_exam' | 'practice_sac' | 'real_sac'>('practice_exam');
  const [companyId, setCompanyId] = useState('');
  const [companySearch, setCompanySearch] = useState('');
  const [paperYear, setPaperYear] = useState<number | null>(new Date().getFullYear() - 1);
  const [date, setDate] = useState(todayIso());
  const [title, setTitle] = useState('');
  const [titleTouched, setTitleTouched] = useState(false);
  const [customMax, setCustomMax] = useState('50');
  const [planned, setPlanned] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const initialYear = new Date().getFullYear() - 1;
    setPlanned(defaultStatus === 'planned');
    setDate(defaultDate ?? todayIso());
    setSubjectId(defaultSubjectId ?? subjects[0]?.subject.id ?? '');
    setType('practice_exam');
    setCompanyId('');
    setCompanySearch('');
    setPaperYear(initialYear);
    setTitle(String(initialYear));
    setTitleTouched(false);
    setErrorMsg(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultStatus, defaultDate, defaultSubjectId]);

  useEffect(() => {
    if (open && !subjectId && subjects.length > 0) {
      setSubjectId(subjects[0].subject.id);
    }
  }, [open, subjectId, subjects]);

  const selectedCompany = companies.find((c) => c.id === companyId);
  const companyLabel = selectedCompany?.name || companySearch.trim() || undefined;

  useEffect(() => {
    if (!open || titleTouched) return;
    setTitle(buildAutoTitle(type, companyLabel, paperYear));
  }, [open, titleTouched, type, companyLabel, paperYear]);

  const filteredCompanies = companies.filter((c) =>
    c.name.toLowerCase().includes(companySearch.trim().toLowerCase()),
  );
  const exactCompanyMatch = companies.some(
    (c) => c.name.trim().toLowerCase() === companySearch.trim().toLowerCase(),
  );

  const handleCreateCompany = async () => {
    const trimmed = companySearch.trim();
    if (!trimmed) return;
    const created = await upsertCompany.mutateAsync({
      id: null,
      name: trimmed,
      color: 'gray',
    });
    setCompanyId(created.id);
    setCompanySearch(created.name);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId) {
      setErrorMsg('Please select a subject first.');
      return;
    }
    setErrorMsg(null);
    try {
      const status = planned ? 'planned' : 'completed';
      let resolvedCompanyId = type !== 'real_sac' ? companyId || null : null;
      if (type !== 'real_sac' && !resolvedCompanyId && companySearch.trim()) {
        const existing = companies.find(
          (c) => c.name.trim().toLowerCase() === companySearch.trim().toLowerCase(),
        );
        if (existing) {
          resolvedCompanyId = existing.id;
        } else {
          const created = await upsertCompany.mutateAsync({
            id: null,
            name: companySearch.trim(),
            color: 'gray',
          });
          resolvedCompanyId = created.id;
        }
      }

      const fallback = buildAutoTitle(type, companyLabel, paperYear) || 'Untitled assessment';
      const detail = await createAssessment.mutateAsync({
        subject_id: subjectId,
        assessment_type: type,
        title: title.trim() || fallback,
        company_id: resolvedCompanyId,
        paper_year: type !== 'real_sac' ? paperYear : null,
        status,
        planned_date: status === 'planned' ? date || null : null,
        date_sat: status === 'completed' ? date || null : null,
        conditions: null,
        custom_max_marks:
          type !== 'practice_exam' && customMax.trim() ? parseFloat(customMax) : null,
      });
      close();
      navigate({
        to: '/assessments/$id',
        params: { id: detail.assessment.id },
        search: { focus: 'marks' },
      });
    } catch (err) {
      setErrorMsg(formatIpcError(err));
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) close();
      }}
      title={planned ? 'Plan assessment' : 'New assessment'}
    >
      {subjects.length === 0 ? (
        <div className="space-y-4">
          <p className="text-[14px] text-[var(--text-secondary)]">
            Add a subject first so Tracker knows its exam papers.
          </p>
          <div className="flex justify-end">
            <Button
              variant="primary"
              onClick={() => {
                close();
                navigate({ to: '/settings', search: { tab: 'subjects', add: '1' } });
              }}
            >
              Add subject
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Segmented type picker */}
          <div
            role="group"
            aria-label="Assessment type"
            className="grid grid-cols-3 p-0.5 rounded-[6px] bg-[var(--bg-sidebar)] border border-[var(--divider)] text-[13px] font-medium"
          >
            {(
              [
                ['practice_exam', 'Practice Exam'],
                ['practice_sac', 'Practice SAC'],
                ['real_sac', 'Real SAC'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setType(val);
                  if (val === 'practice_exam' && paperYear === null) {
                    setPaperYear(new Date().getFullYear() - 1);
                  } else if (val === 'practice_sac') {
                    setPaperYear(null);
                  }
                }}
                className={`py-1.5 rounded-[5px] cursor-pointer transition-colors ${
                  type === val
                    ? 'bg-[var(--bg)] text-[var(--text)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
              Subject
            </label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[14px]"
            >
              {subjects.map(({ subject }) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </div>

          {type !== 'real_sac' && (
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  {type === 'practice_sac' ? 'School / Source' : 'Company'}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={companySearch}
                    onChange={(e) => {
                      setCompanySearch(e.target.value);
                      const exact = companies.find(
                        (c) => c.name.toLowerCase() === e.target.value.trim().toLowerCase(),
                      );
                      setCompanyId(exact?.id ?? '');
                    }}
                    placeholder={
                      type === 'practice_sac'
                        ? 'e.g. GWSC, JMSS, Contour…'
                        : 'e.g. NEAP, VCAA, Insight…'
                    }
                    className="w-full h-9 px-2.5 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[14px]"
                  />
                  {companySearch.trim() && !selectedCompany && (
                    <div
                      className="mt-1 max-h-36 overflow-y-auto rounded-[5px] border border-[var(--divider)] bg-[var(--bg-elevated)] p-1"
                      style={{ boxShadow: 'var(--shadow-popover)' }}
                    >
                      {filteredCompanies.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setCompanyId(c.id);
                            setCompanySearch(c.name);
                          }}
                          className="w-full text-left px-2 py-1 rounded-[4px] text-[13px] hover:bg-[var(--hover)] cursor-pointer"
                        >
                          {c.name}
                        </button>
                      ))}
                      {!exactCompanyMatch && (
                        <button
                          type="button"
                          onClick={handleCreateCompany}
                          className="w-full flex items-center gap-1.5 text-left px-2 py-1 rounded-[4px] text-[13px] text-[var(--accent)] hover:bg-[var(--hover)] cursor-pointer"
                        >
                          <Plus size={13} />
                          Create &ldquo;{companySearch.trim()}&rdquo;
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  {type === 'practice_sac' ? 'Year (opt)' : 'Year'}
                </label>
                <YearSelect
                  value={paperYear}
                  allowEmpty={type === 'practice_sac'}
                  emptyLabel="Optional"
                  onChange={setPaperYear}
                  className="w-full h-9"
                />
              </div>
            </div>
          )}

          {type !== 'practice_exam' && (
            <div className="w-40">
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                Max marks
              </label>
              <input
                type="number"
                step="any"
                min="1"
                value={customMax}
                onChange={(e) => setCustomMax(e.target.value)}
                className="w-full h-9 px-2.5 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[14px]"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  const v = e.target.value;
                  setTitle(v);
                  setTitleTouched(v.trim().length > 0);
                }}
                placeholder="Company Year"
                className="w-full h-9 px-2.5 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[14px]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                {planned ? 'Planned date' : 'Date sat'}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-9 px-2.5 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[14px]"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-[13px] text-[var(--text-secondary)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={planned}
              onChange={(e) => setPlanned(e.target.checked)}
            />
            Plan for later (future date)
          </label>

          {errorMsg && (
            <div className="p-2 rounded-[4px] bg-[var(--danger-soft)] text-[var(--danger)] text-[13px]">
              {errorMsg}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--divider)]">
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={createAssessment.isPending}>
              {createAssessment.isPending ? 'Creating…' : 'Create & open'}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
