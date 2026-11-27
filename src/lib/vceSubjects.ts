import type { NotionColor } from './colors';
import type { ComponentInput } from './ipc';

export type VceCategory =
  | 'English'
  | 'Mathematics'
  | 'Science'
  | 'Business & Economics'
  | 'Humanities'
  | 'Health & PE'
  | 'The Arts'
  | 'Technologies'
  | 'Languages'
  | 'Cross-Disciplinary';

export interface VceSubjectSpec {
  id: string;
  name: string;
  shortName: string;
  category: VceCategory;
  icon: string;
  color: NotionColor;
  components: ComponentInput[];
}

function exam(
  name: string,
  maxMarks: number,
  weightPct: number,
  durationMin?: number,
  readingMin = 15,
): ComponentInput {
  return {
    id: null,
    kind: 'exam',
    name,
    max_marks: maxMarks,
    weight_pct: weightPct,
    duration_min: durationMin ?? null,
    reading_min: readingMin,
    exam_date: null,
    override_pct: null,
  };
}

function sac(name: string, weightPct: number): ComponentInput {
  return {
    id: null,
    kind: 'sac',
    name,
    max_marks: null,
    weight_pct: weightPct,
    duration_min: null,
    reading_min: null,
    exam_date: null,
    override_pct: null,
  };
}

function stdSingleExam(
  id: string,
  name: string,
  shortName: string,
  category: VceCategory,
  icon: string,
  color: NotionColor,
  maxMarks: number,
  examWeight = 50,
  u3Weight = 25,
  u4Weight = 25,
  durationMin = 120,
): VceSubjectSpec {
  return {
    id,
    name,
    shortName,
    category,
    icon,
    color,
    components: [
      exam('Exam', maxMarks, examWeight, durationMin),
      sac('Unit 3 SACs', u3Weight),
      sac('Unit 4 SACs', u4Weight),
    ],
  };
}

function stdLanguage(
  id: string,
  name: string,
  shortName: string,
  icon = 'globe',
): VceSubjectSpec {
  return {
    id,
    name,
    shortName,
    category: 'Languages',
    icon,
    color: 'gray',
    components: [
      exam('Written Exam', 75, 37.5, 120),
      exam('Oral Exam', 40, 12.5, 15, 0),
      sac('Unit 3 SACs', 25),
      sac('Unit 4 SACs', 25),
    ],
  };
}

export const VCE_CATEGORIES: VceCategory[] = [
  'English',
  'Mathematics',
  'Science',
  'Business & Economics',
  'Humanities',
  'Health & PE',
  'The Arts',
  'Technologies',
  'Languages',
  'Cross-Disciplinary',
];

export const VCE_SUBJECTS: VceSubjectSpec[] = [
  // English
  stdSingleExam('eng', 'English', 'Eng', 'English', 'book-open', 'gray', 60, 50, 25, 25, 180),
  stdSingleExam('eal', 'English as an Additional Language (EAL)', 'EAL', 'English', 'book-open', 'gray', 60, 50, 25, 25, 180),
  stdSingleExam('englang', 'English Language', 'EngLang', 'English', 'message-square', 'gray', 75, 50, 25, 25, 120),
  stdSingleExam('lit', 'Literature', 'Lit', 'English', 'feather', 'gray', 40, 50, 25, 25, 120),
  stdSingleExam('foundeng', 'Foundation English', 'FoundEng', 'English', 'file-text', 'gray', 60, 50, 25, 25, 120),
  stdSingleExam('bridgeeal', 'Bridging EAL', 'Bridging', 'English', 'file-text', 'gray', 60, 50, 25, 25, 120),

  // Mathematics
  {
    id: 'spec',
    name: 'Specialist Mathematics',
    shortName: 'Spec',
    category: 'Mathematics',
    icon: 'sigma',
    color: 'gray',
    components: [
      exam('Exam 1 (Tech-free)', 40, 22, 60),
      exam('Exam 2 (Tech-active)', 80, 44, 120),
      sac('Unit 3 SACs', 20),
      sac('Unit 4 SACs', 14),
    ],
  },
  {
    id: 'methods',
    name: 'Mathematical Methods',
    shortName: 'Methods',
    category: 'Mathematics',
    icon: 'compass',
    color: 'gray',
    components: [
      exam('Exam 1 (Tech-free)', 40, 20, 60),
      exam('Exam 2 (Tech-active)', 80, 40, 120),
      sac('Unit 3 SACs', 20),
      sac('Unit 4 SACs', 20),
    ],
  },
  {
    id: 'genmaths',
    name: 'General Mathematics',
    shortName: 'GenMath',
    category: 'Mathematics',
    icon: 'bar-chart-3',
    color: 'gray',
    components: [
      exam('Exam 1 (Multiple choice)', 40, 30, 90),
      exam('Exam 2 (Written)', 60, 30, 90),
      sac('Unit 3 SACs', 24),
      sac('Unit 4 SACs', 16),
    ],
  },
  stdSingleExam('foundmaths', 'Foundation Mathematics', 'FoundMath', 'Mathematics', 'calculator', 'gray', 60, 40, 30, 30, 120),

  // Science
  stdSingleExam('chem', 'Chemistry', 'Chem', 'Science', 'flask-conical', 'gray', 120, 50, 20, 30, 150),
  stdSingleExam('phys', 'Physics', 'Phys', 'Science', 'atom', 'gray', 120, 50, 20, 30, 150),
  stdSingleExam('bio', 'Biology', 'Bio', 'Science', 'dna', 'gray', 120, 50, 20, 30, 150),
  stdSingleExam('psych', 'Psychology', 'Psych', 'Science', 'brain', 'gray', 120, 50, 20, 30, 150),
  stdSingleExam('envsci', 'Environmental Science', 'EnvSci', 'Science', 'leaf', 'gray', 120, 50, 20, 30, 120),
  stdSingleExam('aghort', 'Agricultural & Horticultural Studies', 'AgHort', 'Science', 'sprout', 'gray', 100, 40, 30, 30, 120),

  // Business & Economics
  stdSingleExam('busman', 'Business Management', 'BusMan', 'Business & Economics', 'trending-up', 'gray', 75, 50, 25, 25, 120),
  stdSingleExam('acc', 'Accounting', 'Acc', 'Business & Economics', 'receipt', 'gray', 100, 50, 25, 25, 120),
  stdSingleExam('econ', 'Economics', 'Econ', 'Business & Economics', 'bar-chart-3', 'gray', 80, 50, 25, 25, 120),
  stdSingleExam('legal', 'Legal Studies', 'Legal', 'Business & Economics', 'scale', 'gray', 80, 50, 25, 25, 120),
  stdSingleExam('indus', 'Industry & Enterprise', 'IndEnt', 'Business & Economics', 'briefcase', 'gray', 80, 40, 30, 30, 120),

  // Humanities
  stdSingleExam('histrev', 'History: Revolutions', 'Revs', 'Humanities', 'landmark', 'gray', 100, 50, 25, 25, 120),
  stdSingleExam('histanc', 'History: Ancient History', 'Ancient', 'Humanities', 'landmark', 'gray', 100, 50, 25, 25, 120),
  stdSingleExam('histaus', 'History: Australian History', 'AusHist', 'Humanities', 'landmark', 'gray', 100, 50, 25, 25, 120),
  stdSingleExam('geog', 'Geography', 'Geog', 'Humanities', 'globe', 'gray', 100, 50, 25, 25, 120),
  stdSingleExam('politics', 'Australian & Global Politics', 'Politics', 'Humanities', 'landmark', 'gray', 80, 50, 25, 25, 120),
  stdSingleExam('phil', 'Philosophy', 'Phil', 'Humanities', 'brain', 'gray', 60, 50, 25, 25, 120),
  stdSingleExam('classics', 'Classical Studies', 'Classics', 'Humanities', 'scroll-text', 'gray', 60, 50, 25, 25, 120),
  stdSingleExam('religion', 'Religion & Society', 'RelSoc', 'Humanities', 'book-open', 'gray', 80, 50, 25, 25, 120),
  stdSingleExam('sociology', 'Sociology', 'Soc', 'Humanities', 'library', 'gray', 80, 50, 25, 25, 120),
  stdSingleExam('texts', 'Texts & Traditions', 'Texts', 'Humanities', 'library', 'gray', 60, 50, 25, 25, 120),

  // Health & PE
  stdSingleExam('pe', 'Physical Education', 'PE', 'Health & PE', 'activity', 'gray', 120, 50, 20, 30, 120),
  stdSingleExam('hhd', 'Health & Human Development', 'HHD', 'Health & PE', 'heart-pulse', 'gray', 90, 50, 25, 25, 120),
  stdSingleExam('oes', 'Outdoor & Environmental Studies', 'OES', 'Health & PE', 'leaf', 'gray', 90, 50, 25, 25, 120),

  // The Arts
  {
    id: 'vcd',
    name: 'Visual Communication Design',
    shortName: 'VCD',
    category: 'The Arts',
    icon: 'pen-tool',
    color: 'gray',
    components: [
      exam('Exam', 80, 30, 90),
      sac('Unit 3 SACs', 20),
      sac('SAT (Portfolio)', 50),
    ],
  },
  {
    id: 'media',
    name: 'Media',
    shortName: 'Media',
    category: 'The Arts',
    icon: 'pen-tool',
    color: 'gray',
    components: [
      exam('Exam', 70, 40, 120),
      sac('Unit 3/4 SACs', 20),
      sac('SAT (Media Product)', 40),
    ],
  },
  {
    id: 'artcp',
    name: 'Art Creative Practice',
    shortName: 'ArtCP',
    category: 'The Arts',
    icon: 'palette',
    color: 'gray',
    components: [
      exam('Exam', 70, 30, 90),
      sac('Unit 3/4 SACs', 10),
      sac('SAT (Portfolio)', 60),
    ],
  },
  {
    id: 'artme',
    name: 'Art Making & Exhibiting',
    shortName: 'ArtME',
    category: 'The Arts',
    icon: 'palette',
    color: 'gray',
    components: [
      exam('Exam', 70, 30, 90),
      sac('Unit 3/4 SACs', 10),
      sac('SAT (Exhibition)', 60),
    ],
  },
  {
    id: 'drama',
    name: 'Drama',
    shortName: 'Drama',
    category: 'The Arts',
    icon: 'drama',
    color: 'gray',
    components: [
      exam('Written Exam', 60, 25, 90),
      exam('Solo Performance', 40, 35, 10, 0),
      sac('Unit 3/4 SACs', 40),
    ],
  },
  {
    id: 'theatre',
    name: 'Theatre Studies',
    shortName: 'Theatre',
    category: 'The Arts',
    icon: 'drama',
    color: 'gray',
    components: [
      exam('Written Exam', 60, 25, 90),
      exam('Monologue Exam', 40, 25, 10, 0),
      sac('Unit 3/4 SACs', 50),
    ],
  },
  {
    id: 'dance',
    name: 'Dance',
    shortName: 'Dance',
    category: 'The Arts',
    icon: 'activity',
    color: 'gray',
    components: [
      exam('Written Exam', 80, 25, 90),
      exam('Performance Exam', 100, 50, 20, 0),
      sac('Unit 3/4 SACs', 25),
    ],
  },
  {
    id: 'musiccp',
    name: 'Music Contemporary Performance',
    shortName: 'MusicCP',
    category: 'The Arts',
    icon: 'music',
    color: 'gray',
    components: [
      exam('Written Exam', 50, 20, 90),
      exam('Performance Exam', 100, 50, 20, 0),
      sac('Unit 3/4 SACs', 30),
    ],
  },
  {
    id: 'musicrp',
    name: 'Music Repertoire Performance',
    shortName: 'MusicRP',
    category: 'The Arts',
    icon: 'music',
    color: 'gray',
    components: [
      exam('Written Exam', 50, 20, 90),
      exam('Performance Exam', 100, 50, 20, 0),
      sac('Unit 3/4 SACs', 30),
    ],
  },
  stdSingleExam('musicinq', 'Music Inquiry', 'MusicInq', 'The Arts', 'music', 'gray', 50, 25, 37.5, 37.5, 90),
  stdSingleExam('musiccomp', 'Music Composition', 'MusicComp', 'The Arts', 'music', 'gray', 50, 25, 37.5, 37.5, 90),

  // Technologies
  stdSingleExam('algo', 'Algorithmics (HESS)', 'Algo', 'Technologies', 'code', 'gray', 120, 60, 20, 20, 120),
  {
    id: 'softdev',
    name: 'Applied Computing: Software Development',
    shortName: 'SoftDev',
    category: 'Technologies',
    icon: 'code',
    color: 'gray',
    components: [
      exam('Exam', 100, 50, 120),
      sac('Unit 3 SACs', 20),
      sac('SAT (Software Project)', 30),
    ],
  },
  {
    id: 'data',
    name: 'Applied Computing: Data Analytics',
    shortName: 'Data',
    category: 'Technologies',
    icon: 'bar-chart-3',
    color: 'gray',
    components: [
      exam('Exam', 100, 50, 120),
      sac('Unit 3/4 SACs', 20),
      sac('SAT (Infographic)', 30),
    ],
  },
  stdSingleExam('food', 'Food Studies', 'Food', 'Technologies', 'leaf', 'gray', 100, 40, 30, 30, 90),
  {
    id: 'pdt',
    name: 'Product Design & Technologies',
    shortName: 'PDT',
    category: 'Technologies',
    icon: 'wrench',
    color: 'gray',
    components: [
      exam('Exam', 80, 30, 90),
      sac('Unit 3 SACs', 20),
      sac('SAT (Product)', 50),
    ],
  },
  {
    id: 'syseng',
    name: 'Systems Engineering',
    shortName: 'SysEng',
    category: 'Technologies',
    icon: 'cpu',
    color: 'gray',
    components: [
      exam('Exam', 100, 30, 90),
      sac('Unit 3 SACs', 20),
      sac('SAT (System)', 50),
    ],
  },

  // Languages
  stdLanguage('french', 'French', 'French', 'globe'),
  stdLanguage('german', 'German', 'German', 'globe'),
  stdLanguage('italian', 'Italian', 'Italian', 'globe'),
  stdLanguage('japanese_sl', 'Japanese Second Language', 'Jap SL', 'globe'),
  stdSingleExam('japanese_fl', 'Japanese First Language', 'Jap FL', 'Languages', 'globe', 'gray', 75, 50, 25, 25, 120),
  stdLanguage('chinese_sl', 'Chinese Second Language', 'Chin SL', 'globe'),
  stdLanguage('chinese_sla', 'Chinese Second Language Advanced', 'Chin SLA', 'globe'),
  stdSingleExam('chinese_fl', 'Chinese First Language', 'Chin FL', 'Languages', 'globe', 'gray', 75, 50, 25, 25, 120),
  stdLanguage('indonesian', 'Indonesian Second Language', 'Indo', 'globe'),
  stdLanguage('spanish', 'Spanish', 'Spanish', 'globe'),
  stdLanguage('korean_sl', 'Korean Second Language', 'Kor SL', 'globe'),
  stdLanguage('vietnamese_sl', 'Vietnamese Second Language', 'Viet SL', 'globe'),
  stdLanguage('greek', 'Modern Greek', 'Greek', 'globe'),
  stdLanguage('arabic', 'Arabic', 'Arabic', 'globe'),
  stdLanguage('hindi', 'Hindi', 'Hindi', 'globe'),
  stdLanguage('hebrew', 'Hebrew', 'Hebrew', 'globe'),
  stdLanguage('russian', 'Russian', 'Russian', 'globe'),
  stdSingleExam('latin', 'Latin', 'Latin', 'Languages', 'landmark', 'gray', 100, 50, 25, 25, 120),
  stdSingleExam('classgreek', 'Classical Greek', 'ClassGrk', 'Languages', 'landmark', 'gray', 100, 50, 25, 25, 120),

  // Cross-Disciplinary
  {
    id: 'extinv',
    name: 'Extended Investigation',
    shortName: 'ExtInv',
    category: 'Cross-Disciplinary',
    icon: 'flask-conical',
    color: 'gray',
    components: [
      exam('Critical Thinking Test', 40, 20, 90),
      exam('Externally Assessed Task (Report & Oral)', 60, 50, 0, 0),
      sac('Unit 3/4 SACs', 30),
    ],
  },
];

export function formatPapersSummary(spec: VceSubjectSpec): string {
  const exams = spec.components.filter((c) => c.kind === 'exam' && c.max_marks !== null);
  if (exams.length === 0) return 'SAC only';
  if (exams.length === 1) return `Exam /${exams[0].max_marks}`;
  return exams.map((e) => `/${e.max_marks}`).join(' + ');
}
