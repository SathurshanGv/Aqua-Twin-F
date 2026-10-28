export type MilestoneStatus = 'done' | 'pending' | 'upcoming';

export interface Milestone {
  title: string;
  detail: string;
  date: string;
  marks: number;
  status: MilestoneStatus;
}

export const MILESTONES: Milestone[] = [
  {
    title: 'Project Proposal',
    detail: 'Proposal presentation and report submission covering research conceptualization, problem statement and the project charter.',
    date: 'Jul 2025', marks: 12, status: 'done',
  },
  {
    title: 'Progress Presentation 1',
    detail: '50% progress: foundational architecture, initial datasets and preliminary model results across all modules.',
    date: 'Jan 2026', marks: 15, status: 'done',
  },
  {
    title: 'Progress Presentation 2',
    detail: '90% progress: near-complete integration, final model evaluations, edge deployment and integration tests.',
    date: 'Mar 2026', marks: 18, status: 'done',
  },
  {
    title: 'Demonstration',
    detail: 'Research poster and live demonstration of real-time sensing, validation and the mobile twin on live pond readings.',
    date: 'TBD', marks: 10, status: 'pending',
  },
  {
    title: 'Final Assessment',
    detail: 'Final research report, system documentation, codebase submission and final presentation.',
    date: 'May 2026', marks: 10, status: 'upcoming',
  },
  {
    title: 'Viva Voce',
    detail: 'Commercialization video, user testing and oral defense with external evaluators.',
    date: 'May 2026', marks: 15, status: 'upcoming',
  },
];

export type FileKind = 'PDF' | 'DOCX' | 'PPTX';

export interface Resource {
  name: string;
  kind: FileKind;
  // Leave href empty to show the item as pending. For slides, paste a
  // Google Drive / Slides share URL (the .pptx files are too large to ship).
  href?: string;
}

export const DOCUMENTS: Resource[] = [
  { name: 'Proposal Document', kind: 'PDF', href: '/docs/Proposal.pdf' },
  { name: 'Check List', kind: 'DOCX', href: '/docs/CheckList.docx' },
  { name: 'Project Documentation', kind: 'DOCX', href: '/docs/Aqua_Twin_Documentation.docx' },
  { name: 'System Data Flow', kind: 'DOCX', href: '/docs/AquaTwin_DataFlow.docx' },
  { name: 'Individual Report — Vithusan J', kind: 'DOCX', href: '/docs/Thesis_Vithusan_J.docx' },
  { name: 'Individual Report — Nithusan', kind: 'DOCX', href: '/docs/Thesis_Nithusan.docx' },
  { name: 'Individual Report — Sathurshan V', kind: 'DOCX', href: '/docs/Thesis_Sathurshan_V.docx' },
  { name: 'Final Report', kind: 'PDF' },
  { name: 'Research Paper', kind: 'PDF' },
];

export const PRESENTATIONS: Resource[] = [
  { name: 'Proposal Presentation', kind: 'PPTX' },
  { name: 'Progress Presentation 1', kind: 'PPTX' },
  { name: 'Progress Presentation 2', kind: 'PPTX' },
  { name: 'Final Presentation', kind: 'PPTX' },
];

export interface Person {
  name: string;
  role: string;
  focus?: string[];
  subsystem?: 'Aquavolt' | 'Aqua Twin';
  email?: string;
}

// Replace with the real supervisor names and emails.
export const SUPERVISORS: Person[] = [
  { name: 'Supervisor', role: 'Academic Supervisor · Faculty of Computing' },
  { name: 'Co-Supervisor', role: 'Co-Supervisor · Faculty of Computing' },
];

export const MEMBERS: Person[] = [
  {
    name: 'Vithusan J', role: 'Research Team Member', subsystem: 'Aquavolt',
    focus: ['ESP32 sensor edge + firmware', 'Virtual dissolved-oxygen ML', 'Mud-crab data sourcing'],
  },
  {
    name: 'Nithusan', role: 'Research Team Member', subsystem: 'Aquavolt',
    focus: ['10-gate validation gateway', 'ML realism classifiers', 'Resilient ingestion'],
  },
  {
    name: 'Sathurshan V', role: 'Research Team Member', subsystem: 'Aqua Twin',
    focus: ['Digital-twin backend', 'Station + scenario models', 'Expo mobile app'],
  },
];
