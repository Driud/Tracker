import type { ReactNode } from 'react';

interface PropertyRowProps {
  icon?: ReactNode;
  label: string;
  children: ReactNode;
}

export function PropertyRow({ icon, label, children }: PropertyRowProps) {
  return (
    <div className="flex items-center min-h-[34px] py-0.5 text-[14px]">
      <div className="w-[155px] shrink-0 flex items-center gap-2 text-[var(--text-secondary)] pr-3 select-none">
        {icon && <span className="text-[var(--text-tertiary)] shrink-0">{icon}</span>}
        <span className="truncate text-[13.5px]">{label}</span>
      </div>
      <div className="flex-1 min-w-0 flex items-center">{children}</div>
    </div>
  );
}
