import { useEffect, useState } from 'react';
import { useSearch } from '@tanstack/react-router';
import { open as openDialog, save as saveDialog } from '@tauri-apps/plugin-dialog';
import { revealItemInDir } from '@tauri-apps/plugin-opener';
import {
  Archive,
  BookOpen,
  Building2,
  Database,
  Download,
  FolderOpen,
  Merge,
  Palette,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { Tag } from '@/components/ui/Tag';
import { SubjectsManager } from './SubjectsManager';
import { CsvImportWizard } from './CsvImportWizard';
import { formatBytes } from '@/lib/format';
import { formatIpcError, ipc } from '@/lib/ipc';
import {
  useAppPaths,
  useBackupNow,
  useBackups,
  useCompanies,
  useDeleteCompany,
  useInvalidateApp,
  useMergeCompany,
  useRestoreAssessment,
  useRestoreError,
  useRestoreSubject,
  useRestoreTask,
  useSetSetting,
  useTrash,
  useUpsertCompany,
} from '@/lib/queries';
import { useUiStore, type AppMode, type ThemeMode } from '@/stores/uiStore';

type SettingsSection = 'subjects' | 'companies' | 'appearance' | 'data' | 'trash';

export function SettingsPage() {
  const search = useSearch({ from: '/settings' }) as { tab?: string; add?: string };
  const [section, setSection] = useState<SettingsSection>(
    (search?.tab as SettingsSection) || 'subjects',
  );

  useEffect(() => {
    if (search?.tab && ['subjects', 'companies', 'appearance', 'data', 'trash'].includes(search.tab)) {
      setSection(search.tab as SettingsSection);
    }
  }, [search?.tab]);

  const navItems: { id: SettingsSection; label: string; icon: React.ReactNode }[] = [
    { id: 'subjects', label: 'Subjects', icon: <BookOpen size={15} /> },
    { id: 'companies', label: 'Companies & schools', icon: <Building2 size={15} /> },
    { id: 'appearance', label: 'Appearance', icon: <Palette size={15} /> },
    { id: 'data', label: 'Data & backups', icon: <Database size={15} /> },
    { id: 'trash', label: 'Trash', icon: <Trash2 size={15} /> },
  ];

  return (
    <div className="notion-page full-width max-w-[1100px] mx-auto">
      <h1 className="text-[32px] font-bold tracking-tight mb-6">Settings</h1>

      <div className="flex flex-col md:flex-row gap-8">
        {/* Left settings nav */}
        <nav className="w-full md:w-48 shrink-0 space-y-0.5">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-[5px] text-[13.5px] font-medium cursor-pointer transition-colors ${
                section === item.id
                  ? 'bg-[var(--active)] text-[var(--text)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--hover)] hover:text-[var(--text)]'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        {/* Right content */}
        <div className="flex-1 min-w-0">
          {section === 'subjects' && <SubjectsManager defaultAdd={search?.add === '1'} />}
          {section === 'companies' && <CompaniesSection />}
          {section === 'appearance' && <AppearanceSection />}
          {section === 'data' && <DataSection />}
          {section === 'trash' && <TrashSection />}
        </div>
      </div>
    </div>
  );
}

function CompaniesSection() {
  const { data: companies = [] } = useCompanies();
  const upsertCompany = useUpsertCompany();
  const mergeCompany = useMergeCompany();
  const deleteCompany = useDeleteCompany();

  const [newName, setNewName] = useState('');
  const [mergeFrom, setMergeFrom] = useState('');
  const [mergeInto, setMergeInto] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await upsertCompany.mutateAsync({ id: null, name: newName.trim(), color: 'gray' });
    setNewName('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[18px] font-semibold">Companies &amp; schools</h2>
        <p className="text-[13px] text-[var(--text-secondary)]">
          Manage trial paper companies and SAC schools. Rename, merge duplicates, or add new ones.
        </p>
      </div>

      <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Add company or school (e.g. GWSC, JMSS, Contour)…"
          className="h-8 px-2.5 w-72 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13.5px]"
        />
        <Button type="submit" variant="primary" size="sm">
          <Plus size={13} />
          Add
        </Button>
      </form>

      <div className="border border-[var(--divider)] rounded-[6px] divide-y divide-[var(--divider)]">
        {companies.map((c) => (
          <div key={c.id} className="flex items-center justify-between gap-2 px-3 py-2">
            <div className="flex items-center gap-2">
              <Tag color={c.color}>{c.name}</Tag>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = window.prompt('Rename company:', c.name);
                  if (next && next.trim()) {
                    upsertCompany.mutate({ id: c.id, name: next.trim(), color: c.color });
                  }
                }}
                className="text-[12.5px] text-[var(--text-secondary)] hover:text-[var(--text)] px-1.5 cursor-pointer"
              >
                Rename
              </button>
              <button
                type="button"
                onClick={() => deleteCompany.mutate(c.id)}
                className="p-1 text-[var(--text-tertiary)] hover:text-[var(--danger)] cursor-pointer"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {companies.length >= 2 && (
        <div className="p-3.5 rounded-[6px] border border-[var(--divider)] bg-[var(--bg-sidebar)]/40 flex flex-wrap items-center gap-2 text-[13px]">
          <Merge size={14} className="text-[var(--text-secondary)]" />
          <span>Merge</span>
          <select
            value={mergeFrom}
            onChange={(e) => setMergeFrom(e.target.value)}
            className="h-7 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)]"
          >
            <option value="">Select source…</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <span>into</span>
          <select
            value={mergeInto}
            onChange={(e) => setMergeInto(e.target.value)}
            className="h-7 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)]"
          >
            <option value="">Select target…</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            disabled={!mergeFrom || !mergeInto || mergeFrom === mergeInto}
            onClick={async () => {
              await mergeCompany.mutateAsync({ fromId: mergeFrom, intoId: mergeInto });
              setMergeFrom('');
              setMergeInto('');
            }}
          >
            Merge
          </Button>
        </div>
      )}
    </div>
  );
}

function AppearanceSection() {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const appMode = useUiStore((s) => s.appMode);
  const setAppMode = useUiStore((s) => s.setAppMode);
  const setSetting = useSetSetting();

  const choose = (mode: ThemeMode) => {
    setTheme(mode);
    setSetting.mutate({ key: 'theme', value: mode });
  };

  const chooseAppMode = (mode: AppMode) => {
    setAppMode(mode);
    setSetting.mutate({ key: 'app_mode', value: mode });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <h2 className="text-[18px] font-semibold">Experience mode</h2>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Simple mode focuses on fast logging and score graphs. Advanced mode adds study score estimates, weightings, calibration curves, target scores, and final exam dates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={appMode === 'simple' ? 'primary' : 'secondary'}
            onClick={() => chooseAppMode('simple')}
          >
            Simple
          </Button>
          <Button
            variant={appMode === 'advanced' ? 'primary' : 'secondary'}
            onClick={() => chooseAppMode('advanced')}
          >
            Advanced
          </Button>
        </div>
      </div>

      <div className="space-y-3 pt-4 border-t border-[var(--divider)]">
        <div>
          <h2 className="text-[18px] font-semibold">Theme</h2>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Follows your operating system light/dark mode by default.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(['system', 'light', 'dark'] as ThemeMode[]).map((mode) => (
            <Button
              key={mode}
              variant={theme === mode ? 'primary' : 'secondary'}
              onClick={() => choose(mode)}
            >
              {mode[0].toUpperCase() + mode.slice(1)}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}

function DataSection() {
  const { data: paths } = useAppPaths();
  const { data: backups = [] } = useBackups();
  const backupNow = useBackupNow();
  const invalidateApp = useInvalidateApp();
  const pushToast = useUiStore((s) => s.pushToast);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleExportJson = async () => {
    setErrorMsg(null);
    const dest = await saveDialog({
      defaultPath: 'tracker-backup.zip',
      filters: [{ name: 'Tracker Archive', extensions: ['zip'] }],
    });
    if (!dest) return;
    try {
      await ipc.exportJson(dest);
      setStatusMsg(`Exported full archive to ${dest}`);
    } catch (err) {
      setErrorMsg(formatIpcError(err));
    }
  };

  const handleImportJson = async () => {
    setErrorMsg(null);
    const src = await openDialog({
      multiple: false,
      filters: [{ name: 'Tracker Archive', extensions: ['zip'] }],
    });
    if (!src || typeof src !== 'string') return;
    if (!window.confirm('Importing a JSON archive will replace current local data. Continue?')) {
      return;
    }
    try {
      await ipc.importJson(src);
      invalidateApp();
      setStatusMsg('Archive imported successfully.');
    } catch (err) {
      setErrorMsg(formatIpcError(err));
    }
  };

  const handleExportCsv = async () => {
    setErrorMsg(null);
    const dest = await saveDialog({
      defaultPath: 'tracker-assessments.csv',
      filters: [{ name: 'CSV', extensions: ['csv'] }],
    });
    if (!dest) return;
    try {
      await ipc.exportCsv(dest);
      setStatusMsg(`Exported CSV to ${dest}`);
    } catch (err) {
      setErrorMsg(formatIpcError(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[18px] font-semibold">Data &amp; backups</h2>
        <p className="text-[13px] text-[var(--text-secondary)]">
          All data lives locally in a single SQLite file with automatic daily backups (last 14 kept).
        </p>
      </div>

      {paths && (
        <div className="p-3.5 rounded-[6px] border border-[var(--divider)] flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <div className="min-w-0">
            <div className="font-medium">Data folder</div>
            <div className="text-[var(--text-secondary)] truncate">{paths.app_data_dir}</div>
          </div>
          <Button
            size="sm"
            onClick={() => {
              revealItemInDir(paths.db_path).catch((e) =>
                pushToast({ message: formatIpcError(e) }),
              );
            }}
          >
            <FolderOpen size={13} />
            Reveal in Finder / Explorer
          </Button>
        </div>
      )}

      {/* Export / Import */}
      <div className="flex flex-wrap gap-2">
        <Button onClick={handleExportJson}>
          <Download size={14} />
          Export full archive (.zip)
        </Button>
        <Button onClick={handleImportJson}>
          <Upload size={14} />
          Import archive (.zip)
        </Button>
        <Button onClick={handleExportCsv}>
          <Download size={14} />
          Export CSV
        </Button>
      </div>

      {statusMsg && (
        <div className="p-2.5 rounded-[4px] bg-[var(--success-soft)] text-[var(--success)] text-[13px]">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-2.5 rounded-[4px] bg-[var(--danger-soft)] text-[var(--danger)] text-[13px]">
          {errorMsg}
        </div>
      )}

      <CsvImportWizard />

      {/* Backups */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-semibold">Local snapshots</h3>
          <Button
            size="sm"
            onClick={() => backupNow.mutate()}
            disabled={backupNow.isPending}
          >
            <Archive size={13} />
            {backupNow.isPending ? 'Backing up…' : 'Back up now'}
          </Button>
        </div>

        <div className="border border-[var(--divider)] rounded-[6px] divide-y divide-[var(--divider)]">
          {backups.length === 0 ? (
            <div className="p-4 text-[13px] text-[var(--text-secondary)]">No snapshots yet.</div>
          ) : (
            backups.map((b) => (
              <div
                key={b.name}
                className="flex items-center justify-between px-3 py-2 text-[13px]"
              >
                <div>
                  <span className="font-medium">{b.name}</span>
                  <span className="text-[var(--text-secondary)] ml-2">
                    {formatBytes(b.size_bytes)}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    if (
                      window.confirm(
                        `Restore snapshot "${b.name}"? The app will restart with that database.`,
                      )
                    ) {
                      await ipc.backupRestore(b.name);
                    }
                  }}
                >
                  <RotateCcw size={13} />
                  Restore
                </Button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function TrashSection() {
  const { data: trash } = useTrash();
  const restoreSubject = useRestoreSubject();
  const restoreAssessment = useRestoreAssessment();
  const restoreError = useRestoreError();
  const restoreTask = useRestoreTask();
  const invalidateApp = useInvalidateApp();

  const handleEmpty = async () => {
    if (!window.confirm('Permanently delete everything in Trash? This cannot be undone.')) {
      return;
    }
    await ipc.trashEmpty();
    invalidateApp();
  };

  const isEmpty =
    !trash ||
    (trash.subjects.length === 0 &&
      trash.assessments.length === 0 &&
      trash.errors.length === 0 &&
      trash.tasks.length === 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[18px] font-semibold">Trash</h2>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Restore deleted subjects, assessments, error cards, or tasks, or permanently empty Trash.
          </p>
        </div>
        {!isEmpty && (
          <Button size="sm" variant="danger" onClick={handleEmpty}>
            Empty trash
          </Button>
        )}
      </div>

      {isEmpty ? (
        <div className="p-8 text-center border border-dashed border-[var(--divider)] rounded-[6px] text-[13.5px] text-[var(--text-secondary)]">
          Trash is empty.
        </div>
      ) : (
        <div className="border border-[var(--divider)] rounded-[6px] divide-y divide-[var(--divider)]">
          {trash.subjects.map((g) => (
            <div key={g.subject.id} className="flex items-center justify-between px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <SubjectIcon
                  name={g.subject.icon}
                  size={17}
                  className="shrink-0 text-[var(--text-secondary)]"
                />
                <div>
                  <div className="font-medium text-[14px]">Subject: {g.subject.name}</div>
                  <div className="text-[12px] text-[var(--text-secondary)]">
                    Includes {g.assessments_count} assessments and {g.errors_count} error cards
                  </div>
                </div>
              </div>
              <Button size="sm" onClick={() => restoreSubject.mutate(g.subject.id)}>
                <RotateCcw size={13} />
                Restore all
              </Button>
            </div>
          ))}

          {trash.assessments.map((a) => (
            <div key={a.id} className="flex items-center justify-between px-3.5 py-2.5">
              <div>
                <div className="font-medium text-[14px]">Assessment: {a.title || 'Untitled'}</div>
                <div className="text-[12px] text-[var(--text-secondary)]">{a.subject_name}</div>
              </div>
              <Button size="sm" onClick={() => restoreAssessment.mutate(a.id)}>
                <RotateCcw size={13} />
                Restore
              </Button>
            </div>
          ))}

          {trash.errors.map((e) => (
            <div key={e.id} className="flex items-center justify-between px-3.5 py-2.5">
              <div>
                <div className="font-medium text-[14px]">
                  Error: {e.question_ref || 'Untitled'}
                </div>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  {e.assessment_title}
                </div>
              </div>
              <Button size="sm" onClick={() => restoreError.mutate(e.id)}>
                <RotateCcw size={13} />
                Restore
              </Button>
            </div>
          ))}

          {trash.tasks.map((t) => (
            <div key={t.id} className="flex items-center justify-between px-3.5 py-2.5">
              <div>
                <div className="font-medium text-[14px]">Task: {t.title || 'Untitled'}</div>
              </div>
              <Button size="sm" onClick={() => restoreTask.mutate(t.id)}>
                <RotateCcw size={13} />
                Restore
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
