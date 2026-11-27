export const NOTION_COLORS = [
  'gray',
  'brown',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'red',
] as const;

export type NotionColor = (typeof NOTION_COLORS)[number];

export function isNotionColor(c: string): c is NotionColor {
  return (NOTION_COLORS as readonly string[]).includes(c);
}

export function tagStyle(_color?: string): { backgroundColor: string; color: string } {
  return {
    backgroundColor: 'var(--tag-bg)',
    color: 'var(--tag-fg)',
  };
}

export const COLOR_SWATCHES: Record<NotionColor, string> = {
  gray: '#555555',
  brown: '#555555',
  orange: '#555555',
  yellow: '#555555',
  green: '#555555',
  blue: '#555555',
  purple: '#555555',
  pink: '#555555',
  red: '#555555',
};
