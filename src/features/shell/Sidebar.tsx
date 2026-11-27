import { Link, useRouterState } from '@tanstack/react-router';
import {
  Calendar,
  CheckSquare,
  ChevronLeft,
  Home,
  ListChecks,
  Plus,
  Repeat,
  Search,
  Settings,
} from 'lucide-react';
import { TrackerLogo } from '@/components/ui/TrackerLogo';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { useDueErrors, useSubjects, useTasks } from '@/lib/queries';
import { useUiStore } from '@/stores/uiStore';

export function Sidebar() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const openNewAssessment = useUiStore((s) => s.openNewAssessment);

  const { data: subjects = [] } = useSubjects(false);
  const { data: dueErrors = [] } = useDueErrors();
  const { data: tasks = [] } = useTasks({});
  const openTaskCount = tasks.filter((t) => t.task.status !== 'done').length;
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  if (collapsed) return null;

  const navItemClass = (active: boolean) =>
    `flex items-center gap-2.5 px-2.5 py-1.5 rounded-[5px] text-[13.5px] font-medium transition-colors duration-100 cursor-pointer select-none ${
      active
        ? 'bg-[var(--active)] text-[var(--text)]'
        : 'text-[var(--text-secondary)] hover:bg-[var(--hover)] hover:text-[var(--text)]'
    }`;

  return (
    <aside className="w-[240px] shrink-0 h-full bg-[var(--bg-sidebar)] border-r border-[var(--divider)] flex flex-col select-none">
      {/* macOS traffic light drag region & collapse button */}
      <div
        data-tauri-drag-region
        className="h-[38px] shrink-0 flex items-center justify-end px-2.5 pt-1"
      >
        <button
          type="button"
          onClick={toggleSidebar}
          title="Collapse sidebar (⌘\)"
          aria-label="Collapse sidebar"
          className="p-1 rounded-[4px] text-[var(--text-tertiary)] hover:text-[var(--text)] hover:bg-[var(--hover)] cursor-pointer"
        >
          <ChevronLeft size={15} />
        </button>
      </div>

      {/* Header */}
      <div className="px-3 pb-2 flex items-center justify-between">
        <span className="flex items-center gap-2 text-[14px] font-semibold text-[var(--text)] tracking-tight px-1">
          <TrackerLogo size={17} />
          Tracker
        </span>
        <button
          type="button"
          onClick={() => openNewAssessment()}
          title="New assessment (⌘N)"
          aria-label="New assessment"
          className="p-1 rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--hover)] cursor-pointer"
        >
          <Plus size={15} />
        </button>
      </div>

      {/* Primary nav */}
      <nav className="px-2 space-y-0.5">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-[5px] text-[13.5px] font-medium text-[var(--text-secondary)] hover:bg-[var(--hover)] hover:text-[var(--text)] cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Search size={15} />
            Search
          </span>
          <kbd className="text-[11px] text-[var(--text-tertiary)] font-sans">⌘K</kbd>
        </button>

        <Link to="/" className={navItemClass(pathname === '/')}>
          <Home size={15} />
          Home
        </Link>

        <Link to="/tasks" className={navItemClass(pathname.startsWith('/tasks'))}>
          <CheckSquare size={15} />
          <span className="flex-1">Task Tracker</span>
          {openTaskCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[11px] font-semibold bg-[var(--accent-soft)] text-[var(--text)]">
              {openTaskCount}
            </span>
          )}
        </Link>

        <Link to="/assessments" className={navItemClass(pathname.startsWith('/assessments'))}>
          <ListChecks size={15} />
          All assessments
        </Link>

        <Link to="/calendar" className={navItemClass(pathname === '/calendar')}>
          <Calendar size={15} />
          Calendar
        </Link>

        <Link to="/review" className={navItemClass(pathname === '/review')}>
          <Repeat size={15} />
          <span className="flex-1">Review queue</span>
          {dueErrors.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[11px] font-semibold bg-[var(--accent-soft)] text-[var(--accent)]">
              {dueErrors.length}
            </span>
          )}
        </Link>
      </nav>

      {/* Subjects section */}
      <div className="mt-5 px-2 flex-1 overflow-y-auto">
        <div className="px-2.5 pb-1 flex items-center justify-between">
          <span className="text-[11.5px] font-semibold text-[var(--text-tertiary)]">
            Subjects
          </span>
          <Link
            to="/settings"
            search={{ tab: 'subjects', add: '1' }}
            title="Add subject"
            className="p-0.5 rounded-[4px] text-[var(--text-tertiary)] hover:text-[var(--text)] hover:bg-[var(--hover)]"
          >
            <Plus size={13} />
          </Link>
        </div>

        <div className="space-y-0.5">
          {subjects.length === 0 ? (
            <Link
              to="/settings"
              search={{ tab: 'subjects', add: '1' }}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-[5px] text-[13px] text-[var(--text-tertiary)] hover:bg-[var(--hover)] hover:text-[var(--text)]"
            >
              <Plus size={14} />
              Add your first subject
            </Link>
          ) : (
            subjects.map(({ subject }) => {
              const active = pathname === `/subjects/${subject.id}`;
              return (
                <Link
                  key={subject.id}
                  to="/subjects/$id"
                  params={{ id: subject.id }}
                  className={navItemClass(active)}
                >
                  <SubjectIcon
                    name={subject.icon}
                    size={14}
                    className="shrink-0 text-[var(--text-secondary)]"
                  />
                  <span className="truncate flex-1">{subject.name}</span>
                </Link>
              );
            })
          )}
        </div>
      </div>

      {/* Footer Settings */}
      <div className="p-2 border-t border-[var(--divider)]">
        <Link to="/settings" className={navItemClass(pathname === '/settings')}>
          <Settings size={15} />
          Settings
        </Link>
      </div>
    </aside>
  );
}
