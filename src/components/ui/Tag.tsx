import type { ReactNode } from 'react';
import { tagStyle } from '@/lib/colors';

interface TagProps {
  color?: string;
  variant?: 'filled' | 'outline';
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}

export function Tag({
  color = 'gray',
  variant = 'filled',
  children,
  className = '',
  onClick,
}: TagProps) {
  const style =
    variant === 'outline'
      ? { backgroundColor: 'transparent', color: 'var(--text-secondary)' }
      : tagStyle(color);
  const borderCls = variant === 'outline' ? 'border border-[var(--border-strong)]' : '';

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        style={style}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[12px] font-medium leading-tight max-w-full truncate cursor-pointer hover:opacity-80 transition-opacity duration-100 ${borderCls} ${className}`}
      >
        {children}
      </button>
    );
  }
  return (
    <span
      style={style}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[12px] font-medium leading-tight max-w-full truncate ${borderCls} ${className}`}
    >
      {children}
    </span>
  );
}
