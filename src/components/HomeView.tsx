import React from 'react';
import {
  BookOpen,
  Camera,
  ChevronRight,
  Layers,
  Play,
  TrendingUp,
  Upload,
} from 'lucide-react';
import type { FlashcardDeck } from '../types';

interface HomeViewProps {
  userName: string;
  decks: FlashcardDeck[];
  onStartCameraScan: () => void;
  onStartUploadScan: () => void;
  onOpenDeck: (deck: FlashcardDeck) => void;
  onStudyDeck: (deck: FlashcardDeck) => void;
  onViewAllDecks: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  userName,
  decks,
  onStartCameraScan,
  onStartUploadScan,
  onOpenDeck,
  onStudyDeck,
  onViewAllDecks,
}) => {
  const totalCardsGenerated = decks.reduce((sum, d) => sum + d.totalCards, 0);
  const totalKnownCards = decks.reduce((sum, d) => sum + d.knownCards, 0);
  const overallProgress =
    totalCardsGenerated > 0 ? Math.round((totalKnownCards / totalCardsGenerated) * 100) : 0;

  const recentDecks = decks.slice(0, 4);

  return (
    <div className="space-y-8">
      {/* Hero Action Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#161A3E] via-[#11142D] to-[#0D1026] border border-white/10 p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-center gap-3">
              <img
                src="/src/assets/images/snap_study_emblem_1796694045085.jpg"
                alt="Snap-to-Study AI logo"
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-2xl object-cover border border-white/10"
              />
              <div>
                <p className="text-sm font-semibold text-white">Snap-to-Study AI</p>
                <p className="text-xs text-slate-400">Hello, {userName}</p>
              </div>
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
                Ready to turn your notes into knowledge?
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                Capture any textbook page, lecture slide, or handwritten sheet to generate 20 organized study flashcards in seconds.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={onStartCameraScan}
                className="min-h-[52px] px-6 rounded-2xl bg-gradient-to-r from-violet-600 to-blue-600 text-white font-semibold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-lg shadow-violet-600/30 hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-5 h-5" />
                <span>Scan Notes</span>
              </button>
              <button
                type="button"
                onClick={onStartUploadScan}
                className="min-h-[52px] px-6 rounded-2xl bg-[#191D3D] border border-white/15 text-slate-100 font-semibold text-sm sm:text-base flex items-center justify-center gap-2.5 hover:bg-white/10 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-5 h-5 text-sky-300" />
                <span>Upload Image</span>
              </button>
            </div>
          </div>

          {/* Right Quick Visual Preview */}
          <div className="lg:col-span-5">
            <div className="bg-[#0B0E23] border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Sample Study Scan</span>
                <span className="font-mono-nums">20 cards ready</span>
              </div>
              <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#161936]">
                <img
                  src="/src/assets/images/sample_biology_notes_1796694047936.jpg"
                  alt="Sample handwritten cellular respiration study notes"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090B1A]/90 via-[#090B1A]/20 to-transparent flex items-end p-3.5">
                  <div className="flex items-center justify-between w-full gap-3">
                    <div>
                      <p className="text-sm font-semibold text-white">Cellular Respiration Notes</p>
                      <p className="text-xs text-slate-300">Handwritten · Biology</p>
                    </div>
                    <button
                      type="button"
                      onClick={onStartCameraScan}
                      className="min-h-[40px] px-3.5 rounded-xl bg-white/15 backdrop-blur-sm text-xs font-semibold text-white hover:bg-white/25 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Try Scan
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Study Metrics Row */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#11142D] border border-white/10 rounded-2xl p-5 flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs text-slate-400">Total Flashcards Generated</p>
            <p className="text-2xl sm:text-3xl font-bold text-white font-mono-nums">
              {totalCardsGenerated}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-violet-500/15 text-violet-300 flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#11142D] border border-white/10 rounded-2xl p-5 flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs text-slate-400">My Flashcard Collections</p>
            <p className="text-2xl sm:text-3xl font-bold text-white font-mono-nums">
              {decks.length}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-blue-500/15 text-sky-300 flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#11142D] border border-white/10 rounded-2xl p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-400">Study Progress</p>
            <span className="text-xs text-slate-300 font-mono-nums">
              {totalKnownCards}/{totalCardsGenerated} known
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <p className="text-2xl sm:text-3xl font-bold text-white font-mono-nums">
              {overallProgress}%
            </p>
            <TrendingUp className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all duration-300"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
        </div>
      </section>

      {/* Recently Created Flashcards & Collections */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white">
              Recently Created Flashcards
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Jump back into a saved collection or inspect cards
            </p>
          </div>
          {decks.length > 0 && (
            <button
              type="button"
              onClick={onViewAllDecks}
              className="min-h-[44px] px-3 text-sm font-semibold text-sky-300 hover:text-sky-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>View all</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {recentDecks.length === 0 ? (
          <div className="bg-[#11142D] border border-white/10 rounded-3xl p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-violet-500/15 text-violet-300 flex items-center justify-center mx-auto">
              <Camera className="w-7 h-7" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-base font-semibold text-white">No flashcard decks yet</h3>
              <p className="text-sm text-slate-400">
                Tap Scan Notes to photograph a textbook page or test our built-in biology notes sample.
              </p>
            </div>
            <button
              type="button"
              onClick={onStartCameraScan}
              className="min-h-[46px] px-5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white text-sm font-semibold inline-flex items-center gap-2 hover:brightness-110 transition-all cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Scan Your First Notes</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentDecks.map((deck) => {
              const pct =
                deck.totalCards > 0
                  ? Math.round((deck.knownCards / deck.totalCards) * 100)
                  : 0;
              return (
                <div
                  key={deck.id}
                  className="bg-[#11142D] border border-white/10 rounded-2xl p-4 flex gap-4 items-center hover:border-violet-500/40 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenDeck(deck)}
                    className="w-16 h-20 rounded-xl overflow-hidden bg-[#191D3D] shrink-0 flex items-center justify-center cursor-pointer"
                  >
                    {deck.sourceThumbnail ? (
                      <img
                        src={deck.sourceThumbnail}
                        alt={deck.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <BookOpen className="w-6 h-6 text-indigo-300" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenDeck(deck)}
                      className="text-left block w-full cursor-pointer"
                    >
                      <h3 className="text-base font-semibold text-white truncate">
                        {deck.title}
                      </h3>
                    </button>
                    <p className="text-xs text-slate-400 truncate">
                      <span>{deck.subject}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-nums">{deck.totalCards} cards</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-nums">{pct}% known</span>
                    </p>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onStudyDeck(deck)}
                    aria-label={`Study ${deck.title}`}
                    className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-violet-600/20 border border-violet-500/30 text-violet-200 hover:bg-violet-600/35 flex items-center justify-center gap-1.5 text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Study</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
