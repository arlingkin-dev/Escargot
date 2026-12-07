import React, { useState } from 'react';
import { Loader2, Plus, Trash2, Wand2 } from 'lucide-react';
import type { SlideContent, SlideLayout } from '../types/deck';

interface SlideEditorPanelProps {
  slide: SlideContent;
  onUpdateSlide: (updated: SlideContent) => void;
  onRefineSlide: (instruction: string) => Promise<void>;
  isRefining: boolean;
}

const LAYOUT_OPTIONS: Array<{ value: SlideLayout; label: string }> = [
  { value: 'cover', label: 'Cover Slide' },
  { value: 'executive_summary', label: 'Executive Summary / Bullets' },
  { value: 'metrics_grid', label: 'Metrics Grid' },
  { value: 'two_column', label: 'Two-Column Comparison' },
  { value: 'timeline_roadmap', label: 'Timeline / Roadmap' },
  { value: 'closing', label: 'Closing / Next Steps' },
];

export const SlideEditorPanel: React.FC<SlideEditorPanelProps> = ({
  slide,
  onUpdateSlide,
  onRefineSlide,
  isRefining,
}) => {
  const [refineInstruction, setRefineInstruction] = useState('');

  const handleRefineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = refineInstruction.trim();
    if (!trimmed || isRefining) return;
    await onRefineSlide(trimmed);
    setRefineInstruction('');
  };

  const updateBullet = (index: number, value: string) => {
    const next = [...slide.bullets];
    next[index] = value;
    onUpdateSlide({ ...slide, bullets: next });
  };

  const addBullet = () => {
    onUpdateSlide({ ...slide, bullets: [...slide.bullets, 'New key takeaway point'] });
  };

  const removeBullet = (index: number) => {
    onUpdateSlide({
      ...slide,
      bullets: slide.bullets.filter((_, idx) => idx !== index),
    });
  };

  const updateMetric = (
    index: number,
    field: 'label' | 'value' | 'delta' | 'context',
    val: string
  ) => {
    const next = slide.metrics.map((m, idx) => (idx === index ? { ...m, [field]: val } : m));
    onUpdateSlide({ ...slide, metrics: next });
  };

  const updateColumnHeading = (colIndex: number, heading: string) => {
    const baseCols =
      slide.columns.length >= 2
        ? [...slide.columns]
        : [
            { heading: 'Current State', points: ['Point 1'] },
            { heading: 'Target Outcome', points: ['Point 1'] },
          ];
    baseCols[colIndex] = { ...baseCols[colIndex], heading };
    onUpdateSlide({ ...slide, columns: baseCols });
  };

  const updateColumnPoints = (colIndex: number, rawLines: string) => {
    const baseCols =
      slide.columns.length >= 2
        ? [...slide.columns]
        : [
            { heading: 'Current State', points: ['Point 1'] },
            { heading: 'Target Outcome', points: ['Point 1'] },
          ];
    baseCols[colIndex] = {
      ...baseCols[colIndex],
      points: rawLines.split('\n').filter((line) => line.trim().length > 0),
    };
    onUpdateSlide({ ...slide, columns: baseCols });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
      {/* AI Slide Refinement Bar */}
      <form
        onSubmit={handleRefineSubmit}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pb-4 border-b border-slate-200"
      >
        <input
          type="text"
          value={refineInstruction}
          onChange={(e) => setRefineInstruction(e.target.value)}
          placeholder="Refine this slide (e.g. Make headline sharper for CFO audience)"
          className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!refineInstruction.trim() || isRefining}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isRefining ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Wand2 className="w-3.5 h-3.5" />
          )}
          <span>{isRefining ? 'Refining...' : 'Refine Slide'}</span>
        </button>
      </form>

      {/* Core Slide Fields */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label htmlFor="slide-layout" className="block text-xs font-medium text-slate-700 mb-1">
            Layout Template
          </label>
          <select
            id="slide-layout"
            value={slide.layout}
            onChange={(e) => onUpdateSlide({ ...slide, layout: e.target.value as SlideLayout })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            {LAYOUT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label htmlFor="slide-kicker" className="block text-xs font-medium text-slate-700 mb-1">
            Section Kicker
          </label>
          <input
            id="slide-kicker"
            type="text"
            value={slide.kicker}
            onChange={(e) => onUpdateSlide({ ...slide, kicker: e.target.value })}
            className="w-full font-mono rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="slide-title" className="block text-xs font-medium text-slate-700 mb-1">
            Slide Headline
          </label>
          <input
            id="slide-title"
            type="text"
            value={slide.title}
            onChange={(e) => onUpdateSlide({ ...slide, title: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="slide-subtitle" className="block text-xs font-medium text-slate-700 mb-1">
            Subtitle / Framing Line
          </label>
          <input
            id="slide-subtitle"
            type="text"
            value={slide.subtitle}
            onChange={(e) => onUpdateSlide({ ...slide, subtitle: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Conditional Layout Body Editor */}
      {slide.layout === 'metrics_grid' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">Slide Metric Cards</span>
            {slide.metrics.length < 4 && (
              <button
                type="button"
                onClick={() =>
                  onUpdateSlide({
                    ...slide,
                    metrics: [
                      ...slide.metrics,
                      { label: 'New Metric', value: '0%', delta: '+0%', context: '' },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add card
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {slide.metrics.map((m, idx) => (
              <div key={idx} className="rounded-lg border border-slate-200 p-3 space-y-2 bg-slate-50">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={m.label}
                    onChange={(e) => updateMetric(idx, 'label', e.target.value)}
                    placeholder="Label"
                    className="flex-1 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSlide({
                        ...slide,
                        metrics: slide.metrics.filter((_, i) => i !== idx),
                      })
                    }
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    aria-label="Remove metric card"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={m.value}
                    onChange={(e) => updateMetric(idx, 'value', e.target.value)}
                    placeholder="Value"
                    className="font-mono tabular-nums rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    value={m.delta}
                    onChange={(e) => updateMetric(idx, 'delta', e.target.value)}
                    placeholder="Delta"
                    className="font-mono tabular-nums rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <input
                  type="text"
                  value={m.context}
                  onChange={(e) => updateMetric(idx, 'context', e.target.value)}
                  placeholder="Context"
                  className="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {slide.layout === 'two_column' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1].map((colIdx) => {
            const col = slide.columns[colIdx] || { heading: '', points: [] };
            return (
              <div key={colIdx} className="space-y-2 rounded-lg border border-slate-200 p-3 bg-slate-50">
                <label className="block text-xs font-medium text-slate-700">
                  Column {colIdx + 1} Heading
                </label>
                <input
                  type="text"
                  value={col.heading}
                  onChange={(e) => updateColumnHeading(colIdx, e.target.value)}
                  className="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900"
                />
                <label className="block text-xs font-medium text-slate-700">
                  Points (one per line)
                </label>
                <textarea
                  rows={4}
                  value={col.points.join('\n')}
                  onChange={(e) => updateColumnPoints(colIdx, e.target.value)}
                  className="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                />
              </div>
            );
          })}
        </div>
      )}

      {(slide.layout === 'executive_summary' ||
        slide.layout === 'timeline_roadmap' ||
        slide.layout === 'closing') && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">
              {slide.layout === 'timeline_roadmap' ? 'Roadmap Phases' : 'Bullet Points'}
            </span>
            <button
              type="button"
              onClick={addBullet}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add point
            </button>
          </div>
          <div className="space-y-2">
            {slide.bullets.map((b, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={b}
                  onChange={(e) => updateBullet(idx, e.target.value)}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeBullet(idx)}
                  aria-label="Delete point"
                  className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Callout & Speaker Notes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
        <div>
          <label htmlFor="slide-callout" className="block text-xs font-medium text-slate-700 mb-1">
            Bottom Takeaway Callout
          </label>
          <input
            id="slide-callout"
            type="text"
            value={slide.callout}
            onChange={(e) => onUpdateSlide({ ...slide, callout: e.target.value })}
            placeholder="Single key takeaway anchored at the bottom of the slide"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="slide-notes" className="block text-xs font-medium text-slate-700 mb-1">
            Presenter Speaker Notes
          </label>
          <textarea
            id="slide-notes"
            rows={2}
            value={slide.speakerNotes}
            onChange={(e) => onUpdateSlide({ ...slide, speakerNotes: e.target.value })}
            placeholder="Exported directly into Google Slides speaker notes..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none resize-y"
          />
        </div>
      </div>
    </div>
  );
};
