import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { extractPresentationId, fetchPresentationSummary } from '../services/googleSlides';

interface UpdateSlidesModalProps {
  isOpen: boolean;
  initialPresentationId?: string;
  newSlideCount: number;
  newDeckTitle: string;
  accessToken: string | null;
  onClose: () => void;
  onConfirmUpdate: (presentationId: string) => Promise<void>;
}

export const UpdateSlidesModal: React.FC<UpdateSlidesModalProps> = ({
  isOpen,
  initialPresentationId = '',
  newSlideCount,
  newDeckTitle,
  accessToken,
  onClose,
  onConfirmUpdate,
}) => {
  const [targetInput, setTargetInput] = useState(initialPresentationId);
  const [lookupState, setLookupState] = useState<{
    loading: boolean;
    error: string | null;
    summary: { presentationId: string; title: string; slideCount: number } | null;
  }>({ loading: false, error: null, summary: null });
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTargetInput(initialPresentationId);
      setLookupState({ loading: false, error: null, summary: null });
      if (initialPresentationId && accessToken) {
        void handleLookup(initialPresentationId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialPresentationId]);

  if (!isOpen) return null;

  const handleLookup = async (idOrUrl: string) => {
    if (!accessToken) {
      setLookupState({
        loading: false,
        error: 'Sign in with Google first to inspect the target presentation.',
        summary: null,
      });
      return;
    }

    const cleanId = extractPresentationId(idOrUrl);
    if (!cleanId) {
      setLookupState({
        loading: false,
        error: 'Enter a valid Google Slides presentation URL or ID.',
        summary: null,
      });
      return;
    }

    setLookupState({ loading: true, error: null, summary: null });
    try {
      const summary = await fetchPresentationSummary(cleanId, accessToken);
      setLookupState({ loading: false, error: null, summary });
    } catch (err: unknown) {
      setLookupState({
        loading: false,
        error: err instanceof Error ? err.message : 'Unable to locate presentation.',
        summary: null,
      });
    }
  };

  const handleConfirm = async () => {
    if (!lookupState.summary || isUpdating) return;
    setIsUpdating(true);
    try {
      await onConfirmUpdate(lookupState.summary.presentationId);
      onClose();
    } catch (err: unknown) {
      setLookupState((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : 'Update failed.',
      }));
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-slides-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 shadow-lg p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-lg bg-amber-50 p-2 text-amber-700 border border-amber-200">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="update-slides-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                Confirm Google Slides Overwrite
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Updating an existing Google Slides deck replaces all current slides inside that
                presentation with your newly generated {newSlideCount} slides.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="target-slides-id"
            className="block text-xs font-medium text-slate-700"
          >
            Target Google Slides URL or Presentation ID
          </label>
          <div className="flex items-center gap-2">
            <input
              id="target-slides-id"
              type="text"
              value={targetInput}
              onChange={(e) => {
                setTargetInput(e.target.value);
                setLookupState({ loading: false, error: null, summary: null });
              }}
              placeholder="https://docs.google.com/presentation/d/..."
              className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleLookup(targetInput)}
              disabled={!targetInput.trim() || lookupState.loading}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              {lookupState.loading ? 'Checking...' : 'Verify Deck'}
            </button>
          </div>
        </div>

        {lookupState.error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {lookupState.error}
          </div>
        )}

        {lookupState.summary && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
            <div className="font-semibold text-slate-900">Target Presentation Verified</div>
            <div className="grid grid-cols-3 gap-2 text-slate-600">
              <span>Existing Title:</span>
              <span className="col-span-2 font-medium text-slate-900 truncate">
                {lookupState.summary.title}
              </span>
              <span>Current Slides:</span>
              <span className="col-span-2 font-mono tabular-nums text-slate-900">
                {lookupState.summary.slideCount} slide(s) will be replaced
              </span>
              <span>Incoming Deck:</span>
              <span className="col-span-2 font-medium text-slate-900 truncate">
                {newDeckTitle} ({newSlideCount} slides)
              </span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={!lookupState.summary || isUpdating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isUpdating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isUpdating ? 'Updating Google Slides...' : 'Confirm & Overwrite Slides'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
