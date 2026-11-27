/**
 * Security Rules Verification Specification for LAAM Interactive Return Guide
 * Verifies the "Dirty Dozen" adversarial payloads against firestore.rules invariants.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated step creation',
    operation: 'create',
    path: '/steps/step_01',
    auth: null,
    payload: { order: 0, title: 'Hack', description: 'Test', status: 'published' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Non-admin authenticated write',
    operation: 'create',
    path: '/steps/step_01',
    auth: { uid: 'cust_123', email: 'customer@example.com', email_verified: true },
    payload: { order: 0, title: 'Hack', description: 'Test', status: 'published', createdBy: 'cust_123' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified admin email spoof',
    operation: 'create',
    path: '/steps/step_01',
    auth: { uid: 'spoof_uid', email: 'muhammad.faizan@laam.pk', email_verified: false },
    payload: { order: 0, title: 'Spoof', description: 'Test', status: 'published', createdBy: 'spoof_uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Self-assigned admin privilege escalation',
    operation: 'create',
    path: '/admins/cust_123',
    auth: { uid: 'cust_123', email: 'customer@example.com', email_verified: true },
    payload: { email: 'customer@example.com', addedBy: 'cust_123' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Public visitor get on draft step',
    operation: 'get',
    path: '/steps/draft_step_01',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Public visitor unconstrained list on steps',
    operation: 'list',
    path: '/steps',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Shadow / ghost field injection on step create',
    operation: 'create',
    path: '/steps/step_01',
    auth: { uid: 'admin_1', email: 'muhammad.faizan@laam.pk', email_verified: true },
    payload: {
      order: 0,
      title: 'Open App',
      description: 'Open LAAM app.',
      status: 'published',
      createdBy: 'admin_1',
      ghostField: 'malicious',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'CreatedBy ownership spoofing',
    operation: 'create',
    path: '/steps/step_01',
    auth: { uid: 'admin_1', email: 'muhammad.faizan@laam.pk', email_verified: true },
    payload: {
      order: 0,
      title: 'Open App',
      description: 'Open LAAM app.',
      status: 'published',
      createdBy: 'other_admin',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable createdBy tampering during update',
    operation: 'update',
    path: '/steps/step_01',
    auth: { uid: 'admin_1', email: 'muhammad.faizan@laam.pk', email_verified: true },
    payload: { createdBy: 'other_admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Client-side forged timestamp on create',
    operation: 'create',
    path: '/steps/step_01',
    auth: { uid: 'admin_1', email: 'muhammad.faizan@laam.pk', email_verified: true },
    payload: {
      order: 0,
      title: 'Open App',
      description: 'Open LAAM app.',
      status: 'published',
      createdBy: 'admin_1',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'ID poisoning with invalid path characters',
    operation: 'create',
    path: '/steps/bad$id!path',
    auth: { uid: 'admin_1', email: 'muhammad.faizan@laam.pk', email_verified: true },
    payload: { order: 0, title: 'Bad ID', description: 'Test', status: 'draft', createdBy: 'admin_1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Delete guideSettings/main blocked',
    operation: 'delete',
    path: '/guideSettings/main',
    auth: { uid: 'admin_1', email: 'muhammad.faizan@laam.pk', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
