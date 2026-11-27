import {
  Activity,
  Atom,
  BarChart3,
  Binary,
  BookOpen,
  Brain,
  Briefcase,
  Calculator,
  Code,
  Compass,
  Cpu,
  Dna,
  Drama,
  Feather,
  FileText,
  FlaskConical,
  Folder,
  Globe,
  HeartPulse,
  Landmark,
  Leaf,
  Library,
  MessageSquare,
  Music,
  Palette,
  PenTool,
  Receipt,
  Scale,
  ScrollText,
  Sigma,
  Sprout,
  TrendingUp,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

export const SUBJECT_ICON_MAP = {
  'book-open': BookOpen,
  feather: Feather,
  'message-square': MessageSquare,
  sigma: Sigma,
  calculator: Calculator,
  compass: Compass,
  binary: Binary,
  code: Code,
  cpu: Cpu,
  'flask-conical': FlaskConical,
  atom: Atom,
  dna: Dna,
  brain: Brain,
  leaf: Leaf,
  sprout: Sprout,
  'trending-up': TrendingUp,
  receipt: Receipt,
  briefcase: Briefcase,
  'bar-chart-3': BarChart3,
  landmark: Landmark,
  globe: Globe,
  scale: Scale,
  'scroll-text': ScrollText,
  library: Library,
  activity: Activity,
  'heart-pulse': HeartPulse,
  palette: Palette,
  music: Music,
  drama: Drama,
  'pen-tool': PenTool,
  wrench: Wrench,
  'file-text': FileText,
  folder: Folder,
} satisfies Record<string, LucideIcon>;

export type SubjectIconKey = keyof typeof SUBJECT_ICON_MAP;

export const SUBJECT_ICON_KEYS = Object.keys(SUBJECT_ICON_MAP) as SubjectIconKey[];

export function SubjectIcon({
  name,
  size = 15,
  className = '',
}: {
  name?: string | null;
  size?: number;
  className?: string;
}) {
  const Icon =
    name && name in SUBJECT_ICON_MAP
      ? SUBJECT_ICON_MAP[name as SubjectIconKey]
      : FileText;
  return <Icon size={size} strokeWidth={1.75} className={`shrink-0 ${className}`} />;
}
