import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { FIELD_LIMITS, type ReturnStep, type ReturnStepInput, type StepStatus } from '../../types/guide';
import { optimizeScreenshotFile } from '../../utils/imageOptimizer';

interface StepEditorModalProps {
  open: boolean;
  editingStep: ReturnStep | null;
  displayStepNumber: number;
  onClose: () => void;
  onSave: (input: ReturnStepInput, stepId?: string) => Promise<void>;
}

export function StepEditorModal({
  open,
  editingStep,
  displayStepNumber,
  onClose,
  onSave,
}: StepEditorModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [screenshotAlt, setScreenshotAlt] = useState('');
  const [screenshotWidth, setScreenshotWidth] = useState(0);
  const [screenshotHeight, setScreenshotHeight] = useState(0);
  const [screenshotSizeKb, setScreenshotSizeKb] = useState(0);
  const [status, setStatus] = useState<StepStatus>('published');

  const [optimizing, setOptimizing] = useState(false);
  const [optimizationNote, setOptimizationNote] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingStep) {
      setTitle(editingStep.title);
      setDescription(editingStep.description);
      setAdditionalNotes(editingStep.additionalNotes || '');
      setScreenshotUrl(editingStep.screenshotUrl || '');
      setScreenshotAlt(editingStep.screenshotAlt || '');
      setScreenshotWidth(editingStep.screenshotWidth || 0);
      setScreenshotHeight(editingStep.screenshotHeight || 0);
      setScreenshotSizeKb(editingStep.screenshotSizeKb || 0);
      setStatus(editingStep.status);
    } else {
      setTitle('');
      setDescription('');
      setAdditionalNotes('');
      setScreenshotUrl('');
      setScreenshotAlt('');
      setScreenshotWidth(0);
      setScreenshotHeight(0);
      setScreenshotSizeKb(0);
      setStatus('published');
    }
    setOptimizationNote(null);
    setError(null);
  }, [editingStep, open]);

  if (!open) return null;

  const formattedNum = String(displayStepNumber).padStart(2, '0');

  const handleFileProcess = async (file: File) => {
    setError(null);
    setOptimizationNote(null);
    setOptimizing(true);
    try {
      const result = await optimizeScreenshotFile(file);
      setScreenshotUrl(result.dataUrl);
      setScreenshotWidth(result.width);
      setScreenshotHeight(result.height);
      setScreenshotSizeKb(result.sizeKb);
      if (!screenshotAlt.trim() && title.trim()) {
        setScreenshotAlt(`${title.trim()} screenshot`);
      }
      setOptimizationNote(
        `Optimized from ${result.originalSizeKb} KB to ${result.sizeKb} KB (${result.width}×${result.height}px)`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process screenshot.');
    } finally {
      setOptimizing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileProcess(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileProcess(file);
    }
  };

  const handleRemoveImage = () => {
    setScreenshotUrl('');
    setScreenshotAlt('');
    setScreenshotWidth(0);
    setScreenshotHeight(0);
    setScreenshotSizeKb(0);
    setOptimizationNote(null);
  };

  const handleSubmit = async (targetStatus: StepStatus) => {
    setError(null);
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();

    if (!cleanTitle) {
      setError('Please enter a step title.');
      return;
    }
    if (!cleanDesc) {
      setError('Please enter step instructions.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          title: cleanTitle,
          description: cleanDesc,
          additionalNotes: additionalNotes.trim(),
          screenshotUrl,
          screenshotAlt: screenshotAlt.trim() || `${cleanTitle} screenshot`,
          screenshotWidth,
          screenshotHeight,
          screenshotSizeKb,
          status: targetStatus,
        },
        editingStep?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save step. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="step-editor-title"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="bg-white border border-stone-200 rounded-t-3xl sm:rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-stone-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <p className="font-mono text-xs text-stone-500 uppercase tracking-wider tabular-nums">
              STEP {formattedNum} · {editingStep ? 'Edit Step' : 'New Step'}
            </p>
            <h2 id="step-editor-title" className="font-serif text-xl sm:text-2xl font-semibold text-[#141413]">
              {editingStep ? 'Update Return Step' : 'Add Return Step'}
            </h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close step editor"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Step Title */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="step-title-input" className="text-sm font-medium text-stone-800">
                Step Title <span className="text-red-600">*</span>
              </label>
              <span className="text-xs text-stone-400 font-mono tabular-nums">
                {title.length}/{FIELD_LIMITS.titleMax}
              </span>
            </div>
            <input
              id="step-title-input"
              type="text"
              maxLength={FIELD_LIMITS.titleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Open the LAAM App & Sign In"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm text-[#141413] placeholder:text-stone-400 focus:outline-none focus:border-[#141413]"
            />
          </div>

          {/* Step Description */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="step-desc-input" className="text-sm font-medium text-stone-800">
                Instructions <span className="text-red-600">*</span>
              </label>
              <span className="text-xs text-stone-400 font-mono tabular-nums">
                {description.length}/{FIELD_LIMITS.descriptionMax}
              </span>
            </div>
            <textarea
              id="step-desc-input"
              rows={4}
              maxLength={FIELD_LIMITS.descriptionMax}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write clear, mobile-friendly instructions for the customer..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm text-[#141413] placeholder:text-stone-400 leading-relaxed focus:outline-none focus:border-[#141413]"
            />
          </div>

          {/* Screenshot Upload & Preview */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-sm font-medium text-stone-800">Screenshot</span>
              <span className="text-xs text-stone-500">PNG, JPG, JPEG, or WEBP</span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />

            {optimizing ? (
              <div className="border border-stone-200 rounded-2xl p-8 bg-[#FAF9F7] flex flex-col items-center justify-center text-center">
                <Loader2 className="w-6 h-6 text-[#141413] animate-spin mb-2" />
                <p className="text-sm font-medium text-stone-800">Optimizing screenshot...</p>
                <p className="text-xs text-stone-500 mt-1">
                  Preserving aspect ratio and crisp readability
                </p>
              </div>
            ) : screenshotUrl ? (
              <div className="border border-stone-200 rounded-2xl p-4 bg-[#FAF9F7]">
                <div className="flex justify-center mb-4">
                  <img
                    src={screenshotUrl}
                    alt={screenshotAlt || 'Uploaded step screenshot preview'}
                    referrerPolicy="no-referrer"
                    className="max-h-72 w-auto max-w-full object-contain rounded-xl border border-stone-200 bg-white"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-200">
                  <div className="text-xs text-stone-600 tabular-nums">
                    {optimizationNote ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        {optimizationNote}
                      </span>
                    ) : screenshotWidth > 0 ? (
                      <span>
                        {screenshotWidth}×{screenshotHeight}px · {screenshotSizeKb} KB
                      </span>
                    ) : (
                      <span>Saved screenshot ready</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-stone-300 bg-white text-xs font-medium text-stone-800 hover:bg-stone-50 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-red-200 bg-white text-xs font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`border-2 border-dashed rounded-2xl p-7 text-center cursor-pointer transition-colors ${
                  dragActive
                    ? 'border-[#141413] bg-stone-100'
                    : 'border-stone-300 bg-[#FAF9F7] hover:border-stone-400'
                }`}
              >
                <div className="w-11 h-11 rounded-xl bg-white border border-stone-200 flex items-center justify-center mx-auto mb-3 text-stone-700">
                  <ImagePlus className="w-5 h-5" />
                </div>
                <p className="text-sm font-medium text-stone-800 mb-1">
                  Click to upload or drag & drop screenshot
                </p>
                <p className="text-xs text-stone-500">
                  Large phone or desktop screenshots are automatically optimized while staying sharp
                </p>
              </div>
            )}
          </div>

          {/* Screenshot Alt Text */}
          {screenshotUrl && (
            <div>
              <label htmlFor="step-alt-input" className="block text-sm font-medium text-stone-800 mb-1.5">
                Screenshot Description (Alt Text)
              </label>
              <input
                id="step-alt-input"
                type="text"
                maxLength={FIELD_LIMITS.screenshotAltMax}
                value={screenshotAlt}
                onChange={(e) => setScreenshotAlt(e.target.value)}
                placeholder="Brief description for screen readers"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-stone-300 text-sm text-[#141413] placeholder:text-stone-400 focus:outline-none focus:border-[#141413]"
              />
            </div>
          )}

          {/* Optional Additional Notes */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="step-notes-input" className="text-sm font-medium text-stone-800">
                Additional Notes <span className="text-stone-400 font-normal">(Optional)</span>
              </label>
              <span className="text-xs text-stone-400 font-mono tabular-nums">
                {additionalNotes.length}/{FIELD_LIMITS.additionalNotesMax}
              </span>
            </div>
            <textarea
              id="step-notes-input"
              rows={2}
              maxLength={FIELD_LIMITS.additionalNotesMax}
              value={additionalNotes}
              onChange={(e) => setAdditionalNotes(e.target.value)}
              placeholder="e.g., Ensure all tags and original packaging are intact."
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm text-[#141413] placeholder:text-stone-400 leading-relaxed focus:outline-none focus:border-[#141413]"
            />
          </div>

          {/* Status Selector */}
          <div>
            <span className="block text-sm font-medium text-stone-800 mb-2">Visibility Status</span>
            <div className="inline-flex items-center gap-1 p-1 bg-stone-100 rounded-xl">
              <button
                type="button"
                onClick={() => setStatus('published')}
                className={`min-h-[38px] px-4 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  status === 'published'
                    ? 'bg-white text-[#141413] shadow-xs'
                    : 'text-stone-600 hover:text-[#141413]'
                }`}
              >
                Published
              </button>
              <button
                type="button"
                onClick={() => setStatus('draft')}
                className={`min-h-[38px] px-4 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  status === 'draft'
                    ? 'bg-white text-[#141413] shadow-xs'
                    : 'text-stone-600 hover:text-[#141413]'
                }`}
              >
                Draft
              </button>
            </div>
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-5 sm:px-6 py-4 border-t border-stone-200 bg-[#FAF9F7] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            disabled={saving || optimizing}
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border border-stone-300 bg-white text-sm font-medium text-stone-700 hover:bg-stone-50 transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              disabled={saving || optimizing}
              onClick={() => handleSubmit('draft')}
              className="min-h-[44px] px-4 rounded-xl border border-stone-300 bg-white text-sm font-medium text-stone-800 hover:bg-stone-50 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {saving && status === 'draft' ? 'Saving...' : 'Save as Draft'}
            </button>
            <button
              type="button"
              disabled={saving || optimizing}
              onClick={() => handleSubmit('published')}
              className="min-h-[44px] px-5 rounded-xl bg-[#141413] text-white text-sm font-medium hover:bg-stone-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {saving ? 'Saving...' : editingStep ? 'Save & Publish' : 'Publish Step'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
