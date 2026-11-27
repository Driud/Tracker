import { useMemo } from 'react';
import type { SettingEntry, Task } from '@/lib/ipc';
import { useSetSetting, useSettings } from '@/lib/queries';

export interface UrgencyOption {
  id: string;
  label: string;
  color: string;
}

export const DEFAULT_URGENCIES: UrgencyOption[] = [
  { id: 'low', label: 'Low', color: '#6B7280' },
  { id: 'medium', label: 'Medium', color: '#2563EB' },
  { id: 'high', label: 'High', color: '#D97706' },
  { id: 'urgent', label: 'Urgent', color: '#DC2626' },
];

export const URGENCY_SWATCHES = [
  '#6B7280',
  '#2563EB',
  '#059669',
  '#D97706',
  '#EA580C',
  '#DC2626',
  '#9333EA',
  '#DB2777',
] as const;

export function parseUrgencies(settings: SettingEntry[]): UrgencyOption[] {
  const raw = settings.find((s) => s.key === 'task_urgencies')?.value;
  if (!raw) return DEFAULT_URGENCIES;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_URGENCIES;
    const valid = parsed.filter(
      (item): item is UrgencyOption =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as UrgencyOption).id === 'string' &&
        typeof (item as UrgencyOption).label === 'string' &&
        typeof (item as UrgencyOption).color === 'string' &&
        (item as UrgencyOption).id.trim().length > 0 &&
        (item as UrgencyOption).label.trim().length > 0,
    );
    return valid.length > 0 ? valid : DEFAULT_URGENCIES;
  } catch {
    return DEFAULT_URGENCIES;
  }
}

export function resolveTaskUrgency(
  task: Pick<Task, 'urgency' | 'urgency_color'>,
  urgencies: UrgencyOption[],
): { id: string; label: string; color: string } | null {
  if (!task.urgency) return null;
  const preset = urgencies.find(
    (u) => u.id === task.urgency || u.label.toLowerCase() === task.urgency?.toLowerCase(),
  );
  const label = preset?.label ?? task.urgency;
  const color = task.urgency_color || preset?.color || '#6B7280';
  return { id: preset?.id ?? task.urgency, label, color };
}

export function urgencyBadgeStyle(hex: string): {
  backgroundColor: string;
  borderColor: string;
  color: string;
} {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#6B7280';
  return {
    backgroundColor: `${clean}18`,
    borderColor: `${clean}45`,
    color: clean,
  };
}

export function useUrgencies() {
  const { data: settings = [] } = useSettings();
  const setSetting = useSetSetting();

  const urgencies = useMemo(() => parseUrgencies(settings), [settings]);

  const saveUrgencies = (next: UrgencyOption[]) =>
    setSetting.mutateAsync({
      key: 'task_urgencies',
      value: JSON.stringify(next),
    });

  return { urgencies, saveUrgencies, isSaving: setSetting.isPending };
}
