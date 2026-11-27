import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { ReturnStep } from '../types/guide';

interface ScreenshotLightboxProps {
  steps: ReturnStep[];
  activeIndex: number;
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
}

export function ScreenshotLightbox({
  steps,
  activeIndex,
  onClose,
  onChangeIndex,
}: ScreenshotLightboxProps) {
  const [zoomed, setZoomed] = useState(false);

  const currentStep = steps[activeIndex];
  const hasPrev = activeIndex > 0;
  const hasNext = activeIndex < steps.length - 1;

  useEffect(() => {
    setZoomed(false);
  }, [activeIndex]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && hasPrev) {
        onChangeIndex(activeIndex - 1);
      } else if (e.key === 'ArrowRight' && hasNext) {
        onChangeIndex(activeIndex + 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [activeIndex, hasNext, hasPrev, onChangeIndex, onClose]);

  if (!currentStep || !currentStep.screenshotUrl) {
    return null;
  }

  const stepNum = String(activeIndex + 1).padStart(2, '0');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Step ${stepNum}: ${currentStep.title} screenshot`}
      className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex flex-col"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4 px-4 sm:px-6 h-16 border-b border-white/10 shrink-0">
        <div className="min-w-0">
          <p className="font-mono text-xs text-stone-400 tabular-nums">
            STEP {stepNum} OF {String(steps.length).padStart(2, '0')}
          </p>
          <p className="text-sm sm:text-base font-medium text-white truncate">
            {currentStep.title}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-white/10 text-white text-xs sm:text-sm font-medium hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
          >
            {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
            <span className="hidden sm:inline">{zoomed ? 'Fit Screen' : 'Zoom In'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close full-screen viewer"
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Image Viewport */}
      <div
        className="flex-1 overflow-auto flex items-center justify-center p-4 sm:p-8"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        <img
          src={currentStep.screenshotUrl}
          alt={currentStep.screenshotAlt || currentStep.title}
          referrerPolicy="no-referrer"
          onClick={() => setZoomed((z) => !z)}
          className={`transition-transform duration-200 ease-out rounded-xl bg-white shadow-2xl select-none cursor-zoom-in ${
            zoomed
              ? 'max-w-none w-auto scale-100 cursor-zoom-out sm:max-w-[1100px]'
              : 'max-h-[calc(100vh-11rem)] w-auto max-w-full object-contain'
          }`}
          style={
            zoomed
              ? { maxHeight: 'none', width: 'min(95vw, 960px)', height: 'auto' }
              : undefined
          }
        />
      </div>

      {/* Bottom Prev / Next Bar */}
      {steps.length > 1 && (
        <div className="flex items-center justify-between gap-4 px-4 sm:px-6 h-16 border-t border-white/10 shrink-0">
          <button
            type="button"
            disabled={!hasPrev}
            onClick={() => hasPrev && onChangeIndex(activeIndex - 1)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-white/10 text-white text-sm font-medium hover:bg-white/20 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>
          <span className="text-xs text-stone-400 font-mono tabular-nums">
            {activeIndex + 1} / {steps.length}
          </span>
          <button
            type="button"
            disabled={!hasNext}
            onClick={() => hasNext && onChangeIndex(activeIndex + 1)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-white/10 text-white text-sm font-medium hover:bg-white/20 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
