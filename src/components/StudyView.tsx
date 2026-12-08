import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import { FlipCard } from './FlipCard';
import type { FlashcardDeck, FlashcardItem, ReviewStatus, StudyPreferences } from '../types';

interface StudyViewProps {
  decks: FlashcardDeck[];
  activeDeck: FlashcardDeck | null;
  activeCards: FlashcardItem[];
  loadingCards: boolean;
  preferences: StudyPreferences;
  onSelectDeck: (deck: FlashcardDeck) => void;
  onMarkCardStatus: (deckId: string, cardId: string, status: ReviewStatus) => Promise<void>;
  onFinishSession: (params: {
    deckId: string;
    deckTitle: string;
    cardsReviewed: number;
    cardsKnown: number;
    cardsToReview: number;
  }) => Promise<void>;
  onGoToScan: () => void;
}

export const StudyView: React.FC<StudyViewProps> = ({
  decks,
  activeDeck,
  activeCards,
  loadingCards,
  preferences,
  onSelectDeck,
  onMarkCardStatus,
  onFinishSession,
  onGoToScan,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'need_review'>('all');
  const [isShuffled, setIsShuffled] = useState(preferences.shuffleByDefault);
  const [shuffledIndices, setShuffledIndices] = useState<number[] | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [reviewedMap, setReviewedMap] = useState<Record<string, 'known' | 'need_review'>>({});
  const [sessionComplete, setSessionComplete] = useState(false);

  const filteredCards = useMemo(() => {
    if (filterMode === 'need_review') {
      return activeCards.filter((c) => c.reviewStatus === 'need_review');
    }
    return activeCards;
  }, [activeCards, filterMode]);

  const orderedCards = useMemo(() => {
    if (!isShuffled || !shuffledIndices || shuffledIndices.length !== filteredCards.length) {
      return filteredCards;
    }
    return shuffledIndices.map((idx) => filteredCards[idx]).filter(Boolean);
  }, [filteredCards, isShuffled, shuffledIndices]);

  useEffect(() => {
    setCurrentIndex(0);
    setIsFlipped(false);
    setSessionComplete(false);
    setReviewedMap({});
    if (preferences.shuffleByDefault && filteredCards.length > 1) {
      const indices = filteredCards.map((_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      setShuffledIndices(indices);
      setIsShuffled(true);
    } else {
      setShuffledIndices(null);
    }
  }, [activeDeck?.id, filterMode, preferences.shuffleByDefault, filteredCards.length]);

  const handleToggleShuffle = () => {
    if (!isShuffled) {
      const indices = filteredCards.map((_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      setShuffledIndices(indices);
      setIsShuffled(true);
    } else {
      setIsShuffled(false);
      setShuffledIndices(null);
    }
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const completedCount = Object.keys(reviewedMap).length;
  const knownSessionCount = Object.values(reviewedMap).filter((v) => v === 'known').length;
  const reviewSessionCount = Object.values(reviewedMap).filter((v) => v === 'need_review').length;
  const remainingCount = Math.max(0, orderedCards.length - completedCount);
  const progressPct =
    orderedCards.length > 0 ? Math.round((completedCount / orderedCards.length) * 100) : 0;

  const currentCard = orderedCards[currentIndex];

  const handleMark = async (status: 'known' | 'need_review') => {
    if (!activeDeck || !currentCard) return;
    const nextMap = { ...reviewedMap, [currentCard.id]: status };
    setReviewedMap(nextMap);
    await onMarkCardStatus(activeDeck.id, currentCard.id, status);

    const nextCompleted = Object.keys(nextMap).length;
    if (nextCompleted >= orderedCards.length) {
      const kCount = Object.values(nextMap).filter((v) => v === 'known').length;
      const rCount = Object.values(nextMap).filter((v) => v === 'need_review').length;
      setSessionComplete(true);
      await onFinishSession({
        deckId: activeDeck.id,
        deckTitle: activeDeck.title,
        cardsReviewed: nextCompleted,
        cardsKnown: kCount,
        cardsToReview: rCount,
      });
      return;
    }

    if (preferences.autoAdvanceOnMark) {
      setIsFlipped(false);
      setCurrentIndex((idx) => (idx + 1 < orderedCards.length ? idx + 1 : 0));
    }
  };

  if (decks.length === 0) {
    return (
      <div className="bg-[#11142D] border border-white/10 rounded-3xl p-8 text-center space-y-4 max-w-lg mx-auto">
        <BookOpen className="w-10 h-10 text-violet-300 mx-auto" />
        <h1 className="text-xl font-bold text-white">No Decks to Study Yet</h1>
        <p className="text-sm text-slate-400">
          Scan notes or upload a textbook page first, then save your deck to launch interactive study mode.
        </p>
        <button
          type="button"
          onClick={onGoToScan}
          className="min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <Camera className="w-4 h-4" />
          <span>Scan Notes</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Deck Selector & Controls */}
      <div className="bg-[#11142D] border border-white/10 rounded-3xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="flex-1 space-y-1">
            <span className="text-xs text-slate-400">Active Study Deck</span>
            <select
              value={activeDeck?.id || ''}
              onChange={(e) => {
                const found = decks.find((d) => d.id === e.target.value);
                if (found) onSelectDeck(found);
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#090B1A] border border-white/10 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} ({d.totalCards} cards)
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-end gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#090B1A] border border-white/10">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                  filterMode === 'all' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                All Cards
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('need_review')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                  filterMode === 'need_review'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Need Review
              </button>
            </div>

            <button
              type="button"
              onClick={handleToggleShuffle}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                isShuffled
                  ? 'bg-violet-600/25 border-violet-400/50 text-white'
                  : 'bg-[#191D3D] border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              <Shuffle className="w-4 h-4" />
              <span>Shuffle</span>
            </button>
          </div>
        </div>

        {/* Live Study Progress Metrics */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span className="font-mono-nums">
              Completed: <strong className="text-white">{completedCount}</strong> · Remaining:{' '}
              <strong className="text-white">{remainingCount}</strong>
            </span>
            <span className="font-mono-nums">
              Known: <strong className="text-emerald-300">{knownSessionCount}</strong> · Review:{' '}
              <strong className="text-amber-300">{reviewSessionCount}</strong>
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Card / Completion Stage */}
      {loadingCards ? (
        <div className="h-72 rounded-3xl bg-[#11142D] border border-white/10 animate-pulse" />
      ) : orderedCards.length === 0 ? (
        <div className="bg-[#11142D] border border-white/10 rounded-3xl p-8 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
          <h2 className="text-lg font-bold text-white">No Cards Need Review</h2>
          <p className="text-sm text-slate-400">
            Every card in this deck is clear. Switch back to All Cards to practice the full set.
          </p>
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className="min-h-[44px] px-4 rounded-xl bg-violet-600 text-white text-sm font-semibold cursor-pointer"
          >
            Show All Cards
          </button>
        </div>
      ) : sessionComplete ? (
        <div className="bg-[#11142D] border border-white/10 rounded-3xl p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-center justify-center mx-auto">
            <Award className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold text-white">Study Session Complete</h2>
            <p className="text-sm text-slate-300">
              You reviewed <span className="font-mono-nums font-semibold">{completedCount}</span> cards in{' '}
              {activeDeck?.title}.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 max-w-sm mx-auto">
            <div className="rounded-2xl bg-[#090B1A] border border-white/10 p-4">
              <p className="text-xs text-slate-400">Marked Known</p>
              <p className="text-2xl font-bold text-emerald-300 font-mono-nums">
                {knownSessionCount}
              </p>
            </div>
            <div className="rounded-2xl bg-[#090B1A] border border-white/10 p-4">
              <p className="text-xs text-slate-400">Need Review</p>
              <p className="text-2xl font-bold text-amber-300 font-mono-nums">
                {reviewSessionCount}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setReviewedMap({});
                setCurrentIndex(0);
                setIsFlipped(false);
                setSessionComplete(false);
              }}
              className="min-h-[46px] px-5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white text-sm font-semibold cursor-pointer"
            >
              Study Deck Again
            </button>
            {reviewSessionCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFilterMode('need_review');
                  setSessionComplete(false);
                }}
                className="min-h-[46px] px-5 rounded-xl bg-[#191D3D] border border-white/15 text-amber-200 text-sm font-semibold cursor-pointer"
              >
                Practice Need Review Cards
              </button>
            )}
          </div>
        </div>
      ) : (
        currentCard && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-mono-nums text-sm font-semibold text-white">
                {currentIndex + 1} / {orderedCards.length}
              </span>
              <span>Tap card to flip</span>
            </div>

            <FlipCard
              card={currentCard}
              isFlipped={isFlipped}
              onToggleFlip={() => setIsFlipped((f) => !f)}
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsFlipped(false);
                  setCurrentIndex((i) => (i > 0 ? i - 1 : orderedCards.length - 1));
                }}
                className="min-h-[48px] rounded-xl bg-[#11142D] border border-white/10 text-sm font-medium text-slate-200 hover:bg-white/10 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              <button
                type="button"
                onClick={() => handleMark('need_review')}
                className="min-h-[48px] rounded-xl bg-amber-500/15 border border-amber-400/40 text-sm font-semibold text-amber-200 hover:bg-amber-500/25 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Need Review</span>
              </button>

              <button
                type="button"
                onClick={() => handleMark('known')}
                className="min-h-[48px] rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/25 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Known</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsFlipped(false);
                  setCurrentIndex((i) => (i + 1) % orderedCards.length);
                }}
                className="min-h-[48px] rounded-xl bg-[#11142D] border border-white/10 text-sm font-medium text-slate-200 hover:bg-white/10 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )
      )}
    </div>
  );
};
