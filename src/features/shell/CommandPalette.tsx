import { useNavigate } from '@tanstack/react-router';
import { Command } from 'cmdk';
import { Calendar, CheckSquare, FileText, Home, Plus, Repeat, Settings, AlertCircle } from 'lucide-react';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { useEffect, useState } from 'react';
import { useAssessments, useErrors, useSubjects } from '@/lib/queries';
import { useUiStore } from '@/stores/uiStore';
import { formatPct } from '@/lib/format';

export function CommandPalette() {
  const open = useUiStore((s) => s.commandPaletteOpen);
  const setOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const openNewAssessment = useUiStore((s) => s.openNewAssessment);
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const { data: subjects = [] } = useSubjects(false);
  const { data: assessments = [] } = useAssessments({});
  const { data: errors = [] } = useErrors({});

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  if (!open) return null;

  const go = (to: string) => {
    setOpen(false);
    navigate({ to: to as never });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center pt-[14vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <Command
        className="w-[92vw] max-w-[580px] rounded-[8px] bg-[var(--bg-elevated)] text-[var(--text)] overflow-hidden"
        style={{ boxShadow: 'var(--shadow-popover)' }}
        shouldFilter={true}
      >
        <div className="border-b border-[var(--divider)] px-3.5 py-2.5 flex items-center gap-2">
          <Command.Input
            autoFocus
            value={query}
            onValueChange={setQuery}
            placeholder="Search assessments, errors, subjects, or actions…"
            className="w-full bg-transparent text-[14.5px] outline-none placeholder:text-[var(--text-tertiary)]"
          />
          <kbd className="text-[11px] text-[var(--text-tertiary)] border border-[var(--divider)] rounded px-1.5 py-0.5">
            ESC
          </kbd>
        </div>
        <Command.List className="max-h-[380px] overflow-y-auto p-1.5">
          <Command.Empty className="py-8 text-center text-[13.5px] text-[var(--text-secondary)]">
            No matching items found.
          </Command.Empty>

          <Command.Group
            heading="Actions"
            className="text-[11px] font-semibold text-[var(--text-tertiary)] px-2 py-1"
          >
            <Command.Item
              value="new assessment log exam sac"
              onSelect={() => {
                setOpen(false);
                openNewAssessment({ status: 'completed' });
              }}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-[5px] text-[13.5px] text-[var(--text)] cursor-pointer aria-selected:bg-[var(--hover)]"
            >
              <Plus size={15} className="text-[var(--accent)]" />
              New assessment (log exam or SAC)
            </Command.Item>
            <Command.Item
              value="plan future assessment"
              onSelect={() => {
                setOpen(false);
                openNewAssessment({ status: 'planned' });
              }}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-[5px] text-[13.5px] text-[var(--text)] cursor-pointer aria-selected:bg-[var(--hover)]"
            >
              <Calendar size={15} />
              Plan future assessment
            </Command.Item>
            <Command.Item
              value="go home dashboard"
              onSelect={() => go('/')}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-[5px] text-[13.5px] text-[var(--text)] cursor-pointer aria-selected:bg-[var(--hover)]"
            >
              <Home size={15} />
              Go to Home
            </Command.Item>
            <Command.Item
              value="task tracker tasks todo subtasks"
              onSelect={() => go('/tasks')}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-[5px] text-[13.5px] text-[var(--text)] cursor-pointer aria-selected:bg-[var(--hover)]"
            >
              <CheckSquare size={15} />
              Task Tracker
            </Command.Item>
            <Command.Item
              value="all assessments table"
              onSelect={() => go('/assessments')}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-[5px] text-[13.5px] text-[var(--text)] cursor-pointer aria-selected:bg-[var(--hover)]"
            >
              <FileText size={15} />
              All assessments
            </Command.Item>
            <Command.Item
              value="review queue spaced repetition"
              onSelect={() => go('/review')}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-[5px] text-[13.5px] text-[var(--text)] cursor-pointer aria-selected:bg-[var(--hover)]"
            >
              <Repeat size={15} />
              Review queue
            </Command.Item>
            <Command.Item
              value="settings subjects companies backup"
              onSelect={() => go('/settings')}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-[5px] text-[13.5px] text-[var(--text)] cursor-pointer aria-selected:bg-[var(--hover)]"
            >
              <Settings size={15} />
              Settings
            </Command.Item>
          </Command.Group>

          {subjects.length > 0 && (
            <Command.Group
              heading="Subjects"
              className="text-[11px] font-semibold text-[var(--text-tertiary)] px-2 py-1 mt-1"
            >
              {subjects.map(({ subject }) => (
                <Command.Item
                  key={subject.id}
                  value={`subject ${subject.name} ${subject.short_name ?? ''}`}
                  onSelect={() => go(`/subjects/${subject.id}`)}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-[5px] text-[13.5px] text-[var(--text)] cursor-pointer aria-selected:bg-[var(--hover)]"
                >
                  <SubjectIcon
                    name={subject.icon}
                    size={14}
                    className="shrink-0 text-[var(--text-secondary)]"
                  />
                  <span>{subject.name}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}

          {assessments.length > 0 && (
            <Command.Group
              heading="Assessments"
              className="text-[11px] font-semibold text-[var(--text-tertiary)] px-2 py-1 mt-1"
            >
              {assessments.slice(0, 40).map((row) => (
                <Command.Item
                  key={row.assessment.id}
                  value={`assessment ${row.assessment.title} ${row.subject_name} ${row.company_name ?? ''} ${row.assessment.paper_year ?? ''} ${row.assessment.notes_text ?? ''}`}
                  onSelect={() => go(`/assessments/${row.assessment.id}`)}
                  className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-[5px] text-[13.5px] text-[var(--text)] cursor-pointer aria-selected:bg-[var(--hover)]"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <SubjectIcon
                      name={row.subject_icon}
                      size={14}
                      className="shrink-0 text-[var(--text-secondary)]"
                    />
                    <span className="truncate font-medium">
                      {row.assessment.title || 'Untitled'}
                    </span>
                    <span className="text-[12px] text-[var(--text-secondary)] truncate">
                      {row.subject_name}
                    </span>
                  </span>
                  <span className="text-[12.5px] text-[var(--text-secondary)] shrink-0">
                    {formatPct(row.total_pct)}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          )}

          {errors.length > 0 && (
            <Command.Group
              heading="Errors"
              className="text-[11px] font-semibold text-[var(--text-tertiary)] px-2 py-1 mt-1"
            >
              {errors.slice(0, 40).map((ev) => (
                <Command.Item
                  key={ev.error.id}
                  value={`error ${ev.error.question_ref} ${ev.error.content_text ?? ''} ${ev.assessment_title} ${ev.subject_name}`}
                  onSelect={() => go(`/assessments/${ev.error.assessment_id}`)}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-[5px] text-[13.5px] text-[var(--text)] cursor-pointer aria-selected:bg-[var(--hover)]"
                >
                  <AlertCircle size={14} className="text-[var(--text-tertiary)] shrink-0" />
                  <span className="font-medium shrink-0">
                    {ev.error.question_ref || 'Error'}
                  </span>
                  <span className="text-[12.5px] text-[var(--text-secondary)] truncate">
                    {ev.assessment_title} · {ev.error.content_text?.slice(0, 80) ?? ''}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
        </Command.List>
      </Command>
    </div>
  );
}
