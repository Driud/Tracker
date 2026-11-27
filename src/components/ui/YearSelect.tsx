import { useEffect, useState } from 'react';

export const STANDARD_YEARS: number[] = Array.from(
  { length: 2027 - 2009 + 1 },
  (_, i) => 2027 - i,
);

interface YearSelectProps {
  value: number | null;
  onChange: (year: number | null) => void;
  allowEmpty?: boolean;
  emptyLabel?: string;
  className?: string;
  ariaLabel?: string;
}

export function YearSelect({
  value,
  onChange,
  allowEmpty = false,
  emptyLabel = 'None',
  className = '',
  ariaLabel = 'Paper year',
}: YearSelectProps) {
  const isStandard = value === null || STANDARD_YEARS.includes(value);
  const [customMode, setCustomMode] = useState(!isStandard);
  const [customText, setCustomText] = useState(!isStandard && value !== null ? String(value) : '');

  useEffect(() => {
    if (value !== null && !STANDARD_YEARS.includes(value)) {
      setCustomMode(true);
      setCustomText(String(value));
    } else if (value !== null && STANDARD_YEARS.includes(value)) {
      setCustomMode(false);
    }
  }, [value]);

  if (customMode) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <input
          type="number"
          autoFocus
          value={customText}
          onChange={(e) => {
            const raw = e.target.value;
            setCustomText(raw);
            const parsed = raw.trim() ? parseInt(raw, 10) : null;
            onChange(parsed !== null && !Number.isNaN(parsed) ? parsed : null);
          }}
          placeholder="Year (e.g. 2006)"
          aria-label={ariaLabel}
          className={`w-28 px-2 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13.5px] outline-none focus:border-[var(--accent)] ${className}`}
        />
        <button
          type="button"
          onClick={() => {
            setCustomMode(false);
            setCustomText('');
            if (value !== null && !STANDARD_YEARS.includes(value)) {
              onChange(2025);
            }
          }}
          className="text-[12px] text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer shrink-0"
        >
          List
        </button>
      </div>
    );
  }

  return (
    <select
      aria-label={ariaLabel}
      value={value === null ? '' : String(value)}
      onChange={(e) => {
        const v = e.target.value;
        if (v === '__other__') {
          setCustomMode(true);
          setCustomText('');
          return;
        }
        if (v === '') {
          onChange(null);
          return;
        }
        onChange(parseInt(v, 10));
      }}
      className={`px-2 rounded-[5px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13.5px] cursor-pointer ${className}`}
    >
      {allowEmpty && <option value="">{emptyLabel}</option>}
      {STANDARD_YEARS.map((y) => (
        <option key={y} value={String(y)}>
          {y}
        </option>
      ))}
      <option value="__other__">Other…</option>
    </select>
  );
}
