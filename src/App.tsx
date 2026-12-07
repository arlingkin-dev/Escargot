import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  FilePlus2,
  Layers,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { BriefBuilderSidebar } from './components/BriefBuilderSidebar';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { SlideEditorPanel } from './components/SlideEditorPanel';
import { SlidePreviewStage } from './components/SlidePreviewStage';
import { UpdateSlidesModal } from './components/UpdateSlidesModal';
import { DECK_THEMES, SAMPLE_BRIEFS } from './constants/deckThemes';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/firebaseAuth';
import { createGoogleSlidesDeck, updateGoogleSlidesDeck } from './services/googleSlides';
import type {
  DeckBriefInput,
  GeneratedDeck,
  SlideContent,
} from './types/deck';

type ActiveTab = 'studio' | 'outline' | 'history';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('studio');
  const [brief, setBrief] = useState<DeckBriefInput>(() => ({
    ...SAMPLE_BRIEFS.pitch,
    metrics: SAMPLE_BRIEFS.pitch.metrics.map((m) => ({ ...m })),
  }));

  const [decks, setDecks] = useState<GeneratedDeck[]>([]);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [selectedSlideIndex, setSelectedSlideIndex] = useState<number>(0);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Google Workspace Auth state
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);

  // Update Confirmation Modal
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState<boolean>(false);

  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser, token) => {
        setUser(authedUser);
        setAccessToken(token);
        setNeedsAuth(false);
      },
      () => {
        setAccessToken(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const activeDeck = decks.find((d) => d.id === activeDeckId) || null;
  const activeSlide =
    activeDeck && activeDeck.slides[selectedSlideIndex]
      ? activeDeck.slides[selectedSlideIndex]
      : null;

  // Keep theme synced if user changes theme selector while viewing a deck
  useEffect(() => {
    if (!activeDeck) return;
    if (activeDeck.theme !== brief.theme) {
      setDecks((prev) =>
        prev.map((d) => (d.id === activeDeck.id ? { ...d, theme: brief.theme } : d))
      );
    }
  }, [brief.theme, activeDeck]);

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setErrorBanner(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setAccessToken(result.accessToken);
        setNeedsAuth(false);
      }
    } catch (err: unknown) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    setStatusNotice(null);
  };

  const generateDeckFromBrief = async (targetBrief: DeckBriefInput) => {
    setIsGenerating(true);
    setErrorBanner(null);
    setStatusNotice(null);

    try {
      const res = await fetch('/api/decks/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(targetBrief),
      });

      const payload = (await res.json()) as {
        deckTitle?: string;
        executiveThesis?: string;
        slides?: SlideContent[];
        error?: string;
      };

      if (!res.ok) {
        throw new Error(payload.error || `Generation failed (${res.status}).`);
      }

      const newDeck: GeneratedDeck = {
        id: `deck-${Date.now()}`,
        deckType: targetBrief.deckType,
        title: payload.deckTitle || targetBrief.deckTitle || 'Untitled Deck',
        companyName: targetBrief.companyName || 'Our Company',
        customerName: targetBrief.customerName || 'Customer',
        timeframe: targetBrief.timeframe || 'Q4 2026',
        theme: targetBrief.theme,
        executiveThesis: payload.executiveThesis || '',
        slides: payload.slides || [],
        createdAt: new Date().toISOString(),
      };

      setDecks((prev) => [newDeck, ...prev]);
      setActiveDeckId(newDeck.id);
      setSelectedSlideIndex(0);
      setActiveTab('studio');
    } catch (err: unknown) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to generate presentation structure.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleQuickSampleGenerate = async (type: 'pitch' | 'qbr') => {
    const sample: DeckBriefInput = {
      ...SAMPLE_BRIEFS[type],
      metrics: SAMPLE_BRIEFS[type].metrics.map((m) => ({ ...m })),
    };
    setBrief(sample);
    await generateDeckFromBrief(sample);
  };

  const updateActiveDeck = (updater: (deck: GeneratedDeck) => GeneratedDeck) => {
    if (!activeDeck) return;
    setDecks((prev) => prev.map((d) => (d.id === activeDeck.id ? updater(d) : d)));
  };

  const handleUpdateSlide = (updatedSlide: SlideContent) => {
    updateActiveDeck((deck) => ({
      ...deck,
      slides: deck.slides.map((s, idx) => (idx === selectedSlideIndex ? updatedSlide : s)),
    }));
  };

  const handleMoveSlide = (fromIdx: number, direction: -1 | 1) => {
    if (!activeDeck) return;
    const toIdx = fromIdx + direction;
    if (toIdx < 0 || toIdx >= activeDeck.slides.length) return;

    const reordered = [...activeDeck.slides];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);

    const renumbered = reordered.map((s, i) => ({ ...s, slideNumber: i + 1 }));
    updateActiveDeck((deck) => ({ ...deck, slides: renumbered }));
    setSelectedSlideIndex(toIdx);
  };

  const handleAddSlide = () => {
    if (!activeDeck) return;
    const newIndex = activeDeck.slides.length;
    const newSlide: SlideContent = {
      id: `slide-${Date.now()}`,
      slideNumber: newIndex + 1,
      layout: 'executive_summary',
      kicker: `${String(newIndex + 1).padStart(2, '0')} · Additional Detail`,
      title: 'Supporting Customer Proof & Key Takeaways',
      subtitle: 'Add a framing statement for this section.',
      bullets: [
        'Primary customer outcome or operational milestone',
        'Quantified impact or implementation timeline',
        'Clear next action for stakeholders',
      ],
      metrics: [],
      columns: [],
      callout: 'Key takeaway anchored to customer priorities.',
      speakerNotes: '',
    };

    updateActiveDeck((deck) => ({
      ...deck,
      slides: [...deck.slides, newSlide],
    }));
    setSelectedSlideIndex(newIndex);
  };

  const handleDeleteSlide = (index: number) => {
    if (!activeDeck || activeDeck.slides.length <= 1) return;
    const nextSlides = activeDeck.slides
      .filter((_, idx) => idx !== index)
      .map((s, i) => ({ ...s, slideNumber: i + 1 }));
    updateActiveDeck((deck) => ({ ...deck, slides: nextSlides }));
    setSelectedSlideIndex(Math.max(0, Math.min(selectedSlideIndex, nextSlides.length - 1)));
  };

  const handleRefineSlide = async (instruction: string) => {
    if (!activeDeck || !activeSlide) return;
    setIsRefining(true);
    setErrorBanner(null);

    try {
      const res = await fetch('/api/decks/refine-slide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deckType: activeDeck.deckType,
          companyName: activeDeck.companyName,
          customerName: activeDeck.customerName,
          instruction,
          slide: activeSlide,
        }),
      });

      const payload = (await res.json()) as { slide?: Partial<SlideContent>; error?: string };
      if (!res.ok || !payload.slide) {
        throw new Error(payload.error || 'Failed to refine slide.');
      }

      const refined: SlideContent = {
        ...activeSlide,
        layout: payload.slide.layout || activeSlide.layout,
        kicker: payload.slide.kicker ?? activeSlide.kicker,
        title: payload.slide.title ?? activeSlide.title,
        subtitle: payload.slide.subtitle ?? activeSlide.subtitle,
        bullets: Array.isArray(payload.slide.bullets)
          ? payload.slide.bullets
          : activeSlide.bullets,
        metrics: Array.isArray(payload.slide.metrics)
          ? payload.slide.metrics
          : activeSlide.metrics,
        columns: Array.isArray(payload.slide.columns)
          ? payload.slide.columns
          : activeSlide.columns,
        callout: payload.slide.callout ?? activeSlide.callout,
        speakerNotes: payload.slide.speakerNotes ?? activeSlide.speakerNotes,
      };

      handleUpdateSlide(refined);
      setStatusNotice(`Refined Slide ${selectedSlideIndex + 1}.`);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to refine slide.');
    } finally {
      setIsRefining(false);
    }
  };

  const handleAuthErrorIfExpired = (message: string) => {
    const lower = message.toLowerCase();
    if (lower.includes('401') || lower.includes('unauthenticated') || lower.includes('invalid authentication')) {
      clearAccessToken();
      setAccessToken(null);
      setNeedsAuth(true);
      return 'Your Google session expired. Sign in with Google again to continue.';
    }
    return message;
  };

  const handleCreateGoogleSlides = async () => {
    if (!activeDeck) return;
    const token = getAccessToken() || accessToken;
    if (!token) {
      setNeedsAuth(true);
      setErrorBanner('Sign in with Google to create a presentation in Google Slides.');
      return;
    }

    setIsExporting(true);
    setErrorBanner(null);
    setStatusNotice(null);

    try {
      const result = await createGoogleSlidesDeck(activeDeck, token);
      updateActiveDeck((deck) => ({
        ...deck,
        googleSlidesId: result.presentationId,
        googleSlidesUrl: result.presentationUrl,
        lastSyncedAt: new Date().toISOString(),
      }));
      setStatusNotice(
        `Created "${result.title}" in Google Slides with ${result.slideCount} formatted slides.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create Google Slides deck.';
      setErrorBanner(handleAuthErrorIfExpired(msg));
    } finally {
      setIsExporting(false);
    }
  };

  const handleConfirmUpdateGoogleSlides = async (targetPresentationId: string) => {
    if (!activeDeck) return;
    const token = getAccessToken() || accessToken;
    if (!token) {
      setNeedsAuth(true);
      throw new Error('Sign in with Google first to update the presentation.');
    }

    setErrorBanner(null);
    setStatusNotice(null);
    try {
      const result = await updateGoogleSlidesDeck(targetPresentationId, activeDeck, token);
      updateActiveDeck((deck) => ({
        ...deck,
        googleSlidesId: result.presentationId,
        googleSlidesUrl: result.presentationUrl,
        lastSyncedAt: new Date().toISOString(),
      }));
      setStatusNotice(
        `Updated "${result.title}" in Google Slides (${result.slideCount} slides synced).`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update Google Slides deck.';
      throw new Error(handleAuthErrorIfExpired(msg));
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('studio');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Deckcraft
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            aria-label="Primary"
            className="hidden sm:flex items-center gap-7 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => setActiveTab('studio')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'studio'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Slide Studio
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('outline')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'outline'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Deck Outline
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'history'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Deck Library
            </button>
          </nav>

          {/* Zone 3: Single primary action / Google auth */}
          <div className="flex items-center shrink-0">
            {needsAuth || !accessToken ? (
              <GoogleSignInButton
                onClick={() => void handleGoogleLogin()}
                disabled={isLoggingIn}
                label={isLoggingIn ? 'Signing in...' : 'Sign in with Google'}
              />
            ) : (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="max-w-[160px] truncate">
                  {user?.email || user?.displayName || 'Google Connected'}
                </span>
                <LogOut className="w-3.5 h-3.5 text-slate-500" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {/* Mobile Tab Switcher */}
        <div className="flex sm:hidden items-center gap-1 p-1 bg-slate-200/70 rounded-lg mb-4">
          {(['studio', 'outline', 'history'] as ActiveTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md capitalize whitespace-nowrap ${
                activeTab === tab ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {tab === 'studio' ? 'Studio' : tab === 'outline' ? 'Outline' : 'Library'}
            </button>
          ))}
        </div>

        {/* Status / Error Notifications */}
        {errorBanner && (
          <div
            role="alert"
            className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="text-xs font-medium text-red-700 hover:underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {statusNotice && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{statusNotice}</span>
            </div>
            {activeDeck?.googleSlidesUrl && (
              <a
                href={activeDeck.googleSlidesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900 underline hover:text-emerald-700 whitespace-nowrap"
              >
                Open in Google Slides
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}

        {/* History View */}
        {activeTab === 'history' ? (
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h1 className="text-lg font-semibold text-slate-900">Session Deck Library</h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Decks structured in this session and their synced Google Slides links.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('studio')}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap cursor-pointer"
              >
                Back to Studio
              </button>
            </div>

            {decks.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-slate-200 rounded-lg space-y-3">
                <p className="text-sm text-slate-600">
                  No presentations generated yet in this session.
                </p>
                <button
                  type="button"
                  onClick={() => void handleQuickSampleGenerate('pitch')}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  Generate Sample Pitch Deck
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 pr-4">Presentation Title</th>
                      <th className="py-2.5 px-4">Type</th>
                      <th className="py-2.5 px-4">Account</th>
                      <th className="py-2.5 px-4 text-right">Slides</th>
                      <th className="py-2.5 px-4">Google Slides</th>
                      <th className="py-2.5 pl-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {decks.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4 font-medium text-slate-900">{d.title}</td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {d.deckType === 'qbr' ? 'QBR' : 'Customer Pitch'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">{d.customerName}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                          {d.slides.length}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {d.googleSlidesUrl ? (
                            <a
                              href={d.googleSlidesUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                            >
                              Open Presentation
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="text-slate-400">Draft only</span>
                          )}
                        </td>
                        <td className="py-3 pl-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveDeckId(d.id);
                              setSelectedSlideIndex(0);
                              setActiveTab('studio');
                            }}
                            className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                          >
                            Open in Studio
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : (
          /* Main Two-Column Studio & Outline Layout */
          <div className="flex flex-col lg:flex-row items-start gap-6">
            {/* Left Sidebar: Brief & Metrics Input */}
            <BriefBuilderSidebar
              brief={brief}
              onChange={setBrief}
              onGenerate={() => void generateDeckFromBrief(brief)}
              isGenerating={isGenerating}
            />

            {/* Right Main Viewport */}
            <div className="flex-1 min-w-0 w-full space-y-5">
              {!activeDeck ? (
                /* Empty / Onboarding State */
                <section className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 space-y-6">
                  <div className="max-w-2xl space-y-2.5">
                    <span className="font-mono text-xs font-medium text-blue-700">
                      Customer Pitch &amp; QBR Builder
                    </span>
                    <h1
                      className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
                      style={{ textWrap: 'balance' }}
                    >
                      Turn a short brief and key metrics into a structured Google Slides deck
                    </h1>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Enter your product narrative and measurable KPIs on the left, generate a
                      multi-slide narrative arc, edit individual slides in 16:9 preview, and export
                      directly to Google Slides with speaker notes.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
                      <div className="font-mono text-xs font-semibold text-blue-700">01 · Brief</div>
                      <div className="text-sm font-semibold text-slate-900">
                        Anchor in real metrics
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Supply conversion lift, cost savings, uptime, or adoption metrics alongside
                        customer context.
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
                      <div className="font-mono text-xs font-semibold text-blue-700">
                        02 · Structure
                      </div>
                      <div className="text-sm font-semibold text-slate-900">
                        Review 16:9 slide layouts
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Edit headlines, metric scorecards, two-column comparisons, and presenter
                        notes directly.
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
                      <div className="font-mono text-xs font-semibold text-blue-700">
                        03 · Google Slides
                      </div>
                      <div className="text-sm font-semibold text-slate-900">
                        Create or update decks
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Sign in with Google to generate a formatted Google Slides file or refresh
                        an existing presentation.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => void handleQuickSampleGenerate('pitch')}
                      disabled={isGenerating}
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                    >
                      {isGenerating && <Loader2 className="w-4 h-4 animate-spin" />}
                      Generate Sample Pitch Deck
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleQuickSampleGenerate('qbr')}
                      disabled={isGenerating}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                    >
                      Generate Sample QBR Deck
                    </button>
                  </div>
                </section>
              ) : (
                /* Populated Deck Studio / Outline */
                <>
                  {/* Deck Action Bar */}
                  <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <input
                        type="text"
                        value={activeDeck.title}
                        onChange={(e) =>
                          updateActiveDeck((d) => ({ ...d, title: e.target.value }))
                        }
                        aria-label="Presentation title"
                        className="w-full font-display text-lg font-bold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-blue-600 focus:outline-none pb-0.5"
                      />
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>
                          {activeDeck.deckType === 'qbr'
                            ? 'Quarterly Business Review'
                            : 'Customer Pitch'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{activeDeck.slides.length} slides</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeDeck.customerName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{DECK_THEMES[activeDeck.theme]?.name || 'Executive Slate'}</span>
                      </div>
                      {activeDeck.executiveThesis && (
                        <p className="text-xs text-slate-600 pt-1 max-w-2xl">
                          {activeDeck.executiveThesis}
                        </p>
                      )}
                    </div>

                    {/* Google Slides Sync Controls */}
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      {needsAuth || !accessToken ? (
                        <GoogleSignInButton
                          onClick={() => void handleGoogleLogin()}
                          disabled={isLoggingIn}
                          label={isLoggingIn ? 'Connecting...' : 'Sign in with Google to Export'}
                        />
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleCreateGoogleSlides()}
                            disabled={isExporting}
                            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                          >
                            {isExporting ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <FilePlus2 className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {isExporting ? 'Exporting...' : 'Create in Google Slides'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setIsUpdateModalOpen(true)}
                            disabled={isExporting}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Update Existing Deck</span>
                          </button>

                          {activeDeck.googleSlidesUrl && (
                            <a
                              href={activeDeck.googleSlidesUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-100 whitespace-nowrap"
                            >
                              <span>Open Slides</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </>
                      )}
                    </div>
                  </section>

                  {activeTab === 'outline' ? (
                    /* Outline Table View */
                    <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Layers className="w-4 h-4 text-slate-500" />
                          <h2 className="text-sm font-semibold text-slate-900">
                            Slide Sequence &amp; Speaker Notes
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={handleAddSlide}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add slide
                        </button>
                      </div>

                      <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                        {activeDeck.slides.map((s, idx) => (
                          <div
                            key={s.id}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 text-xs text-slate-500">
                                <span className="font-mono font-semibold text-blue-700 tabular-nums">
                                  {String(idx + 1).padStart(2, '0')}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="capitalize">{s.layout.replace('_', ' ')}</span>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{s.kicker}</span>
                              </div>
                              <div className="text-sm font-semibold text-slate-900">{s.title}</div>
                              {s.speakerNotes && (
                                <p className="text-xs text-slate-600 line-clamp-2">
                                  Notes: {s.speakerNotes}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleMoveSlide(idx, -1)}
                                disabled={idx === 0}
                                aria-label="Move slide up"
                                className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveSlide(idx, 1)}
                                disabled={idx === activeDeck.slides.length - 1}
                                aria-label="Move slide down"
                                className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedSlideIndex(idx);
                                  setActiveTab('studio');
                                }}
                                className="rounded border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSlide(idx)}
                                disabled={activeDeck.slides.length <= 1}
                                aria-label="Delete slide"
                                className="p-1.5 rounded border border-slate-200 bg-white text-slate-400 hover:text-red-600 disabled:opacity-40 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  ) : (
                    /* Studio View: Filmstrip + 16:9 Stage + Slide Editor */
                    <>
                      {/* Slide Selector Filmstrip */}
                      <section className="bg-white border border-slate-200 rounded-xl p-3">
                        <div className="flex items-center gap-2 overflow-x-auto pb-1">
                          {activeDeck.slides.map((s, idx) => {
                            const isSelected = idx === selectedSlideIndex;
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => setSelectedSlideIndex(idx)}
                                className={`shrink-0 w-44 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'border-blue-600 bg-blue-50/60'
                                    : 'border-slate-200 bg-white hover:border-slate-300'
                                }`}
                              >
                                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mb-1">
                                  <span
                                    className={
                                      isSelected ? 'font-semibold text-blue-700' : 'text-slate-500'
                                    }
                                  >
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  <span className="text-slate-400 capitalize truncate max-w-[110px]">
                                    {s.layout.replace('_', ' ')}
                                  </span>
                                </div>
                                <div className="text-xs font-medium text-slate-900 truncate">
                                  {s.title}
                                </div>
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={handleAddSlide}
                            className="shrink-0 h-[62px] px-3.5 rounded-lg border border-dashed border-slate-300 text-xs font-medium text-slate-600 hover:border-blue-600 hover:text-blue-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Add slide
                          </button>
                        </div>
                      </section>

                      {/* 16:9 Slide Preview Stage */}
                      {activeSlide && (
                        <>
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs text-slate-500 px-1">
                              <span>
                                Slide {selectedSlideIndex + 1} of {activeDeck.slides.length} ·{' '}
                                <span className="capitalize">
                                  {activeSlide.layout.replace('_', ' ')}
                                </span>
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleMoveSlide(selectedSlideIndex, -1)}
                                  disabled={selectedSlideIndex === 0}
                                  className="hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                                >
                                  Move left
                                </button>
                                <span aria-hidden="true">·</span>
                                <button
                                  type="button"
                                  onClick={() => handleMoveSlide(selectedSlideIndex, 1)}
                                  disabled={selectedSlideIndex === activeDeck.slides.length - 1}
                                  className="hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                                >
                                  Move right
                                </button>
                                <span aria-hidden="true">·</span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSlide(selectedSlideIndex)}
                                  disabled={activeDeck.slides.length <= 1}
                                  className="text-red-600 hover:underline disabled:opacity-40 cursor-pointer"
                                >
                                  Delete slide
                                </button>
                              </div>
                            </div>

                            <SlidePreviewStage
                              deck={activeDeck}
                              slide={activeSlide}
                              slideIndex={selectedSlideIndex}
                              totalSlides={activeDeck.slides.length}
                            />
                          </div>

                          {/* Slide Content & Refinement Editor */}
                          <SlideEditorPanel
                            slide={activeSlide}
                            onUpdateSlide={handleUpdateSlide}
                            onRefineSlide={handleRefineSlide}
                            isRefining={isRefining}
                          />
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Mandatory Confirmation Modal for Updating Existing Google Slides */}
      {activeDeck && (
        <UpdateSlidesModal
          isOpen={isUpdateModalOpen}
          initialPresentationId={activeDeck.googleSlidesId || ''}
          newSlideCount={activeDeck.slides.length}
          newDeckTitle={activeDeck.title}
          accessToken={getAccessToken() || accessToken}
          onClose={() => setIsUpdateModalOpen(false)}
          onConfirmUpdate={handleConfirmUpdateGoogleSlides}
        />
      )}
    </div>
  );
}
