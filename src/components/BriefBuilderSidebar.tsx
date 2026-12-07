import React from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { DECK_THEMES, SAMPLE_BRIEFS } from '../constants/deckThemes';
import type { DeckBriefInput, DeckThemeId, KeyMetricInput } from '../types/deck';

interface BriefBuilderSidebarProps {
  brief: DeckBriefInput;
  onChange: (next: DeckBriefInput) => void;
  onGenerate: () => void;
  isGenerating: boolean;
}

export const BriefBuilderSidebar: React.FC<BriefBuilderSidebarProps> = ({
  brief,
  onChange,
  onGenerate,
  isGenerating,
}) => {
  const updateField = <K extends keyof DeckBriefInput>(key: K, value: DeckBriefInput[K]) => {
    onChange({ ...brief, [key]: value });
  };

  const handleMetricChange = (
    id: string,
    field: keyof Omit<KeyMetricInput, 'id'>,
    value: string
  ) => {
    const updated = brief.metrics.map((m) => (m.id === id ? { ...m, [field]: value } : m));
    updateField('metrics', updated);
  };

  const addMetricRow = () => {
    const newRow: KeyMetricInput = {
      id: `metric-${Date.now()}`,
      label: '',
      value: '',
      delta: '',
      context: '',
    };
    updateField('metrics', [...brief.metrics, newRow]);
  };

  const removeMetricRow = (id: string) => {
    updateField(
      'metrics',
      brief.metrics.filter((m) => m.id !== id)
    );
  };

  const loadSample = (type: 'pitch' | 'qbr') => {
    onChange({
      ...SAMPLE_BRIEFS[type],
      metrics: SAMPLE_BRIEFS[type].metrics.map((m) => ({ ...m })),
    });
  };

  return (
    <aside className="w-full lg:w-[400px] xl:w-[420px] shrink-0 bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-5">
      {/* Header + Sample Loader */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">Deck Brief &amp; Metrics</h2>
        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => loadSample('pitch')}
            className="font-medium text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
          >
            Pitch sample
          </button>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <button
            type="button"
            onClick={() => loadSample('qbr')}
            className="font-medium text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
          >
            QBR sample
          </button>
        </div>
      </div>

      {/* Deck Type Segmented Control */}
      <div>
        <span className="block text-xs font-medium text-slate-600 mb-1.5">Presentation Format</span>
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => updateField('deckType', 'pitch')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              brief.deckType === 'pitch'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Customer Pitch
          </button>
          <button
            type="button"
            onClick={() => updateField('deckType', 'qbr')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              brief.deckType === 'qbr'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Quarterly Business Review
          </button>
        </div>
      </div>

      {/* Core Metadata */}
      <div className="space-y-3">
        <div>
          <label htmlFor="deck-title" className="block text-xs font-medium text-slate-700 mb-1">
            Deck Title
          </label>
          <input
            id="deck-title"
            type="text"
            value={brief.deckTitle}
            onChange={(e) => updateField('deckTitle', e.target.value)}
            placeholder="e.g. Acme Corp — Q4 Business Review"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="company-name" className="block text-xs font-medium text-slate-700 mb-1">
              Your Company
            </label>
            <input
              id="company-name"
              type="text"
              value={brief.companyName}
              onChange={(e) => updateField('companyName', e.target.value)}
              placeholder="Northstar"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>
          <div>
            <label htmlFor="customer-name" className="block text-xs font-medium text-slate-700 mb-1">
              Customer / Account
            </label>
            <input
              id="customer-name"
              type="text"
              value={brief.customerName}
              onChange={(e) => updateField('customerName', e.target.value)}
              placeholder="Meridian Logistics"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="timeframe" className="block text-xs font-medium text-slate-700 mb-1">
              Timeframe / Quarter
            </label>
            <input
              id="timeframe"
              type="text"
              value={brief.timeframe}
              onChange={(e) => updateField('timeframe', e.target.value)}
              placeholder="Q4 2026"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>
          <div>
            <label htmlFor="slide-count" className="block text-xs font-medium text-slate-700 mb-1">
              Slide Count
            </label>
            <select
              id="slide-count"
              value={brief.slideCount}
              onChange={(e) => updateField('slideCount', Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            >
              {[5, 6, 7, 8, 9, 10].map((n) => (
                <option key={n} value={n}>
                  {n} slides
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Product Brief */}
      <div className="space-y-3">
        <div>
          <label htmlFor="product-brief" className="block text-xs font-medium text-slate-700 mb-1">
            Product &amp; Account Brief
          </label>
          <textarea
            id="product-brief"
            rows={4}
            value={brief.productBrief}
            onChange={(e) => updateField('productBrief', e.target.value)}
            placeholder="Summarize what you are pitching or reviewing, customer context, core wins, and blockers..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600 resize-y"
          />
        </div>

        <div>
          <label htmlFor="key-goals" className="block text-xs font-medium text-slate-700 mb-1">
            Meeting Objective / Next Step Goal
          </label>
          <input
            id="key-goals"
            type="text"
            value={brief.keyGoals}
            onChange={(e) => updateField('keyGoals', e.target.value)}
            placeholder="e.g. Approve 150-seat pilot or align on Q1 expansion"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
          />
        </div>
      </div>

      {/* Key Metrics */}
      <div className="border-t border-slate-200 pt-4">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-semibold text-slate-800">
            Key Metrics ({brief.metrics.length})
          </span>
          <button
            type="button"
            onClick={addMetricRow}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add metric
          </button>
        </div>

        {brief.metrics.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">
            No metrics added yet. Add KPI rows to anchor your impact slides.
          </p>
        ) : (
          <div className="space-y-2.5">
            {brief.metrics.map((metric) => (
              <div
                key={metric.id}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={metric.label}
                    onChange={(e) => handleMetricChange(metric.id, 'label', e.target.value)}
                    placeholder="Metric label (e.g. Conversion Lift)"
                    aria-label="Metric label"
                    className="flex-1 min-w-0 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeMetricRow(metric.id)}
                    aria-label="Remove metric"
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={metric.value}
                    onChange={(e) => handleMetricChange(metric.id, 'value', e.target.value)}
                    placeholder="Value (e.g. +18.4%)"
                    aria-label="Metric value"
                    className="font-mono tabular-nums rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={metric.delta}
                    onChange={(e) => handleMetricChange(metric.id, 'delta', e.target.value)}
                    placeholder="Delta (e.g. +310 bps)"
                    aria-label="Metric delta"
                    className="font-mono tabular-nums rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={metric.context}
                  onChange={(e) => handleMetricChange(metric.id, 'context', e.target.value)}
                  placeholder="Context note (e.g. Mobile web checkout)"
                  aria-label="Metric context"
                  className="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Visual Theme Selector */}
      <div className="border-t border-slate-200 pt-4">
        <span className="block text-xs font-semibold text-slate-800 mb-2">Google Slides Theme</span>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(DECK_THEMES) as DeckThemeId[]).map((themeId) => {
            const theme = DECK_THEMES[themeId];
            const selected = brief.theme === themeId;
            return (
              <button
                key={themeId}
                type="button"
                onClick={() => updateField('theme', themeId)}
                className={`rounded-lg border p-2 text-left transition-colors cursor-pointer ${
                  selected
                    ? 'border-blue-600 bg-blue-50/50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1.5">
                  <span
                    className="w-3.5 h-3.5 rounded-xs border border-black/10"
                    style={{ backgroundColor: theme.coverBg }}
                  />
                  <span
                    className="w-3.5 h-3.5 rounded-xs border border-black/10"
                    style={{ backgroundColor: theme.accent }}
                  />
                  <span
                    className="w-3.5 h-3.5 rounded-xs border border-black/10"
                    style={{ backgroundColor: theme.canvasBg }}
                  />
                </div>
                <div className="text-[11px] font-medium text-slate-900 truncate">{theme.name}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Generate CTA */}
      <button
        type="button"
        onClick={onGenerate}
        disabled={isGenerating}
        className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
      >
        {isGenerating && <Loader2 className="w-4 h-4 animate-spin" />}
        <span>{isGenerating ? 'Structuring Deck...' : 'Generate Deck Structure'}</span>
      </button>
    </aside>
  );
};
