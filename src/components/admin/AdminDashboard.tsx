import React, { useEffect, useMemo, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  createReturnStep,
  deleteReturnStep,
  reorderReturnSteps,
  saveGuideSettings,
  seedStarterGuide,
  subscribeAdminSteps,
  toggleStepPublishStatus,
  updateReturnStep,
} from '../../services/guideService';
import {
  AUTHORIZED_ADMIN_EMAIL,
  FIELD_LIMITS,
  type GuideSettings,
  type ReturnStep,
  type ReturnStepInput,
} from '../../types/guide';
import { ConfirmDialog } from './ConfirmDialog';
import { SortableStepCard } from './SortableStepCard';
import { StepEditorModal } from './StepEditorModal';
import { ScreenshotLightbox } from '../ScreenshotLightbox';

type AdminTab = 'steps' | 'settings';
type StepFilter = 'all' | 'published' | 'draft';

interface AdminDashboardProps {
  settings: GuideSettings;
  onNavigatePublic: () => void;
  onPreviewGuide: () => void;
}

export function AdminDashboard({
  settings,
  onNavigatePublic,
  onPreviewGuide,
}: AdminDashboardProps) {
  const {
    user,
    authReady,
    isAdmin,
    needsEmailVerification,
    authError,
    signingIn,
    signInWithEmail,
    signInWithGoogle,
    sendVerification,
    refreshUser,
    signOutAdmin,
  } = useAuth();

  // Login form state (never pre-filled or hardcoded with any password)
  const [loginEmail, setLoginEmail] = useState(AUTHORIZED_ADMIN_EMAIL);
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('steps');
  const [stepFilter, setStepFilter] = useState<StepFilter>('all');
  const [steps, setSteps] = useState<ReturnStep[]>([]);
  const [loadingSteps, setLoadingSteps] = useState(true);
  const [stepsError, setStepsError] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingStep, setEditingStep] = useState<ReturnStep | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ReturnStep | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [togglingGuidePublish, setTogglingGuidePublish] = useState(false);

  const [previewStepIndex, setPreviewStepIndex] = useState<number | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Settings form state
  const [formHeading, setFormHeading] = useState(settings.heading);
  const [formSubtitle, setFormSubtitle] = useState(settings.subtitle);
  const [formPolicyNote, setFormPolicyNote] = useState(settings.policyNote || '');
  const [formGuidePublished, setFormGuidePublished] = useState(settings.guidePublished);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setFormHeading(settings.heading);
    setFormSubtitle(settings.subtitle);
    setFormPolicyNote(settings.policyNote || '');
    setFormGuidePublished(settings.guidePublished);
  }, [settings]);

  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setSteps([]);
      setLoadingSteps(false);
      return;
    }
    setLoadingSteps(true);
    const unsub = subscribeAdminSteps(
      (items) => {
        setSteps(items);
        setLoadingSteps(false);
        setStepsError(null);
      },
      (err) => {
        setStepsError(err.message);
        setLoadingSteps(false);
      }
    );
    return () => unsub();
  }, [authReady, isAdmin, user]);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const publishedCount = useMemo(
    () => steps.filter((s) => s.status === 'published').length,
    [steps]
  );
  const draftCount = useMemo(
    () => steps.filter((s) => s.status === 'draft').length,
    [steps]
  );

  const filteredSteps = useMemo(() => {
    if (stepFilter === 'published') return steps.filter((s) => s.status === 'published');
    if (stepFilter === 'draft') return steps.filter((s) => s.status === 'draft');
    return steps;
  }, [stepFilter, steps]);

  const publicGuideUrl = `${window.location.origin}/`;

  const handleCopyGuideLink = async () => {
    try {
      await navigator.clipboard.writeText(publicGuideUrl);
      setCopiedLink(true);
      showToast('Public guide URL copied to clipboard.');
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      showToast('Could not copy automatically. Copy the URL from your browser bar.', 'error');
    }
  };

  const handleToggleGuidePublish = async () => {
    if (!user) return;
    setTogglingGuidePublish(true);
    try {
      const nextPublished = !settings.guidePublished;
      await saveGuideSettings(user.uid, {
        ...settings,
        guidePublished: nextPublished,
      });
      showToast(
        nextPublished
          ? 'Guide is now live for customers.'
          : 'Guide has been unpublished from public view.'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update publish state.', 'error');
    } finally {
      setTogglingGuidePublish(false);
    }
  };

  const handleSaveStep = async (input: ReturnStepInput, stepId?: string) => {
    if (!user) return;
    if (stepId) {
      await updateReturnStep(stepId, input);
      showToast('Step updated.');
    } else {
      const nextOrder = steps.length > 0 ? Math.max(...steps.map((s) => s.order)) + 1 : 0;
      await createReturnStep(user.uid, input, nextOrder);
      showToast('New step added.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const remainingIds = steps.filter((s) => s.id !== deleteTarget.id).map((s) => s.id);
      await deleteReturnStep(deleteTarget.id);
      if (remainingIds.length > 0) {
        await reorderReturnSteps(remainingIds);
      }
      setDeleteTarget(null);
      showToast('Step deleted.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete step.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleStepStatus = async (step: ReturnStep) => {
    const nextStatus = step.status === 'published' ? 'draft' : 'published';
    try {
      await toggleStepPublishStatus(step.id, nextStatus);
      showToast(nextStatus === 'published' ? 'Step published.' : 'Step moved to drafts.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update step status.', 'error');
    }
  };

  const persistOrder = async (nextSteps: ReturnStep[]) => {
    setSteps(nextSteps);
    try {
      await reorderReturnSteps(nextSteps.map((s) => s.id));
      showToast('Step order updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save new step order.', 'error');
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = steps.findIndex((s) => s.id === active.id);
    const newIndex = steps.findIndex((s) => s.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(steps, oldIndex, newIndex).map((s, idx) => ({
      ...s,
      order: idx,
    }));
    void persistOrder(reordered);
  };

  const handleMoveStep = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= steps.length) return;
    const reordered = arrayMove(steps, index, targetIndex).map((s, idx) => ({
      ...s,
      order: idx,
    }));
    void persistOrder(reordered);
  };

  const handleSeedStarter = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await seedStarterGuide(user.uid);
      showToast('Starter return guide template added.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create starter steps.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingSettings(true);
    try {
      await saveGuideSettings(user.uid, {
        guidePublished: formGuidePublished,
        heading: formHeading.trim(),
        subtitle: formSubtitle.trim(),
        policyNote: formPolicyNote.trim(),
      });
      showToast('Guide settings saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleEmailLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await signInWithEmail(loginEmail, loginPassword);
  };

  // --- AUTH LOADING GATE ---
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF9F7] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-stone-600">
          <Loader2 className="w-6 h-6 animate-spin text-[#141413]" />
          <p className="text-sm font-medium">Verifying admin session...</p>
        </div>
      </div>
    );
  }

  // --- SIGN-IN GATE ---
  if (!user) {
    return (
      <div className="min-h-screen bg-[#FAF9F7] flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 shadow-xs">
          <div className="flex items-center justify-between gap-4 mb-6">
            <span className="font-serif text-xl font-semibold tracking-[0.2em] uppercase text-[#141413]">
              LAAM
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500">
              <Lock className="w-3.5 h-3.5" />
              Admin Only
            </span>
          </div>

          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#141413] mb-2">
            Admin Portal Sign In
          </h1>
          <p className="text-sm text-stone-600 leading-relaxed mb-6">
            Restricted to <span className="font-medium text-stone-900">{AUTHORIZED_ADMIN_EMAIL}</span>.
          </p>

          {authError && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs leading-relaxed"
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleEmailLoginSubmit} className="space-y-4 mb-5">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-stone-700 mb-1.5">
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder={AUTHORIZED_ADMIN_EMAIL}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-300 text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-stone-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full min-h-[44px] pl-3.5 pr-11 py-2 rounded-xl border border-stone-300 text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] flex items-center justify-center text-stone-500 hover:text-stone-900 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={signingIn}
              className="w-full min-h-[48px] px-5 rounded-xl bg-[#141413] text-white text-sm font-medium hover:bg-stone-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {signingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              {signingIn ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-stone-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-2 text-stone-400">or</span>
            </div>
          </div>

          <button
            type="button"
            disabled={signingIn}
            onClick={signInWithGoogle}
            className="w-full min-h-[44px] px-4 rounded-xl border border-stone-300 bg-white text-stone-800 text-sm font-medium hover:bg-stone-50 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer mb-3"
          >
            <ShieldCheck className="w-4 h-4" />
            Continue with Google
          </button>

          <button
            type="button"
            onClick={onNavigatePublic}
            className="w-full min-h-[44px] px-4 rounded-xl text-stone-600 text-xs font-medium hover:text-[#141413] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Public Guide
          </button>
        </div>
      </div>
    );
  }

  // --- EMAIL VERIFICATION REQUIRED GATE ---
  if (needsEmailVerification) {
    return (
      <div className="min-h-screen bg-[#FAF9F7] flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto mb-4 text-amber-700">
            <Mail className="w-5 h-5" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#141413] mb-2">
            Verify Your Admin Email
          </h1>
          <p className="text-sm text-stone-600 leading-relaxed mb-6">
            Your account (<span className="font-medium text-stone-900">{user.email}</span>) is
            signed in, but Firebase requires email verification before database writes are
            allowed.
          </p>

          {verificationSent && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
              Verification email sent! Check your inbox, click the link, then press Refresh below.
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={async () => {
                await sendVerification();
                setVerificationSent(true);
              }}
              className="w-full min-h-[44px] px-5 rounded-xl bg-[#141413] text-white text-sm font-medium hover:bg-stone-800 transition-colors cursor-pointer"
            >
              Send Verification Email
            </button>
            <button
              type="button"
              onClick={refreshUser}
              className="w-full min-h-[44px] px-5 rounded-xl border border-stone-300 text-stone-800 text-sm font-medium hover:bg-stone-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              I Have Verified — Refresh
            </button>
            <button
              type="button"
              onClick={signOutAdmin}
              className="w-full min-h-[44px] px-5 rounded-xl text-stone-600 text-xs font-medium hover:text-[#141413] cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- UNAUTHORIZED SIGNED-IN USER GATE ---
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#FAF9F7] flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-red-50 border border-red-200 flex items-center justify-center mx-auto mb-4 text-red-700">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#141413] mb-2">
            Access Restricted
          </h1>
          <p className="text-sm text-stone-600 leading-relaxed mb-4">
            The signed-in account (<span className="font-medium text-stone-900">{user.email}</span>)
            is not authorized. Only <span className="font-medium text-stone-900">{AUTHORIZED_ADMIN_EMAIL}</span> can access this admin panel.
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={signOutAdmin}
              className="w-full min-h-[44px] px-5 rounded-xl bg-[#141413] text-white text-sm font-medium hover:bg-stone-800 transition-colors cursor-pointer"
            >
              Sign Out & Switch Account
            </button>
            <button
              type="button"
              onClick={onNavigatePublic}
              className="w-full min-h-[44px] px-5 rounded-xl border border-stone-200 text-stone-700 text-sm font-medium hover:bg-stone-50 transition-colors cursor-pointer"
            >
              View Customer Return Guide
            </button>
          </div>
        </div>
      </div>
    );
  }

  const editingIndex = editingStep ? steps.findIndex((s) => s.id === editingStep.id) : steps.length;

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#141413] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-stone-200 shrink-0">
        <div className="h-16 px-6 flex items-center justify-between border-b border-stone-200">
          <span className="font-serif text-xl font-semibold tracking-[0.2em] uppercase">
            LAAM
          </span>
          <span className="text-xs text-stone-500 font-medium">CMS</span>
        </div>

        <nav aria-label="Admin sections" className="p-4 space-y-1 flex-1">
          <button
            type="button"
            onClick={() => setActiveTab('steps')}
            className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer ${
              activeTab === 'steps'
                ? 'bg-[#141413] text-white'
                : 'text-stone-700 hover:bg-stone-100'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            Manage Steps
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-[#141413] text-white'
                : 'text-stone-700 hover:bg-stone-100'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            Guide Settings
          </button>
        </nav>

        {/* Public Share Card inside Sidebar */}
        <div className="p-4 border-t border-stone-200 space-y-3">
          <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-stone-200">
            <p className="text-xs font-semibold text-stone-800 mb-1">Public Customer Link</p>
            <p className="text-[11px] text-stone-500 truncate mb-2.5">{publicGuideUrl}</p>
            <button
              type="button"
              onClick={handleCopyGuideLink}
              className="w-full min-h-[38px] px-3 rounded-lg bg-white border border-stone-300 text-xs font-medium text-stone-800 hover:bg-stone-50 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'Link Copied' : 'Copy Guide Link'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <p className="text-xs font-medium text-stone-900 truncate">{user.displayName || 'Admin'}</p>
              <p className="text-[11px] text-stone-500 truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={signOutAdmin}
              aria-label="Sign out"
              className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="bg-white border-b border-stone-200 sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="lg:hidden font-serif text-lg font-semibold tracking-[0.18em] uppercase shrink-0">
                LAAM
              </span>
              <span className="text-stone-300 lg:hidden" aria-hidden="true">
                /
              </span>
              <h1 className="text-sm sm:text-base font-semibold text-[#141413] truncate">
                Return Guide CMS
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyGuideLink}
                className="lg:hidden inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-stone-300 bg-white text-xs font-medium text-stone-800 hover:bg-stone-50 cursor-pointer whitespace-nowrap"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{copiedLink ? 'Copied' : 'Copy Link'}</span>
              </button>

              <button
                type="button"
                onClick={onPreviewGuide}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-stone-300 bg-white text-xs sm:text-sm font-medium text-stone-800 hover:bg-stone-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-4 h-4" />
                <span className="hidden sm:inline">Preview Guide</span>
                <span className="sm:hidden">Preview</span>
              </button>

              <button
                type="button"
                disabled={togglingGuidePublish}
                onClick={handleToggleGuidePublish}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 sm:px-4 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  settings.guidePublished
                    ? 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-50'
                    : 'bg-emerald-700 text-white hover:bg-emerald-800'
                }`}
              >
                <Globe className="w-4 h-4" />
                {togglingGuidePublish
                  ? 'Updating...'
                  : settings.guidePublished
                  ? 'Unpublish'
                  : 'Publish Guide'}
              </button>

              <button
                type="button"
                onClick={signOutAdmin}
                aria-label="Sign out"
                className="lg:hidden min-w-[40px] min-h-[40px] rounded-xl border border-stone-200 flex items-center justify-center text-stone-600 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile Tab Bar */}
          <div className="lg:hidden border-t border-stone-100 px-4 py-2 flex items-center gap-2 overflow-x-auto bg-[#FAF9F7]">
            <button
              type="button"
              onClick={() => setActiveTab('steps')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                activeTab === 'steps'
                  ? 'bg-[#141413] text-white'
                  : 'bg-white border border-stone-200 text-stone-700'
              }`}
            >
              Manage Steps
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[#141413] text-white'
                  : 'bg-white border border-stone-200 text-stone-700'
              }`}
            >
              Guide Settings
            </button>
          </div>
        </header>

        {/* Toast Notification */}
        {toast && (
          <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4">
            <div
              role="status"
              className={`px-4 py-3 rounded-xl border text-sm font-medium flex items-center gap-2 ${
                toast.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-white border-stone-300 text-[#141413] shadow-xs'
              }`}
            >
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${
                  toast.type === 'error' ? 'text-red-700' : 'text-emerald-700'
                }`}
              />
              <span>{toast.text}</span>
            </div>
          </div>
        )}

        {/* Workspace Content */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          {/* KPI Summary Row */}
          <section aria-label="Guide summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5">
              <p className="text-xs font-medium text-stone-500 mb-1">Published Steps</p>
              <p className="font-mono text-2xl font-semibold text-[#141413] tabular-nums">
                {publishedCount}
              </p>
            </div>
            <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5">
              <p className="text-xs font-medium text-stone-500 mb-1">Draft Steps</p>
              <p className="font-mono text-2xl font-semibold text-[#141413] tabular-nums">
                {draftCount}
              </p>
            </div>
            <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5">
              <p className="text-xs font-medium text-stone-500 mb-1">Guide Status</p>
              <p
                className={`text-sm sm:text-base font-semibold flex items-center gap-1.5 mt-1 ${
                  settings.guidePublished ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {settings.guidePublished ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 shrink-0" />
                )}
                {settings.guidePublished ? 'Published Live' : 'Unpublished'}
              </p>
            </div>
            <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
              <p className="text-xs font-medium text-stone-500 mb-2">Share With Customers</p>
              <button
                type="button"
                onClick={handleCopyGuideLink}
                className="min-h-[38px] px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-medium text-[#141413] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? 'Copied Public Link' : 'Copy Guide Link'}
              </button>
            </div>
          </section>

          {activeTab === 'steps' && (
            <section className="space-y-5">
              {/* Section Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-1 p-1 bg-stone-200/70 rounded-xl self-start">
                  {(['all', 'published', 'draft'] as StepFilter[]).map((filterKey) => (
                    <button
                      key={filterKey}
                      type="button"
                      onClick={() => setStepFilter(filterKey)}
                      className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                        stepFilter === filterKey
                          ? 'bg-white text-[#141413] shadow-xs'
                          : 'text-stone-600 hover:text-[#141413]'
                      }`}
                    >
                      {filterKey === 'all'
                        ? `All (${steps.length})`
                        : filterKey === 'published'
                        ? `Published (${publishedCount})`
                        : `Drafts (${draftCount})`}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingStep(null);
                    setEditorOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#141413] text-white text-sm font-medium hover:bg-stone-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Add New Step
                </button>
              </div>

              {stepFilter !== 'all' && steps.length > 0 && (
                <p className="text-xs text-stone-500">
                  Switch to the <button type="button" onClick={() => setStepFilter('all')} className="underline font-medium text-stone-800 cursor-pointer">All</button> view to drag and reorder steps.
                </p>
              )}

              {/* Steps List */}
              {loadingSteps ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="animate-pulse bg-white border border-stone-200 rounded-2xl p-6 h-36"
                    />
                  ))}
                </div>
              ) : stepsError ? (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-sm text-red-800">
                  {stepsError}
                </div>
              ) : steps.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-2xl p-8 sm:p-12 text-center">
                  <Layers className="w-10 h-10 text-stone-400 mx-auto mb-3" />
                  <h2 className="font-serif text-2xl font-semibold text-[#141413] mb-2">
                    No Return Steps Created Yet
                  </h2>
                  <p className="text-sm text-stone-600 max-w-md mx-auto mb-6">
                    Start building your LAAM customer return guide by adding your first step, or
                    load a 5-step starter template you can customize and replace with your own app
                    screenshots.
                  </p>
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingStep(null);
                        setEditorOpen(true);
                      }}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#141413] text-white text-sm font-medium hover:bg-stone-800 transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Add First Step
                    </button>
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={handleSeedStarter}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl border border-stone-300 bg-white text-stone-800 text-sm font-medium hover:bg-stone-50 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {seeding ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                      {seeding ? 'Creating Template...' : 'Load 5-Step Starter Template'}
                    </button>
                  </div>
                </div>
              ) : filteredSteps.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-stone-600">
                  No steps match the selected filter.
                </div>
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={filteredSteps.map((s) => s.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-3.5">
                      {filteredSteps.map((step) => {
                        const globalIndex = steps.findIndex((s) => s.id === step.id);
                        return (
                          <SortableStepCard
                            key={step.id}
                            step={step}
                            displayIndex={globalIndex}
                            totalCount={steps.length}
                            dragEnabled={stepFilter === 'all'}
                            onEdit={(item) => {
                              setEditingStep(item);
                              setEditorOpen(true);
                            }}
                            onDelete={(item) => setDeleteTarget(item)}
                            onPreview={(item) => {
                              const idx = steps.findIndex((s) => s.id === item.id);
                              if (idx >= 0) setPreviewStepIndex(idx);
                            }}
                            onToggleStatus={handleToggleStepStatus}
                            onMove={handleMoveStep}
                          />
                        );
                      })}
                    </div>
                  </SortableContext>
                </DndContext>
              )}
            </section>
          )}

          {activeTab === 'settings' && (
            <section className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-8 max-w-2xl">
              <h2 className="font-serif text-2xl font-semibold text-[#141413] mb-1">
                Guide Header Settings
              </h2>
              <p className="text-sm text-stone-600 mb-6">
                Customize the introductory heading and description shown on the public return guide.
              </p>

              <form onSubmit={handleSaveSettingsSubmit} className="space-y-5">
                <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-[#FAF9F7] border border-stone-200">
                  <div>
                    <p className="text-sm font-medium text-[#141413]">Public Guide Visibility</p>
                    <p className="text-xs text-stone-500">
                      When unpublished, customers see a maintenance notice instead of steps.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={formGuidePublished}
                    onClick={() => setFormGuidePublished((v) => !v)}
                    className={`min-h-[36px] px-4 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      formGuidePublished
                        ? 'bg-emerald-700 text-white'
                        : 'bg-stone-200 text-stone-700'
                    }`}
                  >
                    {formGuidePublished ? 'Published' : 'Unpublished'}
                  </button>
                </div>

                <div>
                  <label htmlFor="cfg-heading" className="block text-sm font-medium text-stone-800 mb-1.5">
                    Main Heading
                  </label>
                  <input
                    id="cfg-heading"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.headingMax}
                    value={formHeading}
                    onChange={(e) => setFormHeading(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div>
                  <label htmlFor="cfg-subtitle" className="block text-sm font-medium text-stone-800 mb-1.5">
                    Introductory Description
                  </label>
                  <textarea
                    id="cfg-subtitle"
                    rows={2}
                    required
                    maxLength={FIELD_LIMITS.subtitleMax}
                    value={formSubtitle}
                    onChange={(e) => setFormSubtitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm leading-relaxed focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div>
                  <label htmlFor="cfg-policy" className="block text-sm font-medium text-stone-800 mb-1.5">
                    Bottom Policy Note (Local Return vs. International Compensation)
                  </label>
                  <textarea
                    id="cfg-policy"
                    rows={2}
                    maxLength={FIELD_LIMITS.policyNoteMax}
                    value={formPolicyNote}
                    onChange={(e) => setFormPolicyNote(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm leading-relaxed focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="min-h-[44px] px-6 rounded-xl bg-[#141413] text-white text-sm font-medium hover:bg-stone-800 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {savingSettings ? 'Saving Settings...' : 'Save Settings'}
                  </button>
                </div>
              </form>
            </section>
          )}
        </main>
      </div>

      {/* Add / Edit Step Modal */}
      <StepEditorModal
        open={editorOpen}
        editingStep={editingStep}
        displayStepNumber={editingIndex + 1}
        onClose={() => {
          setEditorOpen(false);
          setEditingStep(null);
        }}
        onSave={handleSaveStep}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Return Step?"
        description={
          deleteTarget
            ? `Are you sure you want to permanently remove "${deleteTarget.title}"? Remaining steps will be renumbered automatically.`
            : ''
        }
        confirmLabel="Delete Step"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Quick Step Screenshot Preview Lightbox */}
      {previewStepIndex !== null && (
        <ScreenshotLightbox
          steps={steps}
          activeIndex={previewStepIndex}
          onClose={() => setPreviewStepIndex(null)}
          onChangeIndex={(next) => setPreviewStepIndex(next)}
        />
      )}
    </div>
  );
}
