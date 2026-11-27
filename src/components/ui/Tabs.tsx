import * as TabsPrimitive from '@radix-ui/react-tabs';
import type { ReactNode } from 'react';

export interface TabItem {
  value: string;
  label: string;
  badge?: string | number;
}

interface TabsProps {
  value: string;
  onValueChange: (val: string) => void;
  items: TabItem[];
  children: ReactNode;
}

export function Tabs({ value, onValueChange, items, children }: TabsProps) {
  return (
    <TabsPrimitive.Root value={value} onValueChange={onValueChange}>
      <TabsPrimitive.List className="flex items-center gap-1 border-b border-[var(--divider)] mb-5">
        {items.map((item) => (
          <TabsPrimitive.Trigger
            key={item.value}
            value={item.value}
            className="relative px-3 py-2 text-[13.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--hover)] rounded-t-[4px] data-[state=active]:text-[var(--text)] cursor-pointer transition-colors duration-100 after:content-[''] after:absolute after:left-0 after:right-0 after:bottom-[-1px] after:h-[2px] data-[state=active]:after:bg-[var(--text)]"
          >
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span className="ml-1.5 text-[11.5px] text-[var(--text-secondary)] bg-[var(--hover)] px-1.5 py-0.5 rounded-full">
                {item.badge}
              </span>
            )}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {children}
    </TabsPrimitive.Root>
  );
}

export const TabContent = TabsPrimitive.Content;
