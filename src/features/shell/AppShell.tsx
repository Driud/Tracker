import { useNavigate } from '@tanstack/react-router';
import { Menu, Maximize2, Minimize2, Plus } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { CommandPalette } from './CommandPalette';
import { ToastContainer } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { useSettings, useSubjects } from '@/lib/queries';
import { useUiStore, type AppMode, type ThemeMode } from '@/stores/uiStore';
import { NewAssessmentDialog } from '@/features/assessments/NewAssessmentDialog';

export function AppShell({ children }: { children: ReactNode }) {
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const openNewAssessment = useUiStore((s) => s.openNewAssessment);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const setAppMode = useUiStore((s) => s.setAppMode);
  const fullWidthPages = useUiStore((s) => s.fullWidthPages);
  const toggleFullWidth = useUiStore((s) => s.toggleFullWidth);
  const isFullWidth = Boolean(fullWidthPages['default']);
  const navigate = useNavigate();

  const { data: settings = [] } = useSettings();
  const { data: subjects = [] } = useSubjects(false);

  // Sync persisted theme & experience mode from SQLite settings
  useEffect(() => {
    const savedTheme = settings.find((s) => s.key === 'theme')?.value as ThemeMode | undefined;
    if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
      setTheme(savedTheme);
    }
    const savedMode = settings.find((s) => s.key === 'app_mode')?.value as AppMode | undefined;
    if (savedMode === 'simple' || savedMode === 'advanced') {
      setAppMode(savedMode);
    }
  }, [settings, setTheme, setAppMode]);

  // Apply light/dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      root.classList.toggle('dark', dark);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) {
        if (e.key === 'Escape') {
          setCommandPaletteOpen(false);
        }
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(true);
      } else if (key === 'n' && e.shiftKey) {
        e.preventDefault();
        if (subjects.length > 0) openNewAssessment({ status: 'planned' });
      } else if (key === 'n') {
        e.preventDefault();
        if (subjects.length > 0) openNewAssessment({ status: 'completed' });
        else navigate({ to: '/settings', search: { tab: 'subjects', add: '1' } });
      } else if (key === '\\') {
        e.preventDefault();
        toggleSidebar();
      } else if (key === ',') {
        e.preventDefault();
        navigate({ to: '/settings' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate, openNewAssessment, setCommandPaletteOpen, subjects.length, toggleSidebar]);

  return (
    <TooltipProvider>
      <div className="h-screen w-screen overflow-hidden flex bg-[var(--bg)] text-[var(--text)]">
        <Sidebar />

        <div className="flex-1 min-w-0 h-full flex flex-col">
          {/* Top chrome / drag region */}
          <header
            data-tauri-drag-region
            className="h-[42px] shrink-0 flex items-center justify-between px-4 border-b border-transparent"
          >
            <div className="flex items-center gap-2">
              {sidebarCollapsed && (
                <button
                  type="button"
                  onClick={toggleSidebar}
                  title="Expand sidebar (⌘\)"
                  aria-label="Expand sidebar"
                  className="ml-16 p-1 rounded-[4px] text-[var(--text-secondary)] hover:bg-[var(--hover)] hover:text-[var(--text)] cursor-pointer"
                >
                  <Menu size={16} />
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => toggleFullWidth('default')}
                title={isFullWidth ? 'Centered column' : 'Full width'}
                className="p-1.5 rounded-[4px] text-[var(--text-secondary)] hover:bg-[var(--hover)] hover:text-[var(--text)] cursor-pointer"
              >
                {isFullWidth ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (subjects.length > 0) openNewAssessment();
                  else navigate({ to: '/settings', search: { tab: 'subjects', add: '1' } });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[5px] text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--hover)] hover:text-[var(--text)] cursor-pointer"
              >
                <Plus size={14} />
                New
              </button>
            </div>
          </header>

          {/* Main scrollable page */}
          <main className="flex-1 overflow-y-auto" style={{ scrollbarGutter: 'stable' }}>
            {children}
          </main>
        </div>

        <CommandPalette />
        <NewAssessmentDialog />
        <ToastContainer />
      </div>
    </TooltipProvider>
  );
}
