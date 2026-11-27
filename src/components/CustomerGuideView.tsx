import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Eye,
  HelpCircle,
  Lock,
  Maximize2,
  PackageCheck,
} from 'lucide-react';
import type { GuideSettings, ReturnStep } from '../types/guide';
import { ScreenshotLightbox } from './ScreenshotLightbox';

const HERO_IMAGE_URL = '/src/assets/images/laam_return_parcel_1795795434348.jpg';

interface CustomerGuideViewProps {
  settings: GuideSettings;
  steps: ReturnStep[];
  allAdminSteps?: ReturnStep[];
  loading: boolean;
  error: string | null;
  isPreviewMode: boolean;
  canPreviewAdmin: boolean;
  onNavigateAdmin: () => void;
  onExitPreview: () => void;
}

export function CustomerGuideView({
  settings,
  steps,
  allAdminSteps,
  loading,
  error,
  isPreviewMode,
  canPreviewAdmin,
  onNavigateAdmin,
  onExitPreview,
}: CustomerGuideViewProps) {
  const [includeDraftsInPreview, setIncludeDraftsInPreview] = useState(true);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const stepRefs = useRef<Record<string, HTMLElement | null>>({});

  const visibleSteps = useMemo(() => {
    if (isPreviewMode && canPreviewAdmin && allAdminSteps) {
      return includeDraftsInPreview
        ? allAdminSteps
        : allAdminSteps.filter((s) => s.status === 'published');
    }
    return steps;
  }, [allAdminSteps, canPreviewAdmin, includeDraftsInPreview, isPreviewMode, steps]);

  useEffect(() => {
    if (activeStepIndex >= visibleSteps.length && visibleSteps.length > 0) {
      setActiveStepIndex(0);
    }
  }, [activeStepIndex, visibleSteps.length]);

  useEffect(() => {
    if (visibleSteps.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestIndex = -1;
        let bestRatio = 0;
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= bestRatio) {
            const idxAttr = entry.target.getAttribute('data-step-index');
            if (idxAttr !== null) {
              bestRatio = entry.intersectionRatio;
              bestIndex = Number(idxAttr);
            }
          }
        });
        if (bestIndex >= 0) {
          setActiveStepIndex(bestIndex);
        }
      },
      {
        rootMargin: '-18% 0px -45% 0px',
        threshold: [0.15, 0.4, 0.7],
      }
    );

    visibleSteps.forEach((step) => {
      const el = stepRefs.current[step.id];
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [visibleSteps]);

  const scrollToStep = (index: number) => {
    const target = visibleSteps[index];
    if (!target) return;
    setActiveStepIndex(index);
    const el = stepRefs.current[target.id];
    if (el) {
      const yOffset = -76;
      const y = el.getBoundingClientRect().top + window.scrollY + yOffset;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isGuideAvailable = settings.guidePublished || (isPreviewMode && canPreviewAdmin);
  const progressFraction =
    visibleSteps.length > 0 ? (activeStepIndex + 1) / visibleSteps.length : 0;

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#141413]">
      {/* Admin Preview Mode Bar (only visible to authenticated admin in preview mode) */}
      {isPreviewMode && canPreviewAdmin && (
        <div className="bg-[#141413] text-white px-4 py-2.5 text-xs sm:text-sm border-b border-stone-800">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-stone-300 shrink-0" />
              <span className="font-medium">Admin Preview Mode</span>
              <span className="text-stone-400 hidden sm:inline">
                · {settings.guidePublished ? 'Guide is Published' : 'Guide is Currently Unpublished'}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setIncludeDraftsInPreview((v) => !v)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                {includeDraftsInPreview ? 'Showing Drafts + Published' : 'Showing Published Only'}
              </button>
              <button
                type="button"
                onClick={onExitPreview}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-[#141413] hover:bg-stone-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Admin
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3-Zone Single-Row Sticky Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              scrollToTop();
            }}
            className="font-serif text-xl sm:text-2xl font-semibold tracking-[0.22em] text-[#141413] uppercase whitespace-nowrap shrink-0"
          >
            LAAM
          </a>

          <div className="flex items-center shrink-0">
            {visibleSteps.length > 0 && isGuideAvailable && (
              <button
                type="button"
                onClick={() => scrollToStep(0)}
                className="px-4 py-2 min-h-[40px] rounded-xl bg-[#141413] text-white text-xs sm:text-sm font-medium hover:bg-stone-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Start Guide
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Loading State */}
        {loading ? (
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
            <div className="animate-pulse space-y-4">
              <div className="h-4 w-40 bg-stone-200 rounded" />
              <div className="h-10 w-3/4 bg-stone-200 rounded" />
              <div className="h-5 w-2/3 bg-stone-100 rounded" />
            </div>
            <div className="animate-pulse border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="h-4 w-24 bg-stone-200 rounded" />
              <div className="h-7 w-1/2 bg-stone-200 rounded" />
              <div className="h-4 w-full bg-stone-100 rounded" />
              <div className="h-72 w-full bg-stone-100 rounded-xl" />
            </div>
          </div>
        ) : error ? (
          <div className="max-w-xl mx-auto px-4 py-20 text-center">
            <div className="border border-stone-200 rounded-2xl p-8 bg-[#FAF9F7]">
              <HelpCircle className="w-8 h-8 text-stone-700 mx-auto mb-3" />
              <h1 className="font-serif text-2xl font-semibold mb-2">Unable to load guide</h1>
              <p className="text-sm text-stone-600 mb-6">{error}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#141413] text-white text-sm font-medium cursor-pointer"
              >
                Try Again
              </button>
            </div>
          </div>
        ) : !isGuideAvailable ? (
          /* Unpublished Maintenance State */
          <section className="max-w-2xl mx-auto px-4 sm:px-6 py-20 text-center">
            <div className="border border-stone-200 rounded-2xl p-8 sm:p-12 bg-[#FAF9F7]">
              <div className="w-12 h-12 rounded-full bg-white border border-stone-200 flex items-center justify-center mx-auto mb-5">
                <Lock className="w-5 h-5 text-stone-700" />
              </div>
              <p className="text-xs font-medium tracking-wide text-stone-500 uppercase mb-2">
                LAAM.pk
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#141413] mb-3">
                Return Guide Temporarily Unavailable
              </h1>
              <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
                Our team is currently updating the return instructions. Please check back shortly.
              </p>
            </div>
          </section>
        ) : (
          <>
            {/* Hero / Introductory Section */}
            <section id="overview" className="border-b border-stone-200/80 bg-[#FAF9F7]">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 lg:py-16">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                  <div className="lg:col-span-7 flex flex-col justify-center">
                    <div className="flex items-center gap-2 text-xs font-medium text-stone-500 mb-3">
                      <span>LAAM.pk</span>
                      <span aria-hidden="true">·</span>
                      <span>Local Returns &amp; International Issues</span>
                    </div>

                    <h1
                      className="font-serif text-3xl sm:text-4xl lg:text-[2.9rem] font-semibold leading-[1.12] tracking-tight text-[#141413] mb-4"
                      style={{ textWrap: 'balance' }}
                    >
                      {settings.heading}
                    </h1>

                    <p className="text-[15px] sm:text-lg text-stone-600 leading-relaxed max-w-xl">
                      {settings.subtitle}
                    </p>
                  </div>

                  <div className="lg:col-span-5">
                    <div className="h-full min-h-[220px] sm:min-h-[260px] rounded-2xl overflow-hidden border border-stone-200 bg-stone-100">
                      {!heroImgFailed ? (
                        <img
                          src={HERO_IMAGE_URL}
                          alt="LAAM luxury fashion return packaging"
                          referrerPolicy="no-referrer"
                          onError={() => setHeroImgFailed(true)}
                          className="w-full h-full object-cover aspect-[4/3] lg:aspect-auto"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-stone-500">
                          <PackageCheck className="w-10 h-10 mb-2 text-stone-400" />
                          <span className="font-serif text-lg text-stone-700">
                            LAAM Easy Returns
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Step-by-Step Instructions Section */}
            <section id="steps-section" className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
              {visibleSteps.length === 0 ? (
                <div className="border border-stone-200 rounded-2xl p-8 sm:p-12 text-center bg-[#FAF9F7]">
                  <PackageCheck className="w-9 h-9 text-stone-500 mx-auto mb-3" />
                  <h2 className="font-serif text-2xl font-semibold text-[#141413] mb-2">
                    Return Steps Are Being Prepared
                  </h2>
                  <p className="text-sm sm:text-base text-stone-600 max-w-md mx-auto">
                    No published steps are available yet. Please check back shortly.
                  </p>
                </div>
              ) : (
                <>
                  {/* Slim Progress Indicator */}
                  <div className="mb-8 sm:mb-10 pb-5 border-b border-stone-200">
                    <div className="flex items-center justify-between gap-4 mb-3">
                      <span className="text-xs sm:text-sm font-medium text-stone-900 tabular-nums">
                        Progress: {activeStepIndex + 1} of {visibleSteps.length}
                      </span>
                      <span className="text-xs text-stone-500 truncate max-w-[60%]">
                        {visibleSteps[activeStepIndex]?.title}
                      </span>
                    </div>

                    {/* Hairline Progress Track */}
                    <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#141413] origin-left transition-transform duration-200 ease-out"
                        style={{ transform: `scaleX(${progressFraction})` }}
                      />
                    </div>
                  </div>

                  {/* Sequential Step Cards */}
                  <div className="space-y-8 sm:space-y-12">
                    {visibleSteps.map((step, idx) => {
                      const stepNumber = String(idx + 1).padStart(2, '0');
                      const hasPrev = idx > 0;
                      const hasNext = idx < visibleSteps.length - 1;

                      return (
                        <article
                          key={step.id}
                          ref={(el) => {
                            stepRefs.current[step.id] = el;
                          }}
                          data-step-index={idx}
                          className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-8 transition-colors"
                        >
                          {/* Step Number */}
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                            <span className="font-mono text-xs font-medium tracking-[0.16em] text-stone-500 uppercase tabular-nums">
                              STEP {stepNumber}
                            </span>
                            {isPreviewMode && step.status === 'draft' && (
                              <span className="text-xs text-amber-700 font-medium">Draft Preview</span>
                            )}
                          </div>

                          {/* Step Title */}
                          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#141413] leading-snug mb-3">
                            {step.title}
                          </h2>

                          {/* Written Instructions */}
                          <p className="text-[15px] sm:text-base text-stone-700 leading-[1.7] whitespace-pre-line mb-6">
                            {step.description}
                          </p>

                          {/* Admin-Uploaded Screenshot (Preserves Natural Aspect Ratio) */}
                          {step.screenshotUrl && (
                            <div className="bg-[#FAF9F7] border border-stone-200/80 rounded-2xl p-3 sm:p-5 mb-6">
                              <button
                                type="button"
                                onClick={() => setLightboxIndex(idx)}
                                aria-label={`View full-screen screenshot for Step ${stepNumber}: ${step.title}`}
                                className="group w-full flex flex-col items-center cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#141413] rounded-xl"
                              >
                                <img
                                  src={step.screenshotUrl}
                                  alt={step.screenshotAlt || `${step.title} screenshot`}
                                  referrerPolicy="no-referrer"
                                  className="max-h-[520px] w-auto max-w-full object-contain rounded-xl border border-stone-200/70 bg-white shadow-sm transition-transform duration-200 group-hover:scale-[1.01]"
                                />
                                <span className="mt-3 inline-flex items-center gap-1.5 min-h-[36px] text-xs font-medium text-stone-600 group-hover:text-[#141413] transition-colors">
                                  <Maximize2 className="w-3.5 h-3.5" />
                                  Tap screenshot to view full screen
                                </span>
                              </button>
                            </div>
                          )}

                          {/* Optional Additional Notes */}
                          {step.additionalNotes && step.additionalNotes.trim().length > 0 && (
                            <div className="bg-[#FAF9F7] border border-stone-200 rounded-xl p-4 mb-6">
                              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">
                                Additional Note
                              </p>
                              <p className="text-sm text-stone-700 leading-relaxed whitespace-pre-line">
                                {step.additionalNotes}
                              </p>
                            </div>
                          )}

                          {/* Previous / Next Step Controls */}
                          {(hasPrev || hasNext) && (
                            <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-3">
                              {hasPrev ? (
                                <button
                                  type="button"
                                  onClick={() => scrollToStep(idx - 1)}
                                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl border border-stone-200 text-stone-700 text-sm font-medium hover:bg-stone-50 hover:text-[#141413] transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <ArrowLeft className="w-4 h-4" />
                                  Previous Step
                                </button>
                              ) : (
                                <span />
                              )}

                              {hasNext && (
                                <button
                                  type="button"
                                  onClick={() => scrollToStep(idx + 1)}
                                  className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-xl bg-[#141413] text-white text-sm font-medium hover:bg-stone-800 transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  Next Step
                                  <ArrowRight className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>

                  {/* Local Return vs International Compensation Policy Note */}
                  {settings.policyNote && settings.policyNote.trim().length > 0 && (
                    <div className="mt-10 bg-[#FAF9F7] border border-stone-200 rounded-2xl p-6 sm:p-8 text-center">
                      <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2">
                        Order Resolution Policy
                      </p>
                      <p className="text-sm sm:text-base text-stone-800 leading-relaxed max-w-2xl mx-auto">
                        {settings.policyNote}
                      </p>
                    </div>
                  )}

                  {/* Bottom Back to Top Action */}
                  <div className="mt-8 flex justify-center">
                    <button
                      type="button"
                      onClick={scrollToTop}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl border border-stone-300 bg-white text-sm font-medium text-stone-800 hover:bg-stone-50 transition-colors cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                      Back to Top
                    </button>
                  </div>
                </>
              )}
            </section>
          </>
        )}
      </main>

      {/* Quiet Editorial Footer with Admin Portal Link */}
      <footer className="border-t border-stone-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500">
          <div className="flex items-center gap-2">
            <span className="font-serif text-sm font-semibold tracking-[0.18em] text-[#141413]">
              LAAM
            </span>
            <span aria-hidden="true">·</span>
            <span>Return Guide</span>
          </div>

          <button
            type="button"
            onClick={onNavigateAdmin}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium text-stone-500 hover:text-[#141413] transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            Admin Portal
          </button>
        </div>
      </footer>

      {/* Full-Screen Screenshot Lightbox */}
      {lightboxIndex !== null && (
        <ScreenshotLightbox
          steps={visibleSteps}
          activeIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onChangeIndex={(next) => setLightboxIndex(next)}
        />
      )}
    </div>
  );
}
