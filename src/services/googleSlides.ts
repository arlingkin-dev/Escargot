import { DECK_THEMES } from '../constants/deckThemes';
import type { DeckThemeSpec, GeneratedDeck, SlideContent } from '../types/deck';

interface RgbColor {
  red: number;
  green: number;
  blue: number;
}

function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '').trim();
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return {
    red: Number(r.toFixed(4)),
    green: Number(g.toFixed(4)),
    blue: Number(b.toFixed(4)),
  };
}

function ptSize(width: number, height: number) {
  return {
    width: { magnitude: width, unit: 'PT' },
    height: { magnitude: height, unit: 'PT' },
  };
}

function ptTransform(x: number, y: number) {
  return {
    scaleX: 1,
    scaleY: 1,
    translateX: x,
    translateY: y,
    unit: 'PT',
  };
}

function makeId(prefix: string, ...parts: Array<string | number>): string {
  return `${prefix}_${parts.join('_')}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
}

interface TextBoxOptions {
  objectId: string;
  pageId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  fontFamily?: string;
  fontSize: number;
  bold?: boolean;
  color: string;
  lineSpacing?: number;
  spaceBelow?: number;
  bulleted?: boolean;
  alignment?: 'START' | 'CENTER' | 'END';
}

function buildTextBoxRequests(opts: TextBoxOptions): Record<string, unknown>[] {
  const safeText = opts.text.trim();
  if (!safeText) return [];

  const reqs: Record<string, unknown>[] = [
    {
      createShape: {
        objectId: opts.objectId,
        shapeType: 'TEXT_BOX',
        elementProperties: {
          pageObjectId: opts.pageId,
          size: ptSize(opts.w, opts.h),
          transform: ptTransform(opts.x, opts.y),
        },
      },
    },
    {
      insertText: {
        objectId: opts.objectId,
        insertionIndex: 0,
        text: safeText,
      },
    },
    {
      updateTextStyle: {
        objectId: opts.objectId,
        textRange: { type: 'ALL' },
        style: {
          fontFamily: opts.fontFamily || 'Public Sans',
          fontSize: { magnitude: opts.fontSize, unit: 'PT' },
          bold: Boolean(opts.bold),
          foregroundColor: {
            opaqueColor: {
              rgbColor: hexToRgb(opts.color),
            },
          },
        },
        fields: 'fontFamily,fontSize,bold,foregroundColor',
      },
    },
  ];

  const paragraphStyle: Record<string, unknown> = {
    lineSpacing: opts.lineSpacing || 122,
  };
  const paragraphFields = ['lineSpacing'];

  if (opts.spaceBelow !== undefined) {
    paragraphStyle.spaceBelow = { magnitude: opts.spaceBelow, unit: 'PT' };
    paragraphFields.push('spaceBelow');
  }
  if (opts.alignment) {
    paragraphStyle.alignment = opts.alignment;
    paragraphFields.push('alignment');
  }

  reqs.push({
    updateParagraphStyle: {
      objectId: opts.objectId,
      textRange: { type: 'ALL' },
      style: paragraphStyle,
      fields: paragraphFields.join(','),
    },
  });

  if (opts.bulleted) {
    reqs.push({
      createParagraphBullets: {
        objectId: opts.objectId,
        textRange: { type: 'ALL' },
        bulletPreset: 'BULLET_DISC_CIRCLE_SQUARE',
      },
    });
  }

  return reqs;
}

interface RectOptions {
  objectId: string;
  pageId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fillColor: string;
  borderColor?: string;
  borderWeightPt?: number;
}

function buildRectRequests(opts: RectOptions): Record<string, unknown>[] {
  const shapeProperties: Record<string, unknown> = {
    shapeBackgroundFill: {
      solidFill: {
        color: { rgbColor: hexToRgb(opts.fillColor) },
      },
    },
  };
  const fields = ['shapeBackgroundFill.solidFill.color'];

  if (opts.borderColor) {
    shapeProperties.outline = {
      outlineFill: {
        solidFill: {
          color: { rgbColor: hexToRgb(opts.borderColor) },
        },
      },
      weight: { magnitude: opts.borderWeightPt || 1, unit: 'PT' },
    };
    fields.push('outline.outlineFill.solidFill.color', 'outline.weight');
  } else {
    shapeProperties.outline = {
      propertyState: 'NOT_RENDERED',
    };
    fields.push('outline.propertyState');
  }

  return [
    {
      createShape: {
        objectId: opts.objectId,
        shapeType: 'RECTANGLE',
        elementProperties: {
          pageObjectId: opts.pageId,
          size: ptSize(opts.w, opts.h),
          transform: ptTransform(opts.x, opts.y),
        },
      },
    },
    {
      updateShapeProperties: {
        objectId: opts.objectId,
        shapeProperties,
        fields: fields.join(','),
      },
    },
  ];
}

function buildSlideRequests(
  slide: SlideContent,
  index: number,
  deck: GeneratedDeck,
  theme: DeckThemeSpec,
  runPrefix: string
): { pageId: string; requests: Record<string, unknown>[] } {
  const pageId = makeId(runPrefix, 's', index);
  const requests: Record<string, unknown>[] = [];
  const isCover = slide.layout === 'cover' || slide.layout === 'closing';
  const bgHex = isCover ? theme.coverBg : theme.canvasBg;
  const titleHex = isCover ? theme.coverTitleColor : theme.titleColor;
  const bodyHex = isCover ? theme.coverBodyColor : theme.bodyColor;
  const mutedHex = isCover ? theme.coverBodyColor : theme.mutedColor;

  requests.push({
    createSlide: {
      objectId: pageId,
      insertionIndex: index,
      slideLayoutReference: {
        predefinedLayout: 'BLANK',
      },
    },
  });

  requests.push({
    updatePageProperties: {
      objectId: pageId,
      pageProperties: {
        pageBackgroundFill: {
          solidFill: {
            color: { rgbColor: hexToRgb(bgHex) },
          },
        },
      },
      fields: 'pageBackgroundFill.solidFill.color',
    },
  });

  // Top accent bar (4 PT)
  requests.push(
    ...buildRectRequests({
      objectId: makeId(runPrefix, index, 'bar'),
      pageId,
      x: 0,
      y: 0,
      w: 720,
      h: 4,
      fillColor: theme.accent,
    })
  );

  // Kicker
  requests.push(
    ...buildTextBoxRequests({
      objectId: makeId(runPrefix, index, 'kicker'),
      pageId,
      x: 48,
      y: isCover ? 54 : 26,
      w: 480,
      h: 22,
      text: slide.kicker || `${String(index + 1).padStart(2, '0')} · ${deck.companyName}`,
      fontFamily: 'JetBrains Mono',
      fontSize: 10,
      bold: true,
      color: isCover ? theme.coverBodyColor : theme.accent,
    })
  );

  // Slide counter top-right on content slides
  if (!isCover) {
    requests.push(
      ...buildTextBoxRequests({
        objectId: makeId(runPrefix, index, 'num'),
        pageId,
        x: 560,
        y: 26,
        w: 112,
        h: 22,
        text: `${deck.companyName} · ${index + 1}/${deck.slides.length}`,
        fontFamily: 'JetBrains Mono',
        fontSize: 9,
        color: mutedHex,
        alignment: 'END',
      })
    );
  }

  if (slide.layout === 'cover') {
    requests.push(
      ...buildTextBoxRequests({
        objectId: makeId(runPrefix, index, 'title'),
        pageId,
        x: 48,
        y: 96,
        w: 620,
        h: 110,
        text: slide.title,
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 30,
        bold: true,
        color: titleHex,
        lineSpacing: 115,
      })
    );

    if (slide.subtitle) {
      requests.push(
        ...buildTextBoxRequests({
          objectId: makeId(runPrefix, index, 'sub'),
          pageId,
          x: 48,
          y: 212,
          w: 580,
          h: 64,
          text: slide.subtitle,
          fontFamily: 'Public Sans',
          fontSize: 15,
          color: bodyHex,
          lineSpacing: 130,
        })
      );
    }

    // Metadata footer strip on cover
    const metaLine = [
      `Prepared by ${deck.companyName}`,
      deck.customerName ? `For ${deck.customerName}` : '',
      deck.timeframe,
    ]
      .filter(Boolean)
      .join('  ·  ');

    requests.push(
      ...buildRectRequests({
        objectId: makeId(runPrefix, index, 'div'),
        pageId,
        x: 48,
        y: 318,
        w: 624,
        h: 1,
        fillColor: theme.accent,
      })
    );

    requests.push(
      ...buildTextBoxRequests({
        objectId: makeId(runPrefix, index, 'meta'),
        pageId,
        x: 48,
        y: 332,
        w: 624,
        h: 28,
        text: metaLine,
        fontFamily: 'Public Sans',
        fontSize: 11,
        color: bodyHex,
      })
    );
  } else {
    // Standard content header
    requests.push(
      ...buildTextBoxRequests({
        objectId: makeId(runPrefix, index, 'title'),
        pageId,
        x: 48,
        y: 50,
        w: 624,
        h: 44,
        text: slide.title,
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 21,
        bold: true,
        color: titleHex,
        lineSpacing: 112,
      })
    );

    if (slide.subtitle) {
      requests.push(
        ...buildTextBoxRequests({
          objectId: makeId(runPrefix, index, 'sub'),
          pageId,
          x: 48,
          y: 94,
          w: 624,
          h: 32,
          text: slide.subtitle,
          fontFamily: 'Public Sans',
          fontSize: 12,
          color: mutedHex,
          lineSpacing: 120,
        })
      );
    }

    const contentTop = slide.subtitle ? 134 : 108;

    if (slide.layout === 'metrics_grid' && slide.metrics.length > 0) {
      const items = slide.metrics.slice(0, 4);
      const count = items.length;
      const cols = count <= 2 ? count : 2;
      const gap = 16;
      const cardW = (624 - gap * (cols - 1)) / cols;
      const rows = Math.ceil(count / cols);
      const cardH = rows === 1 ? 175 : 96;

      items.forEach((m, mIdx) => {
        const col = mIdx % cols;
        const row = Math.floor(mIdx / cols);
        const cx = 48 + col * (cardW + gap);
        const cy = contentTop + row * (cardH + 14);

        requests.push(
          ...buildRectRequests({
            objectId: makeId(runPrefix, index, 'mc', mIdx),
            pageId,
            x: cx,
            y: cy,
            w: cardW,
            h: cardH,
            fillColor: theme.surfaceBg,
            borderColor: theme.border,
            borderWeightPt: 1,
          })
        );

        requests.push(
          ...buildTextBoxRequests({
            objectId: makeId(runPrefix, index, 'ml', mIdx),
            pageId,
            x: cx + 14,
            y: cy + 12,
            w: cardW - 28,
            h: 20,
            text: m.label,
            fontFamily: 'Public Sans',
            fontSize: 10,
            bold: true,
            color: theme.mutedColor,
          })
        );

        requests.push(
          ...buildTextBoxRequests({
            objectId: makeId(runPrefix, index, 'mv', mIdx),
            pageId,
            x: cx + 14,
            y: cy + 32,
            w: cardW - 28,
            h: 32,
            text: m.delta ? `${m.value}   (${m.delta})` : m.value,
            fontFamily: 'JetBrains Mono',
            fontSize: 17,
            bold: true,
            color: theme.accent,
          })
        );

        if (m.context) {
          requests.push(
            ...buildTextBoxRequests({
              objectId: makeId(runPrefix, index, 'mx', mIdx),
              pageId,
              x: cx + 14,
              y: cy + 64,
              w: cardW - 28,
              h: 28,
              text: m.context,
              fontFamily: 'Public Sans',
              fontSize: 9.5,
              color: theme.bodyColor,
            })
          );
        }
      });
    } else if (slide.layout === 'two_column' && slide.columns.length >= 2) {
      const colW = 302;
      const colH = 200;
      slide.columns.slice(0, 2).forEach((col, cIdx) => {
        const cx = 48 + cIdx * (colW + 20);
        requests.push(
          ...buildRectRequests({
            objectId: makeId(runPrefix, index, 'tc', cIdx),
            pageId,
            x: cx,
            y: contentTop,
            w: colW,
            h: colH,
            fillColor: theme.surfaceBg,
            borderColor: theme.border,
            borderWeightPt: 1,
          })
        );

        requests.push(
          ...buildTextBoxRequests({
            objectId: makeId(runPrefix, index, 'th', cIdx),
            pageId,
            x: cx + 16,
            y: contentTop + 14,
            w: colW - 32,
            h: 24,
            text: col.heading,
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 13,
            bold: true,
            color: cIdx === 1 ? theme.accent : theme.titleColor,
          })
        );

        if (col.points.length > 0) {
          requests.push(
            ...buildTextBoxRequests({
              objectId: makeId(runPrefix, index, 'tp', cIdx),
              pageId,
              x: cx + 16,
              y: contentTop + 44,
              w: colW - 32,
              h: colH - 54,
              text: col.points.join('\n'),
              fontFamily: 'Public Sans',
              fontSize: 11,
              color: theme.bodyColor,
              spaceBelow: 8,
              bulleted: true,
            })
          );
        }
      });
    } else if (slide.layout === 'timeline_roadmap' && slide.bullets.length > 0) {
      const steps = slide.bullets.slice(0, 4);
      const gap = 14;
      const stepW = (624 - gap * (steps.length - 1)) / steps.length;
      steps.forEach((stepText, sIdx) => {
        const sx = 48 + sIdx * (stepW + gap);
        requests.push(
          ...buildRectRequests({
            objectId: makeId(runPrefix, index, 'rc', sIdx),
            pageId,
            x: sx,
            y: contentTop + 6,
            w: stepW,
            h: 186,
            fillColor: theme.surfaceBg,
            borderColor: theme.border,
            borderWeightPt: 1,
          })
        );
        requests.push(
          ...buildTextBoxRequests({
            objectId: makeId(runPrefix, index, 'rn', sIdx),
            pageId,
            x: sx + 12,
            y: contentTop + 18,
            w: stepW - 24,
            h: 20,
            text: `Phase 0${sIdx + 1}`,
            fontFamily: 'JetBrains Mono',
            fontSize: 10,
            bold: true,
            color: theme.accent,
          })
        );
        requests.push(
          ...buildTextBoxRequests({
            objectId: makeId(runPrefix, index, 'rt', sIdx),
            pageId,
            x: sx + 12,
            y: contentTop + 44,
            w: stepW - 24,
            h: 136,
            text: stepText,
            fontFamily: 'Public Sans',
            fontSize: 11,
            color: theme.bodyColor,
            lineSpacing: 128,
          })
        );
      });
    } else if (slide.bullets.length > 0) {
      requests.push(
        ...buildTextBoxRequests({
          objectId: makeId(runPrefix, index, 'bullets'),
          pageId,
          x: 48,
          y: contentTop + 4,
          w: 624,
          h: 196,
          text: slide.bullets.join('\n'),
          fontFamily: 'Public Sans',
          fontSize: 13,
          color: bodyHex,
          spaceBelow: 10,
          lineSpacing: 130,
          bulleted: true,
        })
      );
    }

    // Bottom takeaway / callout strip
    if (slide.callout) {
      requests.push(
        ...buildRectRequests({
          objectId: makeId(runPrefix, index, 'cb'),
          pageId,
          x: 48,
          y: 350,
          w: 624,
          h: 34,
          fillColor: isCover ? theme.accent : theme.accentSoft,
          borderColor: isCover ? undefined : theme.border,
          borderWeightPt: 1,
        })
      );

      requests.push(
        ...buildTextBoxRequests({
          objectId: makeId(runPrefix, index, 'ct'),
          pageId,
          x: 60,
          y: 357,
          w: 600,
          h: 22,
          text: slide.callout,
          fontFamily: 'Public Sans',
          fontSize: 10.5,
          bold: true,
          color: isCover ? '#FFFFFF' : theme.titleColor,
        })
      );
    }
  }

  return { pageId, requests };
}

async function applySpeakerNotes(
  presentationId: string,
  slideNotesByPageId: Map<string, string>,
  accessToken: string
): Promise<void> {
  if (slideNotesByPageId.size === 0) return;

  const getRes = await fetch(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!getRes.ok) return;

  const pres = (await getRes.json()) as {
    slides?: Array<{
      objectId?: string;
      slideProperties?: {
        notesPage?: {
          notesProperties?: {
            speakerNotesObjectId?: string;
          };
        };
      };
    }>;
  };

  const noteRequests: Record<string, unknown>[] = [];
  for (const s of pres.slides || []) {
    const pageId = s.objectId;
    const notesObjId = s.slideProperties?.notesPage?.notesProperties?.speakerNotesObjectId;
    if (pageId && notesObjId) {
      const noteText = slideNotesByPageId.get(pageId)?.trim();
      if (noteText) {
        noteRequests.push({
          insertText: {
            objectId: notesObjId,
            insertionIndex: 0,
            text: noteText,
          },
        });
      }
    }
  }

  if (noteRequests.length > 0) {
    await fetch(
      `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ requests: noteRequests }),
      }
    );
  }
}

export interface GoogleSlidesSyncResult {
  presentationId: string;
  presentationUrl: string;
  title: string;
  slideCount: number;
}

export async function fetchPresentationSummary(
  presentationId: string,
  accessToken: string
): Promise<{ presentationId: string; title: string; slideCount: number }> {
  const cleanId = extractPresentationId(presentationId);
  const res = await fetch(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(cleanId)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const msg =
      (errBody as { error?: { message?: string } })?.error?.message ||
      `Unable to access Google Slides presentation (${res.status}).`;
    throw new Error(msg);
  }

  const data = (await res.json()) as {
    presentationId: string;
    title: string;
    slides?: unknown[];
  };

  return {
    presentationId: data.presentationId,
    title: data.title || 'Untitled Presentation',
    slideCount: data.slides?.length || 0,
  };
}

export function extractPresentationId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/presentation\/d\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : trimmed;
}

export async function createGoogleSlidesDeck(
  deck: GeneratedDeck,
  accessToken: string
): Promise<GoogleSlidesSyncResult> {
  const createRes = await fetch('https://slides.googleapis.com/v1/presentations', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: deck.title,
    }),
  });

  if (!createRes.ok) {
    const errBody = await createRes.json().catch(() => ({}));
    const msg =
      (errBody as { error?: { message?: string } })?.error?.message ||
      `Google Slides creation failed (${createRes.status}).`;
    throw new Error(msg);
  }

  const created = (await createRes.json()) as {
    presentationId: string;
    title: string;
    slides?: Array<{ objectId: string }>;
  };

  const presentationId = created.presentationId;
  const initialSlideIds = (created.slides || []).map((s) => s.objectId).filter(Boolean);
  const theme = DECK_THEMES[deck.theme] || DECK_THEMES.executive_slate;
  const runPrefix = `dc${Date.now().toString(36).slice(-5)}`;

  const requests: Record<string, unknown>[] = [];
  const slideNotesByPageId = new Map<string, string>();

  deck.slides.forEach((slide, idx) => {
    const built = buildSlideRequests(slide, idx, deck, theme, runPrefix);
    requests.push(...built.requests);
    if (slide.speakerNotes) {
      slideNotesByPageId.set(built.pageId, slide.speakerNotes);
    }
  });

  for (const oldId of initialSlideIds) {
    requests.push({
      deleteObject: { objectId: oldId },
    });
  }

  const batchRes = await fetch(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ requests }),
    }
  );

  if (!batchRes.ok) {
    const errBody = await batchRes.json().catch(() => ({}));
    const msg =
      (errBody as { error?: { message?: string } })?.error?.message ||
      `Failed to populate slides (${batchRes.status}).`;
    throw new Error(msg);
  }

  await applySpeakerNotes(presentationId, slideNotesByPageId, accessToken);

  return {
    presentationId,
    presentationUrl: `https://docs.google.com/presentation/d/${presentationId}/edit`,
    title: created.title || deck.title,
    slideCount: deck.slides.length,
  };
}

export async function updateGoogleSlidesDeck(
  presentationIdInput: string,
  deck: GeneratedDeck,
  accessToken: string
): Promise<GoogleSlidesSyncResult> {
  const presentationId = extractPresentationId(presentationIdInput);
  const getRes = await fetch(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!getRes.ok) {
    const errBody = await getRes.json().catch(() => ({}));
    const msg =
      (errBody as { error?: { message?: string } })?.error?.message ||
      `Failed to load target presentation (${getRes.status}).`;
    throw new Error(msg);
  }

  const existing = (await getRes.json()) as {
    presentationId: string;
    title: string;
    slides?: Array<{ objectId: string }>;
  };

  const oldSlideIds = (existing.slides || []).map((s) => s.objectId).filter(Boolean);
  const theme = DECK_THEMES[deck.theme] || DECK_THEMES.executive_slate;
  const runPrefix = `du${Date.now().toString(36).slice(-5)}`;

  const requests: Record<string, unknown>[] = [];
  const slideNotesByPageId = new Map<string, string>();

  deck.slides.forEach((slide, idx) => {
    const built = buildSlideRequests(slide, idx, deck, theme, runPrefix);
    requests.push(...built.requests);
    if (slide.speakerNotes) {
      slideNotesByPageId.set(built.pageId, slide.speakerNotes);
    }
  });

  for (const oldId of oldSlideIds) {
    requests.push({
      deleteObject: { objectId: oldId },
    });
  }

  const batchRes = await fetch(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ requests }),
    }
  );

  if (!batchRes.ok) {
    const errBody = await batchRes.json().catch(() => ({}));
    const msg =
      (errBody as { error?: { message?: string } })?.error?.message ||
      `Failed to update presentation slides (${batchRes.status}).`;
    throw new Error(msg);
  }

  await applySpeakerNotes(presentationId, slideNotesByPageId, accessToken);

  return {
    presentationId,
    presentationUrl: `https://docs.google.com/presentation/d/${presentationId}/edit`,
    title: existing.title || deck.title,
    slideCount: deck.slides.length,
  };
}
