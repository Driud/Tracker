import { useMemo, useState } from 'react';
import { Plus, Trash2, AlertTriangle, Check, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { IconPicker } from '@/components/ui/IconPicker';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { type NotionColor } from '@/lib/colors';
import {
  formatIpcError,
  type CalibrationPointInput,
  type ComponentInput,
  type SubjectDetail,
} from '@/lib/ipc';
import { PLACEHOLDER_CALIBRATION, interpolate } from '@/lib/studyScore';
import { VCE_SUBJECTS, formatPapersSummary, type VceSubjectSpec } from '@/lib/vceSubjects';
import {
  useCreateSubject,
  useSaveCalibration,
  useSaveComponents,
  useUpdateSubject,
} from '@/lib/queries';
import { useUiStore } from '@/stores/uiStore';

export interface EditableComponent {
  localId: string;
  id?: string;
  kind: 'exam' | 'sac';
  name: string;
  max_marks: string;
  weight_pct: string;
  duration_min: string;
  reading_min: string;
  exam_date: string;
  override_pct: string;
}

function makeEmptyPaper(idx: number): EditableComponent {
  return {
    localId: `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'exam',
    name: idx === 0 ? 'Exam 1' : `Exam ${idx + 1}`,
    max_marks: '',
    weight_pct: '',
    duration_min: '',
    reading_min: '',
    exam_date: '',
    override_pct: '',
  };
}

function makeEmptySac(idx: number): EditableComponent {
  return {
    localId: `sac-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'sac',
    name: idx === 0 ? 'Unit 3 SACs' : 'Unit 4 SACs',
    max_marks: '',
    weight_pct: '',
    duration_min: '',
    reading_min: '',
    exam_date: '',
    override_pct: '',
  };
}

function fromVceSpec(spec: VceSubjectSpec): EditableComponent[] {
  return spec.components.map((c, idx) => ({
    localId: `vce-${spec.id}-${idx}-${Date.now()}`,
    kind: c.kind === 'sac' ? 'sac' : 'exam',
    name: c.name,
    max_marks: c.max_marks !== null && c.max_marks !== undefined ? String(c.max_marks) : '',
    weight_pct: String(c.weight_pct),
    duration_min:
      c.duration_min !== null && c.duration_min !== undefined ? String(c.duration_min) : '',
    reading_min:
      c.reading_min !== null && c.reading_min !== undefined ? String(c.reading_min) : '',
    exam_date: '',
    override_pct: '',
  }));
}

interface SubjectEditorProps {
  initial?: SubjectDetail;
  onSaved?: (detail: SubjectDetail) => void;
  onCancel?: () => void;
  submitLabel?: string;
  showCalibration?: boolean;
}

export function SubjectEditor({
  initial,
  onSaved,
  onCancel,
  submitLabel,
  showCalibration = true,
}: SubjectEditorProps) {
  const isEdit = Boolean(initial);
  const appMode = useUiStore((s) => s.appMode);
  const isAdvanced = appMode === 'advanced';

  const createSubject = useCreateSubject();
  const updateSubject = useUpdateSubject();
  const saveComponents = useSaveComponents();
  const saveCalibration = useSaveCalibration();

  const [vceSearch, setVceSearch] = useState('');
  const [selectedVceId, setSelectedVceId] = useState<string>('');
  const [name, setName] = useState(initial?.subject.name ?? '');
  const [shortName, setShortName] = useState(initial?.subject.short_name ?? '');
  const [icon, setIcon] = useState(initial?.subject.icon ?? 'book-open');
  const [color, setColor] = useState<NotionColor>('gray');
  const [units, setUnits] = useState(initial?.subject.units ?? '3/4');
  const [academicYear, setAcademicYear] = useState(
    initial?.subject.academic_year
      ? String(initial.subject.academic_year)
      : String(new Date().getFullYear()),
  );
  const [examDate, setExamDate] = useState(initial?.subject.exam_date ?? '');
  const [targetSS, setTargetSS] = useState(
    initial?.subject.target_study_score !== null && initial?.subject.target_study_score !== undefined
      ? String(initial.subject.target_study_score)
      : '',
  );
  const [recencyMode, setRecencyMode] = useState(initial?.subject.ss_recency_mode ?? 'last_n');
  const [recencyValue, setRecencyValue] = useState(
    String(initial?.subject.ss_recency_value ?? 5),
  );

  const [components, setComponents] = useState<EditableComponent[]>(() => {
    if (initial) {
      return initial.components.map((c) => ({
        localId: c.id,
        id: c.id,
        kind: c.kind === 'sac' ? 'sac' : 'exam',
        name: c.name,
        max_marks: c.max_marks !== null ? String(c.max_marks) : '',
        weight_pct: String(c.weight_pct),
        duration_min: c.duration_min !== null ? String(c.duration_min) : '',
        reading_min: c.reading_min !== null ? String(c.reading_min) : '',
        exam_date: c.exam_date ?? '',
        override_pct: c.override_pct !== null ? String(c.override_pct) : '',
      }));
    }
    return [makeEmptyPaper(0)];
  });

  const [calPoints, setCalPoints] = useState<{ percent: string; study_score: string }[]>(() => {
    if (initial && initial.calibration_points.length > 0) {
      return initial.calibration_points.map((p) => ({
        percent: String(p.percent),
        study_score: String(p.study_score),
      }));
    }
    return [];
  });

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filteredVce = useMemo(() => {
    const q = vceSearch.trim().toLowerCase();
    if (!q) return VCE_SUBJECTS;
    return VCE_SUBJECTS.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.shortName.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q),
    );
  }, [vceSearch]);

  const applyVceSubject = (spec: VceSubjectSpec) => {
    setSelectedVceId(spec.id);
    setName(spec.name);
    setShortName(spec.shortName);
    setIcon(spec.icon);
    setColor(spec.color);
    setComponents(fromVceSpec(spec));
    setErrorMsg(null);
  };

  const totalWeight = components.reduce((s, c) => s + (parseFloat(c.weight_pct) || 0), 0);
  const weightsOk = Math.abs(totalWeight - 100) < 0.05;

  const updateComp = (localId: string, patch: Partial<EditableComponent>) => {
    setComponents((prev) => prev.map((c) => (c.localId === localId ? { ...c, ...patch } : c)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!name.trim()) {
      setErrorMsg('Please select a VCE subject or enter a subject name.');
      return;
    }

    const parsedComponents: ComponentInput[] = [];
    for (const c of components) {
      if (!c.name.trim()) {
        setErrorMsg('Every paper needs a name.');
        return;
      }
      const maxMarks = c.max_marks.trim() ? parseFloat(c.max_marks) : null;
      if (c.kind === 'exam' && (maxMarks === null || Number.isNaN(maxMarks) || maxMarks <= 0)) {
        setErrorMsg(`Exam paper "${c.name}" needs max marks greater than 0.`);
        return;
      }
      if (maxMarks !== null && (Number.isNaN(maxMarks) || maxMarks <= 0)) {
        setErrorMsg(`"${c.name}" max marks must be greater than 0.`);
        return;
      }
      parsedComponents.push({
        id: c.id ?? null,
        kind: c.kind,
        name: c.name.trim(),
        max_marks: maxMarks,
        weight_pct: parseFloat(c.weight_pct) || 0,
        duration_min: c.duration_min.trim() ? parseInt(c.duration_min, 10) : null,
        reading_min: c.reading_min.trim() ? parseInt(c.reading_min, 10) : null,
        exam_date: c.exam_date.trim() || null,
        override_pct: c.override_pct.trim() ? parseFloat(c.override_pct) : null,
      });
    }

    const parsedCal: CalibrationPointInput[] = [];
    for (const pt of calPoints) {
      if (!pt.percent.trim() && !pt.study_score.trim()) continue;
      const pct = parseFloat(pt.percent);
      const ss = parseFloat(pt.study_score);
      if (Number.isNaN(pct) || pct < 0 || pct > 100 || Number.isNaN(ss) || ss < 0 || ss > 50) {
        setErrorMsg('Calibration points must have % in [0, 100] and study score in [0, 50].');
        return;
      }
      parsedCal.push({ percent: pct, study_score: ss });
    }

    setSaving(true);
    try {
      let result: SubjectDetail;
      if (initial) {
        await updateSubject.mutateAsync({
          id: initial.subject.id,
          input: {
            name: name.trim(),
            short_name: shortName.trim() || null,
            icon: icon || null,
            color,
            units: units.trim() || null,
            academic_year: academicYear.trim() ? parseInt(academicYear, 10) : null,
            exam_date: examDate.trim() || null,
            target_study_score: targetSS.trim() ? parseFloat(targetSS) : null,
            ss_recency_mode: recencyMode,
            ss_recency_value: parseInt(recencyValue, 10) || 5,
          },
        });
        await saveComponents.mutateAsync({
          subjectId: initial.subject.id,
          items: parsedComponents,
        });
        if (isAdvanced && showCalibration) {
          await saveCalibration.mutateAsync({
            subjectId: initial.subject.id,
            points: parsedCal,
          });
        }
        result = {
          ...initial,
          subject: {
            ...initial.subject,
            name: name.trim(),
            short_name: shortName.trim() || null,
            icon: icon || null,
            color,
            units: units.trim() || null,
            academic_year: academicYear.trim() ? parseInt(academicYear, 10) : null,
            exam_date: examDate.trim() || null,
            target_study_score: targetSS.trim() ? parseFloat(targetSS) : null,
            ss_recency_mode: recencyMode,
            ss_recency_value: parseInt(recencyValue, 10) || 5,
          },
        };
      } else {
        const created = await createSubject.mutateAsync({
          name: name.trim(),
          short_name: shortName.trim() || null,
          icon: icon || null,
          color,
          units: units.trim() || null,
          academic_year: academicYear.trim() ? parseInt(academicYear, 10) : null,
          exam_date: examDate.trim() || null,
          target_study_score: targetSS.trim() ? parseFloat(targetSS) : null,
          ss_recency_mode: recencyMode,
          ss_recency_value: parseInt(recencyValue, 10) || 5,
          components: parsedComponents,
        });
        if (parsedCal.length > 0) {
          await saveCalibration.mutateAsync({
            subjectId: created.subject.id,
            points: parsedCal,
          });
        }
        result = created;
      }
      onSaved?.(result);
    } catch (err) {
      setErrorMsg(formatIpcError(err));
    } finally {
      setSaving(false);
    }
  };

  // Simple mode displays exam papers only; Advanced mode displays all papers & SAC groups
  const visibleComponents = isAdvanced
    ? components
    : components.filter((c) => c.kind === 'exam');

  const numericCal = calPoints
    .map((p) => ({ percent: parseFloat(p.percent), study_score: parseFloat(p.study_score) }))
    .filter((p) => Number.isFinite(p.percent) && Number.isFinite(p.study_score));
  const curvePolyline = Array.from({ length: 21 }, (_, i) => {
    const pct = i * 5;
    const ss = interpolate(numericCal, pct);
    const x = 4 + (pct / 100) * 192;
    const y = 76 - (ss / 50) * 68;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* VCE Subject Selector when creating */}
      {!isEdit && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[13px] font-medium text-[var(--text-secondary)]">
              Pick a VCE subject (fills exam structure automatically)
            </label>
            {selectedVceId && (
              <button
                type="button"
                onClick={() => {
                  setSelectedVceId('');
                  setName('');
                  setShortName('');
                  setComponents([makeEmptyPaper(0)]);
                }}
                className="text-[12px] text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="relative">
            <Search
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]"
            />
            <input
              type="text"
              value={vceSearch}
              onChange={(e) => setVceSearch(e.target.value)}
              placeholder="Search VCE subjects (e.g. Methods, Chemistry, English…)"
              className="w-full h-8 pl-8 pr-2.5 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13.5px] outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="max-h-44 overflow-y-auto rounded-[6px] border border-[var(--divider)] divide-y divide-[var(--divider)]">
            {filteredVce.length === 0 ? (
              <div className="p-3 text-[13px] text-[var(--text-secondary)]">
                No matching VCE subject — enter your own custom name below.
              </div>
            ) : (
              filteredVce.map((spec) => (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => applyVceSubject(spec)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 text-left text-[13.5px] cursor-pointer transition-colors ${
                    selectedVceId === spec.id
                      ? 'bg-[var(--accent-soft)] text-[var(--text)] font-medium'
                      : 'hover:bg-[var(--hover)]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <SubjectIcon
                      name={spec.icon}
                      size={15}
                      className="shrink-0 text-[var(--text-secondary)]"
                    />
                    <span className="truncate">{spec.name}</span>
                    <span className="text-[11.5px] text-[var(--text-tertiary)] shrink-0">
                      {spec.category}
                    </span>
                  </span>
                  <span className="text-[12px] text-[var(--text-secondary)] shrink-0">
                    {formatPapersSummary(spec)}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* Simple core fields: Icon + Subject Name */}
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <IconPicker value={icon} onChange={setIcon} size="lg" />
          <div className="flex-1">
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
              Subject name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Mathematics, Biology, Literature…"
              className="w-full h-9 px-2.5 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[14px] outline-none focus:border-[var(--accent)]"
              required
            />
          </div>
        </div>
      </div>

      {/* Exam papers (Simple: Name + Max marks; Advanced: full structure + weights) */}
      <div className="pt-2 border-t border-[var(--divider)]">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-[14px] font-semibold">
            {isAdvanced ? 'Papers & SAC groups' : 'Exam papers'}
          </h3>
          {isAdvanced && (
            <div
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[12.5px] font-medium ${
                weightsOk
                  ? 'bg-[var(--success-soft)] text-[var(--success)]'
                  : 'bg-[var(--warning-soft)] text-[var(--warning)]'
              }`}
            >
              {weightsOk ? <Check size={13} /> : <AlertTriangle size={13} />}
              Weights: {totalWeight.toFixed(0)}% / 100%
            </div>
          )}
        </div>

        <div className="space-y-2">
          {visibleComponents.map((c) =>
            isAdvanced ? (
              <div
                key={c.localId}
                className="grid grid-cols-12 gap-2 items-center p-2 rounded-[6px] border border-[var(--divider)] bg-[var(--bg-sidebar)]/50"
              >
                <select
                  value={c.kind}
                  onChange={(e) =>
                    updateComp(c.localId, { kind: e.target.value as 'exam' | 'sac' })
                  }
                  aria-label="Component kind"
                  className="col-span-2 h-8 px-1.5 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13px]"
                >
                  <option value="exam">Exam paper</option>
                  <option value="sac">SAC group</option>
                </select>

                <input
                  type="text"
                  value={c.name}
                  onChange={(e) => updateComp(c.localId, { name: e.target.value })}
                  placeholder={c.kind === 'exam' ? 'Paper name' : 'SAC group name'}
                  aria-label="Component name"
                  className="col-span-3 h-8 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13px]"
                />

                <div className="col-span-2">
                  <input
                    type="number"
                    step="any"
                    min="1"
                    value={c.max_marks}
                    onChange={(e) => updateComp(c.localId, { max_marks: e.target.value })}
                    placeholder={c.kind === 'exam' ? 'Max marks*' : 'Max (opt)'}
                    aria-label="Max marks"
                    className="w-full h-8 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13px]"
                  />
                </div>

                <div className="col-span-2 flex items-center gap-1">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    max="100"
                    value={c.weight_pct}
                    onChange={(e) => updateComp(c.localId, { weight_pct: e.target.value })}
                    placeholder="Weight"
                    aria-label="Weight percent"
                    className="w-full h-8 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13px]"
                  />
                  <span className="text-[12px] text-[var(--text-secondary)]">%</span>
                </div>

                <div className="col-span-2">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    max="100"
                    value={c.override_pct}
                    onChange={(e) => updateComp(c.localId, { override_pct: e.target.value })}
                    placeholder="Est % (opt)"
                    title="Optional expected % used when there are no logged results yet"
                    className="w-full h-8 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13px]"
                  />
                </div>

                <div className="col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setComponents((prev) => prev.filter((item) => item.localId !== c.localId))
                    }
                    aria-label="Remove component"
                    className="p-1.5 rounded-[4px] text-[var(--text-tertiary)] hover:text-[var(--danger)] hover:bg-[var(--hover)] cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <div
                key={c.localId}
                className="flex items-center gap-2 p-2 rounded-[6px] border border-[var(--divider)] bg-[var(--bg-sidebar)]/50"
              >
                <input
                  type="text"
                  value={c.name}
                  onChange={(e) => updateComp(c.localId, { name: e.target.value })}
                  placeholder="Paper name (e.g. Exam 1)"
                  aria-label="Component name"
                  className="flex-1 h-8 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13.5px]"
                />
                <input
                  type="number"
                  step="any"
                  min="1"
                  value={c.max_marks}
                  onChange={(e) => updateComp(c.localId, { max_marks: e.target.value })}
                  placeholder="Max marks*"
                  aria-label="Max marks"
                  className="w-28 h-8 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13.5px]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setComponents((prev) => prev.filter((item) => item.localId !== c.localId))
                  }
                  aria-label="Remove component"
                  className="p-1.5 rounded-[4px] text-[var(--text-tertiary)] hover:text-[var(--danger)] hover:bg-[var(--hover)] cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ),
          )}
        </div>

        <div className="flex items-center gap-2 mt-2.5">
          <Button
            size="sm"
            onClick={() =>
              setComponents((prev) => [
                ...prev,
                makeEmptyPaper(prev.filter((p) => p.kind === 'exam').length),
              ])
            }
          >
            <Plus size={13} />
            Add exam paper
          </Button>
          {isAdvanced && (
            <Button
              size="sm"
              onClick={() =>
                setComponents((prev) => [
                  ...prev,
                  makeEmptySac(prev.filter((p) => p.kind === 'sac').length),
                ])
              }
            >
              <Plus size={13} />
              Add SAC group
            </Button>
          )}
        </div>
      </div>

      {/* Advanced mode fields: Short label, Units, Year, Final exam date, Target score, Calibration */}
      {isAdvanced && (
        <div className="pt-3 border-t border-[var(--divider)] space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-28">
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                Short label
              </label>
              <input
                type="text"
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder="Optional"
                className="w-full h-8 px-2 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13.5px]"
              />
            </div>

            <div className="w-20">
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                Units
              </label>
              <input
                type="text"
                value={units}
                onChange={(e) => setUnits(e.target.value)}
                placeholder="3/4"
                className="w-full h-8 px-2 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13.5px]"
              />
            </div>

            <div className="w-24">
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                Year
              </label>
              <input
                type="number"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full h-8 px-2 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13.5px]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                Final exam date
              </label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="h-8 px-2 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13.5px]"
              />
            </div>

            <div className="w-28">
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                Target score
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="50"
                value={targetSS}
                onChange={(e) => setTargetSS(e.target.value)}
                placeholder="e.g. 40"
                className="w-full h-8 px-2 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13.5px]"
              />
            </div>
          </div>

          {showCalibration && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-[14px] font-semibold">Study score calibration (% → SS)</h3>
                  <p className="text-[12.5px] text-[var(--text-secondary)]">
                    Enter % → study score pairs. Anchors (0→0, 100→50) are added automatically.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-[12px] text-[var(--text-secondary)]">Recency:</label>
                  <select
                    value={recencyMode}
                    onChange={(e) => setRecencyMode(e.target.value)}
                    className="h-7 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)] text-[12.5px]"
                  >
                    <option value="last_n">Last N</option>
                    <option value="days">Last D days</option>
                    <option value="all">All results</option>
                    <option value="decay">Decay half-life (days)</option>
                  </select>
                  {recencyMode !== 'all' && (
                    <input
                      type="number"
                      min="1"
                      value={recencyValue}
                      onChange={(e) => setRecencyValue(e.target.value)}
                      className="w-14 h-7 px-1.5 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)] text-[12.5px]"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="space-y-1.5">
                  {calPoints.length === 0 ? (
                    <div className="p-3 rounded-[6px] border border-dashed border-[var(--divider)] text-[12.5px] text-[var(--text-secondary)] space-y-2">
                      <p>No calibration points yet.</p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          onClick={() => setCalPoints([{ percent: '65', study_score: '33' }])}
                        >
                          <Plus size={13} />
                          Add point
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setCalPoints(
                              PLACEHOLDER_CALIBRATION.map((p) => ({
                                percent: String(p.percent),
                                study_score: String(p.study_score),
                              })),
                            )
                          }
                        >
                          Use generic placeholder curve
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {calPoints.map((pt, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            max="100"
                            value={pt.percent}
                            onChange={(e) =>
                              setCalPoints((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, percent: e.target.value } : item,
                                ),
                              )
                            }
                            placeholder="%"
                            className="w-24 h-7 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13px]"
                          />
                          <span className="text-[12.5px] text-[var(--text-secondary)]">
                            % → SS
                          </span>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            max="50"
                            value={pt.study_score}
                            onChange={(e) =>
                              setCalPoints((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, study_score: e.target.value } : item,
                                ),
                              )
                            }
                            placeholder="SS"
                            className="w-24 h-7 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13px]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setCalPoints((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1 text-[var(--text-tertiary)] hover:text-[var(--danger)] cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                      <Button
                        size="sm"
                        onClick={() =>
                          setCalPoints((prev) => [...prev, { percent: '', study_score: '' }])
                        }
                      >
                        <Plus size={13} />
                        Add point
                      </Button>
                    </>
                  )}
                </div>

                {numericCal.length > 0 && (
                  <div className="p-2.5 rounded-[6px] border border-[var(--divider)] bg-[var(--bg-sidebar)]/50">
                    <div className="text-[11.5px] text-[var(--text-secondary)] mb-1">
                      Calibration curve preview
                    </div>
                    <svg viewBox="0 0 200 84" className="w-full h-24 overflow-visible">
                      <line x1="4" y1="76" x2="196" y2="76" stroke="var(--divider)" />
                      <line x1="4" y1="8" x2="4" y2="76" stroke="var(--divider)" />
                      <polyline
                        fill="none"
                        stroke="var(--accent)"
                        strokeWidth="2"
                        points={curvePolyline}
                      />
                      {numericCal.map((p, idx) => (
                        <circle
                          key={idx}
                          cx={4 + (p.percent / 100) * 192}
                          cy={76 - (p.study_score / 50) * 68}
                          r="3"
                          fill="var(--accent)"
                        />
                      ))}
                    </svg>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="p-2.5 rounded-[5px] bg-[var(--danger-soft)] text-[var(--danger)] text-[13px]">
          {errorMsg}
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--divider)]">
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? 'Saving…' : submitLabel ?? (isEdit ? 'Save subject' : 'Create subject')}
        </Button>
      </div>
    </form>
  );
}
