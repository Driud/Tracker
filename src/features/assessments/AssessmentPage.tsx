import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router';
import {
  Building2,
  Calendar,
  Check,
  Clock,
  Copy,
  FileText,
  Hash,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PropertyRow } from '@/components/ui/PropertyRow';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { Tag } from '@/components/ui/Tag';
import { YearSelect } from '@/components/ui/YearSelect';
import { RichEditor } from '@/components/editor/RichEditor';
import { ErrorList } from '@/features/errors/ErrorList';
import {
  formatAssessmentType,
  formatPct,
  formatStatus,
  statusBadgeColor,
  typeBadgeColor,
} from '@/lib/format';
import type { AssessmentPart } from '@/lib/ipc';
import {
  useAssessment,
  useCompanies,
  useCreateError,
  useDeleteAssessment,
  useDeletePart,
  useDuplicateAssessment,
  useRestoreAssessment,
  useSubject,
  useSubjects,
  useUpdateAssessment,
  useUpsertPart,
} from '@/lib/queries';
import { useUiStore } from '@/stores/uiStore';

function PartRow({
  part,
  autoFocusMarks,
  isAdvanced,
}: {
  part: AssessmentPart;
  autoFocusMarks: boolean;
  isAdvanced: boolean;
}) {
  const upsertPart = useUpsertPart();
  const deletePart = useDeletePart();
  const [label, setLabel] = useState(part.label);
  const [marks, setMarks] = useState(part.marks !== null ? String(part.marks) : '');
  const [maxMarks, setMaxMarks] = useState(String(part.max_marks));
  const [dateSat, setDateSat] = useState(part.date_sat ?? '');
  const [timeMin, setTimeMin] = useState(
    part.time_taken_min !== null ? String(part.time_taken_min) : '',
  );
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setLabel(part.label);
    setMarks(part.marks !== null ? String(part.marks) : '');
    setMaxMarks(String(part.max_marks));
    setDateSat(part.date_sat ?? '');
    setTimeMin(part.time_taken_min !== null ? String(part.time_taken_min) : '');
  }, [part]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const commit = (overrides?: Partial<{ label: string; marks: string; maxMarks: string; dateSat: string; timeMin: string }>) => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const lbl = (overrides?.label ?? label).trim() || part.label;
    const mStr = overrides?.marks ?? marks;
    const maxStr = overrides?.maxMarks ?? maxMarks;
    const dStr = overrides?.dateSat ?? dateSat;
    const tStr = overrides?.timeMin ?? timeMin;

    const parsedMax = parseFloat(maxStr);
    if (Number.isNaN(parsedMax) || parsedMax <= 0) return;

    const parsedMarks = mStr.trim() ? parseFloat(mStr) : null;
    const parsedTime = tStr.trim() ? parseInt(tStr, 10) : null;

    upsertPart.mutate({
      id: part.id,
      assessment_id: part.assessment_id,
      component_id: part.component_id,
      label: lbl,
      marks: parsedMarks !== null && !Number.isNaN(parsedMarks) ? parsedMarks : null,
      max_marks: parsedMax,
      date_sat: dStr.trim() || null,
      time_taken_min: parsedTime !== null && !Number.isNaN(parsedTime) ? parsedTime : null,
    });
  };

  const numMarks = marks.trim() ? parseFloat(marks) : null;
  const numMax = parseFloat(maxMarks) || part.max_marks;
  const pct = numMarks !== null && !Number.isNaN(numMarks) && numMax > 0 ? (numMarks / numMax) * 100 : null;

  return (
    <div className="flex flex-wrap items-center gap-2.5 px-3 py-2 border-b border-[var(--divider)] last:border-b-0">
      <input
        type="text"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        onBlur={() => commit()}
        className="w-36 sm:w-44 h-8 px-2 rounded-[4px] bg-transparent hover:bg-[var(--hover)] focus:bg-[var(--bg)] border border-transparent focus:border-[var(--accent)] text-[14px] font-medium outline-none"
      />

      <div className="flex items-center gap-1.5">
        <input
          type="number"
          step="any"
          autoFocus={autoFocusMarks}
          value={marks}
          onChange={(e) => {
            const val = e.target.value;
            setMarks(val);
            if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
            saveTimerRef.current = setTimeout(() => commit({ marks: val }), 350);
          }}
          onBlur={() => commit()}
          placeholder="—"
          aria-label={`${label} marks`}
          className="w-20 h-8 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--accent)] text-[14px] font-semibold text-right outline-none"
        />
        <span className="text-[var(--text-tertiary)]">/</span>
        <input
          type="number"
          step="any"
          min="1"
          value={maxMarks}
          onChange={(e) => {
            const val = e.target.value;
            setMaxMarks(val);
            if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
            saveTimerRef.current = setTimeout(() => commit({ maxMarks: val }), 350);
          }}
          onBlur={() => commit()}
          aria-label={`${label} max marks`}
          className="w-16 h-8 px-2 rounded-[4px] bg-transparent hover:bg-[var(--hover)] focus:bg-[var(--bg)] border border-transparent focus:border-[var(--accent)] text-[14px] text-[var(--text-secondary)] outline-none"
        />
      </div>

      <span className="w-16 text-[13.5px] font-semibold text-[var(--accent)] text-right">
        {formatPct(pct)}
      </span>

      <div className="flex-1" />

      {isAdvanced && (
        <>
          <input
            type="date"
            value={dateSat}
            onChange={(e) => {
              setDateSat(e.target.value);
              commit({ dateSat: e.target.value });
            }}
            title="Date sat for this part"
            className="h-7 px-1.5 rounded-[4px] bg-transparent hover:bg-[var(--hover)] border border-transparent focus:border-[var(--accent)] text-[12.5px] text-[var(--text-secondary)] outline-none"
          />

          <div className="flex items-center gap-1 text-[12.5px] text-[var(--text-secondary)]">
            <Clock size={13} className="text-[var(--text-tertiary)]" />
            <input
              type="number"
              min="0"
              value={timeMin}
              onChange={(e) => setTimeMin(e.target.value)}
              onBlur={() => commit()}
              placeholder="min"
              className="w-14 h-7 px-1.5 rounded-[4px] bg-transparent hover:bg-[var(--hover)] focus:bg-[var(--bg)] border border-transparent focus:border-[var(--accent)] text-[12.5px] text-right outline-none"
            />
          </div>
        </>
      )}

      <button
        type="button"
        onClick={() => deletePart.mutate(part.id)}
        title="Remove part"
        className="p-1 rounded-[4px] text-[var(--text-tertiary)] hover:text-[var(--danger)] hover:bg-[var(--hover)] cursor-pointer"
      >
        <Trash2 size={13} />
      </button>
    </div>
  );
}

export function AssessmentPage() {
  const { id } = useParams({ from: '/assessments/$id' });
  const search = useSearch({ from: '/assessments/$id' }) as { focus?: string };
  const navigate = useNavigate();

  const { data: detail, isLoading } = useAssessment(id);
  const { data: subjects = [] } = useSubjects(true);
  const { data: companies = [] } = useCompanies();
  const subjectId = detail?.assessment.subject_id ?? '';
  const { data: subjectDetail } = useSubject(subjectId);

  const updateAssessment = useUpdateAssessment();
  const duplicateAssessment = useDuplicateAssessment();
  const deleteAssessment = useDeleteAssessment();
  const restoreAssessment = useRestoreAssessment();
  const upsertPart = useUpsertPart();
  const createError = useCreateError();
  const pushToast = useUiStore((s) => s.pushToast);
  const isFullWidth = useUiStore((s) => Boolean(s.fullWidthPages['default']));
  const isAdvanced = useUiStore((s) => s.appMode === 'advanced');

  const [title, setTitle] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const titleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notesTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!detail) return;
    setTitle(detail.assessment.title);
  }, [detail]);

  // ⌘⏎ adds an error card
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && detail) {
        e.preventDefault();
        createError.mutate({
          assessment_id: detail.assessment.id,
          part_id: detail.parts.length === 1 ? detail.parts[0].id : null,
          question_ref: '',
          marks_lost: null,
          content_json: null,
          content_text: null,
          status: 'open',
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [createError, detail]);

  if (isLoading) {
    return <div className="notion-page text-[var(--text-secondary)]">Loading assessment…</div>;
  }
  if (!detail) {
    return <div className="notion-page text-[var(--text-secondary)]">Assessment not found.</div>;
  }

  const { assessment, parts, errors } = detail;
  const subjectInfo = subjects.find((s) => s.subject.id === assessment.subject_id)?.subject;

  const scoredParts = parts.filter((p) => p.marks !== null);
  const totalMarks = scoredParts.reduce((s, p) => s + (p.marks ?? 0), 0);
  const totalMax = scoredParts.reduce((s, p) => s + p.max_marks, 0);
  const totalPct = totalMax > 0 ? (totalMarks / totalMax) * 100 : null;
  const actualLost = scoredParts.length > 0 ? Math.max(0, totalMax - totalMarks) : null;
  const loggedLost = errors.reduce((s, e) => s + (e.marks_lost ?? 0), 0);

  const unusedComponents = (subjectDetail?.components ?? []).filter(
    (c) => !parts.some((p) => p.component_id === c.id),
  );

  const markSaved = () => {
    setSaveState('saved');
    setTimeout(() => setSaveState('idle'), 1800);
  };

  const patchAssessment = (patch: Parameters<typeof updateAssessment.mutate>[0]['patch']) => {
    setSaveState('saving');
    updateAssessment.mutate(
      { id: assessment.id, patch },
      { onSuccess: () => markSaved() },
    );
  };

  const handleTitleChange = (val: string) => {
    setTitle(val);
    setSaveState('saving');
    if (titleTimer.current) clearTimeout(titleTimer.current);
    titleTimer.current = setTimeout(() => {
      patchAssessment({ title: val });
    }, 400);
  };

  const handleNotesChange = (json: string, text: string) => {
    setSaveState('saving');
    if (notesTimer.current) clearTimeout(notesTimer.current);
    notesTimer.current = setTimeout(() => {
      patchAssessment({ notes_json: json, notes_text: text });
    }, 400);
  };

  const handleDuplicate = async () => {
    const copy = await duplicateAssessment.mutateAsync(assessment.id);
    navigate({ to: '/assessments/$id', params: { id: copy.assessment.id } });
  };

  const handleDelete = async () => {
    await deleteAssessment.mutateAsync(assessment.id);
    pushToast({
      message: `Moved "${assessment.title || 'Assessment'}" to Trash.`,
      onUndo: () => restoreAssessment.mutateAsync(assessment.id).then(() => {}),
    });
    navigate({ to: '/assessments' });
  };

  return (
    <div className={`notion-page ${isFullWidth ? 'full-width' : ''}`}>
      {/* Breadcrumb & actions */}
      <div className="flex items-center justify-between gap-3 mb-5 text-[13px] text-[var(--text-secondary)]">
        <div className="flex items-center gap-1.5 min-w-0">
          {subjectInfo && (
            <>
              <Link
                to="/subjects/$id"
                params={{ id: subjectInfo.id }}
                className="inline-flex items-center gap-1 hover:text-[var(--text)] hover:underline truncate"
              >
                <SubjectIcon
                  name={subjectInfo.icon}
                  size={14}
                  className="shrink-0 text-[var(--text-secondary)]"
                />
                <span>{subjectInfo.name}</span>
              </Link>
              <span>/</span>
            </>
          )}
          <span className="text-[var(--text)] font-medium truncate">
            {title || 'Untitled'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {saveState === 'saving' && (
            <span className="text-[12px] text-[var(--text-tertiary)]">Saving…</span>
          )}
          {saveState === 'saved' && (
            <span className="inline-flex items-center gap-1 text-[12px] text-[var(--text-tertiary)]">
              <Check size={12} /> Saved
            </span>
          )}
          <Button size="sm" variant="ghost" onClick={handleDuplicate} title="Duplicate">
            <Copy size={13} />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleDelete}
            title="Move to Trash"
            className="hover:!text-[var(--danger)]"
          >
            <Trash2 size={13} />
          </Button>
        </div>
      </div>

      {/* Large Notion title */}
      <input
        type="text"
        value={title}
        onChange={(e) => handleTitleChange(e.target.value)}
        placeholder="Untitled assessment"
        className="w-full text-[36px] sm:text-[40px] font-bold tracking-tight leading-tight bg-transparent outline-none mb-5 placeholder:text-[var(--text-tertiary)]"
      />

      {/* Notion properties block */}
      <div className="mb-7 pb-5 border-b border-[var(--divider)] space-y-0.5">
        <PropertyRow icon={<Sparkles size={14} />} label="Subject">
          <select
            value={assessment.subject_id}
            onChange={(e) => patchAssessment({ subject_id: e.target.value })}
            className="h-7 px-2 rounded-[4px] bg-transparent hover:bg-[var(--hover)] text-[13.5px] font-medium cursor-pointer"
          >
            {subjects.map(({ subject }) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </PropertyRow>

        <PropertyRow icon={<FileText size={14} />} label="Type">
          <div className="flex items-center gap-2">
            <Tag color={typeBadgeColor(assessment.assessment_type)}>
              {formatAssessmentType(assessment.assessment_type)}
            </Tag>
            <select
              value={assessment.assessment_type}
              onChange={(e) => patchAssessment({ assessment_type: e.target.value })}
              aria-label="Assessment type"
              className="h-7 px-1.5 rounded-[4px] bg-transparent hover:bg-[var(--hover)] text-[12.5px] text-[var(--text-secondary)] cursor-pointer"
            >
              <option value="practice_exam">Practice Exam</option>
              <option value="practice_sac">Practice SAC</option>
              <option value="real_sac">Real SAC</option>
            </select>
          </div>
        </PropertyRow>

        <PropertyRow
          icon={<Building2 size={14} />}
          label={assessment.assessment_type === 'practice_sac' ? 'School / Source' : 'Company'}
        >
          <select
            value={assessment.company_id ?? ''}
            onChange={(e) => {
              const nextCompanyId = e.target.value || null;
              const prevCompanyName = companies.find((c) => c.id === assessment.company_id)?.name;
              const suffix = assessment.assessment_type === 'practice_sac' ? 'SAC' : '';
              const prevAuto = [prevCompanyName, assessment.paper_year ?? '', suffix]
                .filter(Boolean)
                .join(' ');
              const nextCompanyName = companies.find((c) => c.id === nextCompanyId)?.name;
              const nextAuto = [nextCompanyName, assessment.paper_year ?? '', suffix]
                .filter(Boolean)
                .join(' ');
              const shouldAuto =
                !title.trim() ||
                title.trim() === prevAuto ||
                (assessment.assessment_type === 'practice_sac' && title.trim() === 'Practice SAC');
              if (shouldAuto && nextAuto) setTitle(nextAuto);
              patchAssessment({
                company_id: nextCompanyId,
                ...(shouldAuto && nextAuto ? { title: nextAuto } : {}),
              });
            }}
            className="h-7 px-2 rounded-[4px] bg-transparent hover:bg-[var(--hover)] text-[13.5px] cursor-pointer"
          >
            <option value="">None</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </PropertyRow>

        <PropertyRow icon={<Hash size={14} />} label="Paper year">
          <YearSelect
            value={assessment.paper_year}
            allowEmpty={true}
            emptyLabel="None"
            className="h-7 text-[13.5px]"
            onChange={(yr) => {
              const companyName = companies.find((c) => c.id === assessment.company_id)?.name;
              const suffix = assessment.assessment_type === 'practice_sac' ? 'SAC' : '';
              const prevAuto = [companyName, assessment.paper_year ?? '', suffix]
                .filter(Boolean)
                .join(' ');
              const nextAuto = [companyName, yr ?? '', suffix].filter(Boolean).join(' ');
              const shouldAuto =
                !title.trim() ||
                title.trim() === prevAuto ||
                (assessment.assessment_type === 'practice_sac' && title.trim() === 'Practice SAC');
              if (shouldAuto && nextAuto) setTitle(nextAuto);
              patchAssessment({
                paper_year: yr,
                ...(shouldAuto && nextAuto ? { title: nextAuto } : {}),
              });
            }}
          />
        </PropertyRow>

        <PropertyRow icon={<Check size={14} />} label="Status">
          <div className="flex items-center gap-2">
            <Tag color={statusBadgeColor(assessment.status)}>
              {formatStatus(assessment.status)}
            </Tag>
            <select
              value={assessment.status}
              onChange={(e) => patchAssessment({ status: e.target.value })}
              aria-label="Status"
              className="h-7 px-1.5 rounded-[4px] bg-transparent hover:bg-[var(--hover)] text-[12.5px] text-[var(--text-secondary)] cursor-pointer"
            >
              <option value="planned">Planned</option>
              <option value="in_progress">In progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </PropertyRow>

        <PropertyRow
          icon={<Calendar size={14} />}
          label={assessment.status === 'planned' ? 'Planned date' : 'Date sat'}
        >
          <input
            type="date"
            value={
              assessment.status === 'planned'
                ? assessment.planned_date ?? ''
                : assessment.date_sat ?? ''
            }
            onChange={(e) => {
              const val = e.target.value || null;
              if (assessment.status === 'planned') patchAssessment({ planned_date: val });
              else patchAssessment({ date_sat: val });
            }}
            className="h-7 px-2 rounded-[4px] bg-transparent hover:bg-[var(--hover)] text-[13.5px] outline-none"
          />
        </PropertyRow>

        {isAdvanced && (
          <PropertyRow icon={<Clock size={14} />} label="Conditions">
            <select
              value={assessment.conditions ?? ''}
              onChange={(e) => patchAssessment({ conditions: e.target.value || null })}
              className="h-7 px-2 rounded-[4px] bg-transparent hover:bg-[var(--hover)] text-[13.5px] cursor-pointer"
            >
              <option value="">Not specified</option>
              <option value="timed">Timed (exam conditions)</option>
              <option value="untimed">Untimed</option>
              <option value="open_book">Open book</option>
            </select>
          </PropertyRow>
        )}
      </div>

      {/* Scores / Parts section */}
      <section className="mb-8">
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="text-[16px] font-semibold">Scores</h2>
          <div className="flex items-center gap-1.5">
            {isAdvanced &&
              unusedComponents.map((c) => (
                <Button
                  key={c.id}
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    upsertPart.mutate({
                      id: null,
                      assessment_id: assessment.id,
                      component_id: c.id,
                      label: c.name,
                      marks: null,
                      max_marks: c.max_marks ?? 100,
                      date_sat: assessment.date_sat,
                      time_taken_min: null,
                    })
                  }
                >
                  <Plus size={12} />
                  {c.name}
                </Button>
              ))}
            <Button
              size="sm"
              onClick={() =>
                upsertPart.mutate({
                  id: null,
                  assessment_id: assessment.id,
                  component_id: null,
                  label: `Part ${parts.length + 1}`,
                  marks: null,
                  max_marks: 50,
                  date_sat: assessment.date_sat,
                  time_taken_min: null,
                })
              }
            >
              <Plus size={13} />
              Add part
            </Button>
          </div>
        </div>

        <div className="rounded-[6px] border border-[var(--divider)] bg-[var(--bg-card)]">
          {parts.map((part, idx) => (
            <PartRow
              key={part.id}
              part={part}
              autoFocusMarks={search?.focus === 'marks' && idx === 0}
              isAdvanced={isAdvanced}
            />
          ))}

          {/* Total row */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-[var(--bg-sidebar)]/60 border-t border-[var(--divider)] text-[14px]">
            <div className="flex items-center gap-2 font-semibold">
              <span>Total:</span>
              {scoredParts.length > 0 ? (
                <>
                  <span>
                    {totalMarks} / {totalMax}
                  </span>
                  <span className="text-[var(--accent)]">· {formatPct(totalPct)}</span>
                </>
              ) : (
                <span className="text-[var(--text-tertiary)] font-normal">No marks entered yet</span>
              )}
            </div>

            {actualLost !== null && (isAdvanced || errors.length > 0) && (
              <div className="text-[12.5px] text-[var(--text-secondary)]">
                Marks lost: {actualLost.toFixed(1)} · Logged in error cards:{' '}
                <span
                  className={
                    Math.abs(loggedLost - actualLost) < 0.01
                      ? 'text-[var(--success)] font-medium'
                      : ''
                  }
                >
                  {loggedLost.toFixed(1)}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Error log section */}
      <section className="mb-8">
        <ErrorList assessmentId={assessment.id} errors={errors} parts={parts} />
      </section>

      {/* Reflection */}
      <section className="pt-4 border-t border-[var(--divider)]">
        <h2 className="text-[16px] font-semibold mb-2">Reflection</h2>
        <div className="p-3 rounded-[6px] border border-[var(--divider)] bg-[var(--bg-card)]">
          <RichEditor
            key={assessment.id}
            initialJson={assessment.notes_json}
            assessmentId={assessment.id}
            placeholder="General takeaways, timing notes, or topics to revise…"
            onChange={handleNotesChange}
          />
        </div>
      </section>
    </div>
  );
}
