export function formatPct(pct: number | null | undefined, decimals = 1): string {
  if (pct === null || pct === undefined || Number.isNaN(pct)) return '—';
  return `${pct.toFixed(decimals)}%`;
}

export function formatMarks(marks: number | null | undefined, max: number): string {
  const maxStr = Number.isInteger(max) ? String(max) : max.toFixed(1);
  if (marks === null || marks === undefined) return `—/${maxStr}`;
  const mStr = Number.isInteger(marks) ? String(marks) : marks.toFixed(1);
  return `${mStr}/${maxStr}`;
}

export function formatAssessmentType(type: string): string {
  switch (type) {
    case 'practice_exam':
      return 'Practice Exam';
    case 'practice_sac':
      return 'Practice SAC';
    case 'real_sac':
      return 'Real SAC';
    default:
      return type;
  }
}

export function typeBadgeColor(type: string): string {
  switch (type) {
    case 'practice_exam':
      return 'blue';
    case 'practice_sac':
      return 'purple';
    case 'real_sac':
      return 'orange';
    default:
      return 'gray';
  }
}

export function statusBadgeColor(status: string): string {
  switch (status) {
    case 'planned':
      return 'gray';
    case 'in_progress':
      return 'yellow';
    case 'completed':
      return 'green';
    case 'open':
      return 'red';
    case 'reviewing':
      return 'yellow';
    case 'resolved':
      return 'green';
    default:
      return 'gray';
  }
}

export function formatStatus(status: string): string {
  switch (status) {
    case 'planned':
      return 'Planned';
    case 'in_progress':
      return 'In progress';
    case 'completed':
      return 'Completed';
    case 'open':
      return 'Open';
    case 'reviewing':
      return 'Reviewing';
    case 'resolved':
      return 'Resolved';
    default:
      return status;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
