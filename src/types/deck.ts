export type DeckType = 'pitch' | 'qbr';

export type SlideLayout =
  | 'cover'
  | 'executive_summary'
  | 'metrics_grid'
  | 'two_column'
  | 'timeline_roadmap'
  | 'closing';

export type DeckThemeId = 'executive_slate' | 'cobalt_crisp' | 'warm_ivory';

export interface KeyMetricInput {
  id: string;
  label: string;
  value: string;
  delta: string;
  context: string;
}

export interface DeckBriefInput {
  deckType: DeckType;
  deckTitle: string;
  companyName: string;
  customerName: string;
  timeframe: string;
  productBrief: string;
  keyGoals: string;
  metrics: KeyMetricInput[];
  theme: DeckThemeId;
  slideCount: number;
}

export interface SlideMetricItem {
  label: string;
  value: string;
  delta: string;
  context: string;
}

export interface SlideColumn {
  heading: string;
  points: string[];
}

export interface SlideContent {
  id: string;
  slideNumber: number;
  layout: SlideLayout;
  kicker: string;
  title: string;
  subtitle: string;
  bullets: string[];
  metrics: SlideMetricItem[];
  columns: SlideColumn[];
  callout: string;
  speakerNotes: string;
}

export interface GeneratedDeck {
  id: string;
  deckType: DeckType;
  title: string;
  companyName: string;
  customerName: string;
  timeframe: string;
  theme: DeckThemeId;
  executiveThesis: string;
  slides: SlideContent[];
  createdAt: string;
  googleSlidesId?: string;
  googleSlidesUrl?: string;
  lastSyncedAt?: string;
}

export interface DeckThemeSpec {
  id: DeckThemeId;
  name: string;
  description: string;
  canvasBg: string;
  coverBg: string;
  surfaceBg: string;
  border: string;
  titleColor: string;
  coverTitleColor: string;
  bodyColor: string;
  coverBodyColor: string;
  mutedColor: string;
  accent: string;
  accentSoft: string;
}
