import * as ContextMenuPrimitive from '@radix-ui/react-context-menu';
import type { ReactNode } from 'react';

export function ContextMenu({
  children,
  items,
}: {
  children: ReactNode;
  items: ReactNode;
}) {
  return (
    <ContextMenuPrimitive.Root>
      <ContextMenuPrimitive.Trigger asChild>{children}</ContextMenuPrimitive.Trigger>
      <ContextMenuPrimitive.Portal>
        <ContextMenuPrimitive.Content
          className="z-50 min-w-[170px] rounded-[6px] bg-[var(--bg-elevated)] p-1 text-[var(--text)] focus:outline-none"
          style={{ boxShadow: 'var(--shadow-popover)' }}
        >
          {items}
        </ContextMenuPrimitive.Content>
      </ContextMenuPrimitive.Portal>
    </ContextMenuPrimitive.Root>
  );
}

export function ContextMenuItem({
  children,
  onSelect,
  danger = false,
}: {
  children: ReactNode;
  onSelect: () => void;
  danger?: boolean;
}) {
  return (
    <ContextMenuPrimitive.Item
      onSelect={onSelect}
      className={`flex items-center gap-2 px-2.5 py-1.5 text-[13.5px] rounded-[4px] cursor-pointer outline-none select-none data-[highlighted]:bg-[var(--hover)] ${
        danger ? 'text-[var(--danger)]' : 'text-[var(--text)]'
      }`}
    >
      {children}
    </ContextMenuPrimitive.Item>
  );
}
