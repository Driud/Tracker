import { useState } from 'react';
import { Popover } from './Popover';
import { SUBJECT_ICON_KEYS, SubjectIcon } from './SubjectIcon';

interface IconPickerProps {
  value: string | null | undefined;
  onChange: (iconKey: string) => void;
  size?: 'sm' | 'lg';
}

export function IconPicker({ value, onChange, size = 'sm' }: IconPickerProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button
          type="button"
          title="Pick icon"
          aria-label="Pick subject icon"
          className={`inline-flex items-center justify-center rounded-[6px] hover:bg-[var(--hover)] text-[var(--text)] cursor-pointer border border-[var(--border-strong)] ${
            size === 'lg' ? 'w-11 h-11' : 'w-8 h-8'
          }`}
        >
          <SubjectIcon name={value} size={size === 'lg' ? 20 : 15} />
        </button>
      }
    >
      <div className="grid grid-cols-6 gap-1 p-1 w-[228px]">
        {SUBJECT_ICON_KEYS.map((key) => {
          const active = value === key;
          return (
            <button
              key={key}
              type="button"
              title={key}
              aria-label={key}
              onClick={() => {
                onChange(key);
                setOpen(false);
              }}
              className={`h-8 w-8 flex items-center justify-center rounded-[4px] cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--hover)] hover:text-[var(--text)]'
              }`}
            >
              <SubjectIcon name={key} size={16} />
            </button>
          );
        })}
      </div>
    </Popover>
  );
}
