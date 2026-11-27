import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AUTHORIZED_ADMIN_EMAIL,
  DEFAULT_GUIDE_SETTINGS,
  FIELD_LIMITS,
  type GuideSettings,
  type ReturnStep,
  type ReturnStepInput,
  type StepStatus,
} from '../types/guide';
import { generateStarterScreenMockup } from '../utils/imageOptimizer';

function clampString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function generateStepId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `step_${Date.now()}_${rand}`;
}

export function isAuthorizedAdminUser(user: User | null): boolean {
  if (!user || !user.emailVerified) {
    return false;
  }
  return user.email?.toLowerCase() === AUTHORIZED_ADMIN_EMAIL.toLowerCase();
}

export function subscribeGuideSettings(
  onData: (settings: GuideSettings) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'guideSettings/main';
  return onSnapshot(
    doc(db, 'guideSettings', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onData({ ...DEFAULT_GUIDE_SETTINGS });
        return;
      }
      const data = snap.data() as Partial<GuideSettings>;
      const legacyHeading = 'How to Return Your Order';
      const legacySubtitle =
        'Follow this simple step-by-step guide to initiate your return through the LAAM app.';
      onData({
        guidePublished: typeof data.guidePublished === 'boolean' ? data.guidePublished : true,
        heading:
          !data.heading || data.heading === legacyHeading
            ? DEFAULT_GUIDE_SETTINGS.heading
            : data.heading,
        subtitle:
          !data.subtitle || data.subtitle === legacySubtitle
            ? DEFAULT_GUIDE_SETTINGS.subtitle
            : data.subtitle,
        policyNote: data.policyNote ?? DEFAULT_GUIDE_SETTINGS.policyNote,
        updatedBy: data.updatedBy,
        updatedAt: data.updatedAt ?? null,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export function subscribePublicSteps(
  onData: (steps: ReturnStep[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'steps';
  const q = query(collection(db, 'steps'), where('status', '==', 'published'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ReturnStep[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ReturnStep, 'id'>),
      }));
      items.sort((a, b) => a.order - b.order);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export function subscribeAdminSteps(
  onData: (steps: ReturnStep[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'steps';
  return onSnapshot(
    collection(db, 'steps'),
    (snapshot) => {
      const items: ReturnStep[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ReturnStep, 'id'>),
      }));
      items.sort((a, b) => a.order - b.order);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function saveGuideSettings(uid: string, settings: GuideSettings): Promise<void> {
  const path = 'guideSettings/main';
  const payload = {
    guidePublished: Boolean(settings.guidePublished),
    heading: clampString(settings.heading || DEFAULT_GUIDE_SETTINGS.heading, FIELD_LIMITS.headingMax),
    subtitle: clampString(settings.subtitle || DEFAULT_GUIDE_SETTINGS.subtitle, FIELD_LIMITS.subtitleMax),
    policyNote: clampString(
      settings.policyNote ?? DEFAULT_GUIDE_SETTINGS.policyNote ?? '',
      FIELD_LIMITS.policyNoteMax
    ),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'guideSettings', 'main'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createReturnStep(
  uid: string,
  input: ReturnStepInput,
  order: number
): Promise<string> {
  const stepId = generateStepId();
  const path = `steps/${stepId}`;

  const safeTitle = clampString(input.title, FIELD_LIMITS.titleMax);
  const safeDesc = clampString(input.description, FIELD_LIMITS.descriptionMax);
  if (!safeTitle || !safeDesc) {
    throw new Error('Step title and description are required.');
  }
  if (input.screenshotUrl.length > FIELD_LIMITS.screenshotUrlMax) {
    throw new Error('Screenshot exceeds maximum allowed size. Please upload a smaller image.');
  }

  const safeOrder = Math.max(0, Math.min(FIELD_LIMITS.maxOrder, Math.trunc(order)));

  const payload = {
    order: safeOrder,
    title: safeTitle,
    description: safeDesc,
    additionalNotes: clampString(input.additionalNotes || '', FIELD_LIMITS.additionalNotesMax),
    screenshotUrl: input.screenshotUrl || '',
    screenshotAlt: clampString(input.screenshotAlt || safeTitle, FIELD_LIMITS.screenshotAltMax),
    screenshotWidth: Math.max(0, Math.min(10000, Math.trunc(input.screenshotWidth || 0))),
    screenshotHeight: Math.max(0, Math.min(10000, Math.trunc(input.screenshotHeight || 0))),
    screenshotSizeKb: Math.max(0, Math.min(1024, Math.trunc(input.screenshotSizeKb || 0))),
    status: (input.status === 'published' ? 'published' : 'draft') as StepStatus,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'steps', stepId), payload);
    return stepId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateReturnStep(stepId: string, input: ReturnStepInput): Promise<void> {
  if (!FIELD_LIMITS.idRegex.test(stepId)) {
    throw new Error('Invalid step identifier.');
  }
  const path = `steps/${stepId}`;

  const safeTitle = clampString(input.title, FIELD_LIMITS.titleMax);
  const safeDesc = clampString(input.description, FIELD_LIMITS.descriptionMax);
  if (!safeTitle || !safeDesc) {
    throw new Error('Step title and description are required.');
  }
  if (input.screenshotUrl.length > FIELD_LIMITS.screenshotUrlMax) {
    throw new Error('Screenshot exceeds maximum allowed size. Please upload a smaller image.');
  }

  const payload = {
    title: safeTitle,
    description: safeDesc,
    additionalNotes: clampString(input.additionalNotes || '', FIELD_LIMITS.additionalNotesMax),
    screenshotUrl: input.screenshotUrl || '',
    screenshotAlt: clampString(input.screenshotAlt || safeTitle, FIELD_LIMITS.screenshotAltMax),
    screenshotWidth: Math.max(0, Math.min(10000, Math.trunc(input.screenshotWidth || 0))),
    screenshotHeight: Math.max(0, Math.min(10000, Math.trunc(input.screenshotHeight || 0))),
    screenshotSizeKb: Math.max(0, Math.min(1024, Math.trunc(input.screenshotSizeKb || 0))),
    status: (input.status === 'published' ? 'published' : 'draft') as StepStatus,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'steps', stepId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleStepPublishStatus(stepId: string, status: StepStatus): Promise<void> {
  const path = `steps/${stepId}`;
  try {
    await updateDoc(doc(db, 'steps', stepId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function reorderReturnSteps(orderedStepIds: string[]): Promise<void> {
  const path = 'steps (batch reorder)';
  try {
    const batch = writeBatch(db);
    orderedStepIds.forEach((stepId, index) => {
      batch.update(doc(db, 'steps', stepId), {
        order: Math.max(0, Math.min(FIELD_LIMITS.maxOrder, index)),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteReturnStep(stepId: string): Promise<void> {
  const path = `steps/${stepId}`;
  try {
    await deleteDoc(doc(db, 'steps', stepId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterGuide(uid: string): Promise<void> {
  const templates = [
    {
      title: 'Open the LAAM App & Sign In',
      description:
        'Open the LAAM app on your mobile phone and log in using the same email address or phone number you used when placing your order.',
      additionalNotes:
        'If you checked out via WhatsApp or guest phone verification, sign in with that exact phone number.',
      screenTitle: 'Sign In to LAAM',
      highlight: 'Continue to Account',
      rows: ['Phone Number / Email', 'Verify & Sign In', 'Saved Preferences'],
    },
    {
      title: 'Go to Your Profile',
      description:
        'Tap the Profile icon in the bottom navigation bar to open your LAAM account menu.',
      additionalNotes: '',
      screenTitle: 'My Account',
      highlight: 'Open Order History',
      rows: ['Saved Items', 'Order History', 'Address Book'],
    },
    {
      title: 'Select Your Order',
      description:
        'Locate the delivered order containing the item you wish to return and tap View Details.',
      additionalNotes:
        'Returns can be requested within the eligible return window shown on your order summary.',
      screenTitle: 'Order History',
      highlight: 'Order #LM-48291 · Delivered',
      rows: ['Order #LM-49012', 'Order #LM-48291 · Delivered', 'Order #LM-47105'],
    },
    {
      title: 'Tap Request Return & Choose Items',
      description:
        'Select the item you want to return, choose a return reason from the list, and attach clear photos if requested.',
      additionalNotes: 'Ensure original tags, packaging, and invoice remain intact before pickup.',
      screenTitle: 'Select Return Item',
      highlight: 'Request Return',
      rows: ['Item Size & SKU', 'Request Return', 'Upload Condition Photo'],
    },
    {
      title: 'Confirm Pickup & Submit',
      description:
        'Verify your pickup address, choose your preferred refund method, and tap Submit Return Request. You will receive an SMS/WhatsApp confirmation.',
      additionalNotes: 'Our courier partner will contact you prior to pickup.',
      screenTitle: 'Confirm Pickup',
      highlight: 'Submit Return Request',
      rows: ['Pickup Address', 'Submit Return Request', 'Refund Summary'],
    },
  ];

  try {
    const batch = writeBatch(db);

    batch.set(doc(db, 'guideSettings', 'main'), {
      ...DEFAULT_GUIDE_SETTINGS,
      guidePublished: true,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });

    templates.forEach((tpl, idx) => {
      const stepId = `starter_${Date.now()}_${idx + 1}`;
      const mockup = generateStarterScreenMockup(
        `Step 0${idx + 1}`,
        tpl.screenTitle,
        tpl.highlight,
        tpl.rows
      );
      batch.set(doc(db, 'steps', stepId), {
        order: idx,
        title: tpl.title,
        description: tpl.description,
        additionalNotes: tpl.additionalNotes,
        screenshotUrl: mockup.dataUrl,
        screenshotAlt: `${tpl.title} screenshot`,
        screenshotWidth: mockup.width,
        screenshotHeight: mockup.height,
        screenshotSizeKb: mockup.sizeKb,
        status: 'published',
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'steps (starter seed)');
  }
}
