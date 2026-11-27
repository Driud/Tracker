import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 border border-dashed border-[var(--divider)] rounded-[8px]">
      {icon && <div className="mb-3 text-[var(--text-tertiary)]">{icon}</div>}
      <h3 className="text-[15px] font-semibold text-[var(--text)] mb-1">{title}</h3>
      <p className="text-[13.5px] text-[var(--text-secondary)] max-w-[380px] mb-4">{description}</p>
      {action}
    </div>
  );
}
