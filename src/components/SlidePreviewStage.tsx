import React from 'react';
import { DECK_THEMES } from '../constants/deckThemes';
import type { GeneratedDeck, SlideContent } from '../types/deck';

interface SlidePreviewStageProps {
  deck: GeneratedDeck;
  slide: SlideContent;
  slideIndex: number;
  totalSlides: number;
}

export const SlidePreviewStage: React.FC<SlidePreviewStageProps> = ({
  deck,
  slide,
  slideIndex,
  totalSlides,
}) => {
  const theme = DECK_THEMES[deck.theme] || DECK_THEMES.executive_slate;
  const isDarkSlide = slide.layout === 'cover' || slide.layout === 'closing';
  const bg = isDarkSlide ? theme.coverBg : theme.canvasBg;
  const titleColor = isDarkSlide ? theme.coverTitleColor : theme.titleColor;
  const bodyColor = isDarkSlide ? theme.coverBodyColor : theme.bodyColor;
  const mutedColor = isDarkSlide ? theme.coverBodyColor : theme.mutedColor;

  return (
    <div
      className="relative w-full aspect-video rounded-xl border overflow-hidden shadow-xs select-text flex flex-col justify-between"
      style={{
        backgroundColor: bg,
        borderColor: isDarkSlide ? 'rgba(255,255,255,0.12)' : theme.border,
      }}
    >
      {/* Top 4px accent strip matching Google Slides output */}
      <div
        className="h-1.5 w-full shrink-0"
        style={{ backgroundColor: theme.accent }}
      />

      <div className="flex-1 flex flex-col justify-between px-7 py-5 sm:px-10 sm:py-7 overflow-hidden">
        {/* Top Kicker Row */}
        <div className="flex items-center justify-between gap-4">
          <span
            className="font-mono text-[11px] font-semibold tracking-wide truncate"
            style={{ color: isDarkSlide ? theme.coverBodyColor : theme.accent }}
          >
            {slide.kicker || `${String(slideIndex + 1).padStart(2, '0')} · ${deck.companyName}`}
          </span>
          {!isDarkSlide && (
            <span
              className="font-mono text-[11px] tabular-nums shrink-0"
              style={{ color: mutedColor }}
            >
              {deck.companyName} · {slideIndex + 1}/{totalSlides}
            </span>
          )}
        </div>

        {/* Cover Layout */}
        {slide.layout === 'cover' ? (
          <div className="my-auto py-4 flex flex-col gap-4 max-w-3xl">
            <h2
              className="text-2xl sm:text-3xl lg:text-[34px] font-bold leading-tight tracking-tight"
              style={{ color: titleColor, textWrap: 'balance' }}
            >
              {slide.title}
            </h2>
            {slide.subtitle && (
              <p
                className="text-sm sm:text-base leading-relaxed max-w-2xl"
                style={{ color: bodyColor }}
              >
                {slide.subtitle}
              </p>
            )}
          </div>
        ) : (
          /* Content Slides */
          <div className="flex-1 flex flex-col justify-start pt-3 gap-4 overflow-hidden">
            <div className="space-y-1">
              <h2
                className="text-lg sm:text-2xl font-bold leading-snug tracking-tight"
                style={{ color: titleColor, textWrap: 'balance' }}
              >
                {slide.title}
              </h2>
              {slide.subtitle && (
                <p
                  className="text-xs sm:text-sm leading-snug"
                  style={{ color: mutedColor }}
                >
                  {slide.subtitle}
                </p>
              )}
            </div>

            {/* Metrics Grid */}
            {slide.layout === 'metrics_grid' && slide.metrics.length > 0 && (
              <div
                className={`grid gap-3 pt-1 ${
                  slide.metrics.length <= 2 ? 'grid-cols-2' : 'grid-cols-2'
                }`}
              >
                {slide.metrics.slice(0, 4).map((m, idx) => (
                  <div
                    key={`${m.label}-${idx}`}
                    className="rounded-lg border p-3.5 sm:p-4 flex flex-col justify-between"
                    style={{
                      backgroundColor: theme.surfaceBg,
                      borderColor: theme.border,
                    }}
                  >
                    <div
                      className="text-[11px] font-medium truncate"
                      style={{ color: theme.mutedColor }}
                    >
                      {m.label}
                    </div>
                    <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                      <span
                        className="font-mono text-lg sm:text-2xl font-bold tabular-nums"
                        style={{ color: theme.accent }}
                      >
                        {m.value}
                      </span>
                      {m.delta && (
                        <span
                          className="font-mono text-[11px] font-medium tabular-nums"
                          style={{ color: theme.titleColor }}
                        >
                          ({m.delta})
                        </span>
                      )}
                    </div>
                    {m.context && (
                      <p
                        className="mt-1 text-[11px] leading-snug line-clamp-2"
                        style={{ color: theme.bodyColor }}
                      >
                        {m.context}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Two Column Layout */}
            {slide.layout === 'two_column' && slide.columns.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 flex-1 min-h-0">
                {slide.columns.slice(0, 2).map((col, idx) => (
                  <div
                    key={`${col.heading}-${idx}`}
                    className="rounded-lg border p-4 flex flex-col gap-2 overflow-hidden"
                    style={{
                      backgroundColor: theme.surfaceBg,
                      borderColor: theme.border,
                    }}
                  >
                    <h3
                      className="text-xs sm:text-sm font-semibold"
                      style={{ color: idx === 1 ? theme.accent : theme.titleColor }}
                    >
                      {col.heading}
                    </h3>
                    <ul className="space-y-1.5 text-xs sm:text-[13px] leading-snug">
                      {col.points.slice(0, 4).map((pt, pIdx) => (
                        <li
                          key={pIdx}
                          className="flex items-start gap-2"
                          style={{ color: theme.bodyColor }}
                        >
                          <span
                            className="mt-1.5 h-1.5 w-1.5 rounded-xs shrink-0"
                            style={{ backgroundColor: theme.accent }}
                            aria-hidden="true"
                          />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            {/* Timeline Roadmap Layout */}
            {slide.layout === 'timeline_roadmap' && slide.bullets.length > 0 && (
              <div
                className="grid gap-3 pt-1 flex-1 min-h-0"
                style={{
                  gridTemplateColumns: `repeat(${Math.min(Math.max(slide.bullets.length, 1), 4)}, minmax(0, 1fr))`,
                }}
              >
                {slide.bullets.slice(0, 4).map((step, sIdx) => (
                  <div
                    key={sIdx}
                    className="rounded-lg border p-3.5 flex flex-col gap-2"
                    style={{
                      backgroundColor: theme.surfaceBg,
                      borderColor: theme.border,
                    }}
                  >
                    <span
                      className="font-mono text-[11px] font-semibold tabular-nums"
                      style={{ color: theme.accent }}
                    >
                      Phase 0{sIdx + 1}
                    </span>
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: theme.bodyColor }}
                    >
                      {step}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Executive Summary / Closing / Fallback Bullets */}
            {(slide.layout === 'executive_summary' ||
              slide.layout === 'closing' ||
              (slide.layout === 'metrics_grid' && slide.metrics.length === 0) ||
              (slide.layout === 'two_column' && slide.columns.length === 0) ||
              (slide.layout === 'timeline_roadmap' && slide.bullets.length === 0)) &&
              slide.bullets.length > 0 && (
                <ul className="space-y-2.5 pt-2 max-w-3xl">
                  {slide.bullets.slice(0, 5).map((bullet, bIdx) => (
                    <li
                      key={bIdx}
                      className="flex items-start gap-3 text-xs sm:text-sm leading-relaxed"
                      style={{ color: bodyColor }}
                    >
                      <span
                        className="mt-2 h-1.5 w-1.5 rounded-xs shrink-0"
                        style={{
                          backgroundColor: isDarkSlide ? '#FFFFFF' : theme.accent,
                        }}
                        aria-hidden="true"
                      />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}
          </div>
        )}

        {/* Bottom Footer / Callout */}
        {slide.layout === 'cover' ? (
          <div
            className="pt-3 border-t flex items-center justify-between text-xs"
            style={{
              borderColor: theme.accent,
              color: bodyColor,
            }}
          >
            <span>
              {[
                `Prepared by ${deck.companyName}`,
                deck.customerName ? `For ${deck.customerName}` : '',
                deck.timeframe,
              ]
                .filter(Boolean)
                .join('  ·  ')}
            </span>
          </div>
        ) : slide.callout ? (
          <div
            className="mt-3 rounded-md border px-3.5 py-2 text-xs font-medium truncate"
            style={{
              backgroundColor: isDarkSlide ? theme.accent : theme.accentSoft,
              borderColor: isDarkSlide ? 'transparent' : theme.border,
              color: isDarkSlide ? '#FFFFFF' : theme.titleColor,
            }}
          >
            {slide.callout}
          </div>
        ) : (
          <div className="h-2" />
        )}
      </div>
    </div>
  );
};
