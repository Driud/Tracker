import { useMemo, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Check, Plus, Search } from 'lucide-react';
import { SubjectEditor } from '@/features/subjects/SubjectEditor';
import { Button } from '@/components/ui/Button';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { Tag } from '@/components/ui/Tag';
import { TrackerLogo } from '@/components/ui/TrackerLogo';
import { useCreateSubject, useSubjects } from '@/lib/queries';
import {
  VCE_CATEGORIES,
  VCE_SUBJECTS,
  formatPapersSummary,
  type VceCategory,
  type VceSubjectSpec,
} from '@/lib/vceSubjects';

export function OnboardingPage() {
  const navigate = useNavigate();
  const { data: subjects = [] } = useSubjects(false);
  const createSubject = useCreateSubject();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<VceCategory | 'All'>('All');
  const [showCustom, setShowCustom] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);

  const existingNames = useMemo(
    () => new Set(subjects.map((s) => s.subject.name.toLowerCase())),
    [subjects],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return VCE_SUBJECTS.filter((s) => {
      if (category !== 'All' && s.category !== category) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.shortName.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const handleQuickAdd = async (spec: VceSubjectSpec) => {
    if (existingNames.has(spec.name.toLowerCase())) return;
    setAddingId(spec.id);
    try {
      await createSubject.mutateAsync({
        name: spec.name,
        short_name: spec.shortName,
        icon: spec.icon,
        color: spec.color,
        units: '3/4',
        academic_year: new Date().getFullYear(),
        exam_date: null,
        target_study_score: null,
        ss_recency_mode: 'last_n',
        ss_recency_value: 5,
        components: spec.components,
      });
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="notion-page space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)] mb-1">
          <TrackerLogo size={16} />
          Welcome to Tracker
        </div>
        <h1 className="text-[34px] font-bold tracking-tight leading-tight">
          Pick your subjects
        </h1>
        <p className="text-[14.5px] text-[var(--text-secondary)] mt-1">
          Click a VCE subject to add it with its official exam structure, or add a custom subject.
        </p>
      </div>

      {subjects.length > 0 && (
        <div className="p-3.5 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-sidebar)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-medium text-[var(--text-secondary)]">
              Your subjects:
            </span>
            {subjects.map(({ subject }) => (
              <Tag key={subject.id} color={subject.color}>
                <SubjectIcon name={subject.icon} size={12} />
                {subject.name}
              </Tag>
            ))}
          </div>
          <Button variant="primary" onClick={() => navigate({ to: '/' })}>
            Done — start tracking
          </Button>
        </div>
      )}

      {/* Quick VCE subject picker */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search VCE subjects…"
              className="w-full h-9 pl-8 pr-2.5 rounded-[6px] bg-[var(--bg)] border border-[var(--border-strong)] text-[14px] outline-none focus:border-[var(--accent)]"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as VceCategory | 'All')}
            className="h-9 px-2.5 rounded-[6px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13.5px]"
          >
            <option value="All">All areas</option>
            {VCE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <Button variant="secondary" onClick={() => setShowCustom((v) => !v)}>
            <Plus size={14} />
            Custom subject
          </Button>
        </div>

        {showCustom && (
          <div className="p-5 rounded-[8px] border border-[var(--divider)] bg-[var(--bg-card)]">
            <SubjectEditor
              submitLabel="Add subject"
              showCalibration={false}
              onSaved={() => setShowCustom(false)}
              onCancel={() => setShowCustom(false)}
            />
          </div>
        )}

        <div className="border border-[var(--divider)] rounded-[8px] divide-y divide-[var(--divider)] max-h-[420px] overflow-y-auto bg-[var(--bg-card)]">
          {filtered.map((spec) => {
            const added = existingNames.has(spec.name.toLowerCase());
            return (
              <div
                key={spec.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2 hover:bg-[var(--hover)]/50"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <SubjectIcon
                    name={spec.icon}
                    size={17}
                    className="shrink-0 text-[var(--text-secondary)]"
                  />
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium truncate">{spec.name}</div>
                    <div className="text-[12px] text-[var(--text-secondary)]">
                      {spec.category} · {formatPapersSummary(spec)}
                    </div>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant={added ? 'ghost' : 'secondary'}
                  disabled={added || addingId === spec.id}
                  onClick={() => handleQuickAdd(spec)}
                >
                  {added ? (
                    <>
                      <Check size={13} className="text-[var(--success)]" />
                      Added
                    </>
                  ) : (
                    <>
                      <Plus size={13} />
                      Add
                    </>
                  )}
                </Button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
