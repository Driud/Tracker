import { create } from 'zustand';

export type ThemeMode = 'system' | 'light' | 'dark';
export type AppMode = 'simple' | 'advanced';

export interface ToastItem {
  id: string;
  message: string;
  undoLabel?: string;
  onUndo?: () => void | Promise<void>;
}

interface UiState {
  sidebarCollapsed: boolean;
  theme: ThemeMode;
  appMode: AppMode;
  fullWidthPages: Record<string, boolean>;
  commandPaletteOpen: boolean;
  newAssessmentOpen: boolean;
  newAssessmentDefaultStatus: 'completed' | 'planned';
  newAssessmentDefaultDate: string | null;
  newAssessmentDefaultSubjectId: string | null;
  toasts: ToastItem[];
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setTheme: (theme: ThemeMode) => void;
  setAppMode: (mode: AppMode) => void;
  toggleFullWidth: (key: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  openNewAssessment: (opts?: {
    status?: 'completed' | 'planned';
    date?: string | null;
    subjectId?: string | null;
  }) => void;
  closeNewAssessment: () => void;
  pushToast: (toast: Omit<ToastItem, 'id'>, durationMs?: number) => void;
  dismissToast: (id: string) => void;
}

export const useUiStore = create<UiState>((set, get) => ({
  sidebarCollapsed: false,
  theme: 'system',
  appMode: 'simple',
  fullWidthPages: {},
  commandPaletteOpen: false,
  newAssessmentOpen: false,
  newAssessmentDefaultStatus: 'completed',
  newAssessmentDefaultDate: null,
  newAssessmentDefaultSubjectId: null,
  toasts: [],

  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  setTheme: (theme) => set({ theme }),
  setAppMode: (appMode) => set({ appMode }),
  toggleFullWidth: (key) =>
    set((s) => ({
      fullWidthPages: { ...s.fullWidthPages, [key]: !s.fullWidthPages[key] },
    })),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  openNewAssessment: (opts) =>
    set({
      newAssessmentOpen: true,
      newAssessmentDefaultStatus: opts?.status ?? 'completed',
      newAssessmentDefaultDate: opts?.date ?? null,
      newAssessmentDefaultSubjectId: opts?.subjectId ?? null,
    }),
  closeNewAssessment: () =>
    set({
      newAssessmentOpen: false,
      newAssessmentDefaultDate: null,
      newAssessmentDefaultSubjectId: null,
    }),
  pushToast: (toast, durationMs = 6000) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    if (durationMs > 0) {
      setTimeout(() => {
        get().dismissToast(id);
      }, durationMs);
    }
  },
  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
