import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  Eye,
  FileText,
  GripVertical,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react';
import type { ReturnStep } from '../../types/guide';

interface SortableStepCardProps {
  step: ReturnStep;
  displayIndex: number;
  totalCount: number;
  dragEnabled: boolean;
  onEdit: (step: ReturnStep) => void;
  onDelete: (step: ReturnStep) => void;
  onPreview: (step: ReturnStep) => void;
  onToggleStatus: (step: ReturnStep) => void;
  onMove: (index: number, direction: 'up' | 'down') => void;
}

export function SortableStepCard({
  step,
  displayIndex,
  totalCount,
  dragEnabled,
  onEdit,
  onDelete,
  onPreview,
  onToggleStatus,
  onMove,
}: SortableStepCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: step.id, disabled: !dragEnabled });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const stepNum = String(displayIndex + 1).padStart(2, '0');
  const isPublished = step.status === 'published';

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`bg-white border rounded-2xl p-4 sm:p-5 transition-shadow ${
        isDragging
          ? 'border-[#141413] shadow-xl z-20 relative opacity-95'
          : 'border-stone-200 hover:border-stone-300'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        {/* Left Drag Handle + Step Number */}
        <div className="flex items-center justify-between sm:justify-start gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {dragEnabled && (
              <button
                type="button"
                aria-label={`Drag to reorder Step ${stepNum}`}
                {...attributes}
                {...listeners}
                className="min-w-[40px] min-h-[40px] rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none"
              >
                <GripVertical className="w-4 h-4" />
              </button>
            )}
            <span className="font-mono text-xs font-semibold tracking-wider text-stone-500 uppercase tabular-nums">
              STEP {stepNum}
            </span>
          </div>

          {/* Mobile Move Up/Down */}
          {dragEnabled && (
            <div className="flex sm:hidden items-center gap-1">
              <button
                type="button"
                disabled={displayIndex === 0}
                onClick={() => onMove(displayIndex, 'up')}
                aria-label="Move step up"
                className="min-w-[38px] min-h-[38px] rounded-lg border border-stone-200 flex items-center justify-center text-stone-600 disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={displayIndex === totalCount - 1}
                onClick={() => onMove(displayIndex, 'down')}
                aria-label="Move step down"
                className="min-w-[38px] min-h-[38px] rounded-lg border border-stone-200 flex items-center justify-center text-stone-600 disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Screenshot Thumbnail */}
        <div className="shrink-0">
          {step.screenshotUrl ? (
            <button
              type="button"
              onClick={() => onPreview(step)}
              className="w-full sm:w-24 h-40 sm:h-28 rounded-xl border border-stone-200 bg-[#FAF9F7] p-1.5 flex items-center justify-center overflow-hidden hover:border-stone-400 transition-colors cursor-zoom-in"
              aria-label={`Preview screenshot for ${step.title}`}
            >
              <img
                src={step.screenshotUrl}
                alt={step.screenshotAlt || step.title}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain rounded-lg"
              />
            </button>
          ) : (
            <div className="w-full sm:w-24 h-24 sm:h-28 rounded-xl border border-dashed border-stone-300 bg-[#FAF9F7] flex flex-col items-center justify-center text-stone-400 text-xs gap-1">
              <ImageIcon className="w-5 h-5" />
              <span>No image</span>
            </div>
          )}
        </div>

        {/* Content Details */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-1.5">
            <h3 className="font-serif text-xl font-semibold text-[#141413] truncate max-w-full">
              {step.title}
            </h3>
            <span className="text-stone-300 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span
              className={`inline-flex items-center gap-1 text-xs font-medium ${
                isPublished ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {isPublished ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <FileText className="w-3.5 h-3.5" />
              )}
              {isPublished ? 'Published' : 'Draft'}
            </span>
          </div>

          <p className="text-sm text-stone-600 line-clamp-2 leading-relaxed mb-3">
            {step.description}
          </p>

          {step.additionalNotes && step.additionalNotes.trim().length > 0 && (
            <p className="text-xs text-stone-500 truncate mb-3">
              Note: {step.additionalNotes}
            </p>
          )}

          {/* Action Row */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-100">
            <button
              type="button"
              onClick={() => onEdit(step)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-stone-200 bg-white text-xs font-medium text-stone-800 hover:bg-stone-50 transition-colors cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit
            </button>

            <button
              type="button"
              onClick={() => onPreview(step)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-stone-200 bg-white text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              Preview
            </button>

            <button
              type="button"
              onClick={() => onToggleStatus(step)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-stone-200 bg-white text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors cursor-pointer"
            >
              {isPublished ? 'Move to Draft' : 'Publish'}
            </button>

            {dragEnabled && (
              <div className="hidden sm:flex items-center gap-1 ml-1">
                <button
                  type="button"
                  disabled={displayIndex === 0}
                  onClick={() => onMove(displayIndex, 'up')}
                  aria-label="Move step up"
                  className="min-w-[36px] min-h-[36px] rounded-lg border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-stone-50 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={displayIndex === totalCount - 1}
                  onClick={() => onMove(displayIndex, 'down')}
                  aria-label="Move step down"
                  className="min-w-[36px] min-h-[36px] rounded-lg border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-stone-50 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => onDelete(step)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-red-200 bg-white text-xs font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer ml-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
