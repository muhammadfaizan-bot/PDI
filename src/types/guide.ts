import type { Timestamp } from 'firebase/firestore';

export const AUTHORIZED_ADMIN_EMAIL = 'muhammad.faizan@laam.pk';

export const FIELD_LIMITS = {
  headingMax: 140,
  subtitleMax: 400,
  policyNoteMax: 500,
  titleMax: 160,
  descriptionMax: 3000,
  additionalNotesMax: 1000,
  screenshotUrlMax: 750000,
  screenshotAltMax: 200,
  maxOrder: 500,
  idRegex: /^[a-zA-Z0-9_-]+$/,
} as const;

export type StepStatus = 'published' | 'draft';

export interface ReturnStep {
  id: string;
  order: number;
  title: string;
  description: string;
  additionalNotes?: string;
  screenshotUrl?: string;
  screenshotAlt?: string;
  screenshotWidth?: number;
  screenshotHeight?: number;
  screenshotSizeKb?: number;
  status: StepStatus;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ReturnStepInput {
  title: string;
  description: string;
  additionalNotes: string;
  screenshotUrl: string;
  screenshotAlt: string;
  screenshotWidth: number;
  screenshotHeight: number;
  screenshotSizeKb: number;
  status: StepStatus;
}

export interface GuideSettings {
  guidePublished: boolean;
  heading: string;
  subtitle: string;
  policyNote?: string;
  updatedBy?: string;
  updatedAt?: Timestamp | null;
}

export const DEFAULT_GUIDE_SETTINGS: GuideSettings = {
  guidePublished: true,
  heading: 'How to Return or Raise an Issue in the LAAM App',
  subtitle:
    'Follow these same step-by-step instructions in the LAAM app to return a local order or raise an issue for an international order.',
  policyNote:
    'Local orders are processed for return, while international orders are compensated according to the nature of the issue.',
};
