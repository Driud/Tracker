import { forwardRef, type ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const variantClasses: Record<Variant, string> = {
  primary:
    'bg-[var(--accent)] text-[var(--accent-fg)] hover:opacity-90 active:opacity-80 border border-transparent',
  secondary:
    'bg-transparent text-[var(--text)] border border-[var(--border-strong)] hover:bg-[var(--hover)]',
  ghost:
    'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--hover)] border border-transparent',
  danger:
    'bg-transparent text-[var(--text)] border border-[var(--border-strong)] hover:bg-[var(--active)]',
};

const sizeClasses: Record<Size, string> = {
  sm: 'h-7 px-2.5 text-[13px] rounded-[5px]',
  md: 'h-8 px-3 text-[13.5px] rounded-[6px]',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', className = '', type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 font-medium transition-colors duration-100 disabled:opacity-45 disabled:pointer-events-none cursor-pointer select-none ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...rest}
    />
  );
});
