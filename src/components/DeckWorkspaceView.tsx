import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Shuffle,
  X,
} from 'lucide-react';
import { FlipCard } from './FlipCard';
import type {
  DifficultyLevel,
  FlashcardItem,
  GeneratedDeckDraft,
  QuestionFormat,
  ReviewStatus,
} from '../types';

interface DeckWorkspaceViewProps {
  draft: GeneratedDeckDraft;
  isSaving: boolean;
  isSaved: boolean;
  onUpdateDraft: (updated: GeneratedDeckDraft) => void;
  onSaveCollection: (title: string, subject: string) => Promise<void>;
  onUpdateCardStatus: (cardId: string, status: ReviewStatus) => Promise<void>;
  onUpdateCardContent: (updatedCard: FlashcardItem) => Promise<void>;
  onStartStudyMode: () => void;
  onScanAnother: () => void;
}

export const DeckWorkspaceView: React.FC<DeckWorkspaceViewProps> = ({
  draft,
  isSaving,
  isSaved,
  onUpdateDraft,
  onSaveCollection,
  onUpdateCardStatus,
  onUpdateCardContent,
  onStartStudyMode,
  onScanAnother,
}) => {
  const [title, setTitle] = useState(draft.topic);
  const [subject, setSubject] = useState(draft.subject);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);
  const [showSourceImage, setShowSourceImage] = useState(false);

  const [editingCard, setEditingCard] = useState<FlashcardItem | null>(null);
  const [editQuestion, setEditQuestion] = useState('');
  const [editAnswer, setEditAnswer] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDifficulty, setEditDifficulty] = useState<DifficultyLevel>('Medium');

  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [shuffleOrder, setShuffleOrder] = useState<number[] | null>(null);

  const orderedCards = useMemo(() => {
    if (!isShuffled || !shuffleOrder || shuffleOrder.length !== draft.flashcards.length) {
      return draft.flashcards;
    }
    return shuffleOrder.map((idx) => draft.flashcards[idx]).filter(Boolean);
  }, [draft.flashcards, isShuffled, shuffleOrder]);

  const activeCard = orderedCards[currentIndex] ?? orderedCards[0];

  const handleToggleShuffle = () => {
    if (!isShuffled) {
      const indices = draft.flashcards.map((_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      setShuffleOrder(indices);
      setIsShuffled(true);
      setCurrentIndex(0);
      setIsFlipped(false);
    } else {
      setIsShuffled(false);
      setShuffleOrder(null);
      setCurrentIndex(0);
      setIsFlipped(false);
    }
  };

  const goPrev = () => {
    setIsFlipped(false);
    setCurrentIndex((idx) => (idx > 0 ? idx - 1 : orderedCards.length - 1));
  };

  const goNext = () => {
    setIsFlipped(false);
    setCurrentIndex((idx) => (idx + 1) % orderedCards.length);
  };

  const openEditor = (card: FlashcardItem) => {
    setEditingCard(card);
    setEditQuestion(card.question);
    setEditAnswer(card.answer);
    setEditCategory(card.category);
    setEditDifficulty(card.difficulty);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCard || !editQuestion.trim() || !editAnswer.trim()) return;
    const updatedCard: FlashcardItem = {
      ...editingCard,
      question: editQuestion.trim(),
      answer: editAnswer.trim(),
      category: editCategory.trim() || subject,
      difficulty: editDifficulty,
    };
    await onUpdateCardContent(updatedCard);
    setEditingCard(null);
  };

  const handleRegenerateCard = async () => {
    if (!activeCard) return;
    setActionError(null);
    setRegeneratingId(activeCard.id);
    try {
      const base64 = draft.sourceImageDataUrl.includes(',')
        ? draft.sourceImageDataUrl.split(',')[1]
        : '';

      const resp = await fetch('/api/flashcards/regenerate-card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64 || undefined,
          mimeType: draft.sourceMimeType || 'image/jpeg',
          topic: title,
          existingQuestions: draft.flashcards.map((c) => c.question),
          currentCard: activeCard,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data?.error || 'Could not regenerate this card.');
      }

      const regenerated: FlashcardItem = {
        ...activeCard,
        question: String(data.question || activeCard.question),
        answer: String(data.answer || activeCard.answer),
        category: String(data.category || activeCard.category),
        questionFormat: (data.questionFormat as QuestionFormat) || activeCard.questionFormat,
        difficulty: (data.difficulty as DifficultyLevel) || activeCard.difficulty,
        uncertainTextNote: String(data.uncertainTextNote || ''),
        reviewStatus: 'unreviewed',
      };

      await onUpdateCardContent(regenerated);
      setIsFlipped(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to regenerate flashcard.');
    } finally {
      setRegeneratingId(null);
    }
  };

  const handleSaveDeckClick = async () => {
    setActionError(null);
    try {
      onUpdateDraft({ ...draft, topic: title, subject });
      await onSaveCollection(title, subject);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save collection.');
    }
  };

  const knownCount = draft.flashcards.filter((c) => c.reviewStatus === 'known').length;
  const needReviewCount = draft.flashcards.filter((c) => c.reviewStatus === 'need_review').length;

  return (
    <div className="space-y-6">
      {/* Header Metadata & Source Preview */}
      <section className="bg-[#11142D] border border-white/10 rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="font-mono-nums text-sky-300 font-semibold">
                {draft.flashcards.length} flashcards generated
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums">{knownCount} known</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums">{needReviewCount} need review</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="sm:col-span-2 block space-y-1">
                <span className="text-xs text-slate-400">Collection Title</span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={140}
                  disabled={isSaved}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#090B1A] border border-white/10 text-base font-semibold text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-80"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-400">Subject</span>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  maxLength={80}
                  disabled={isSaved}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#090B1A] border border-white/10 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-80"
                />
              </label>
            </div>

            {draft.topicSummary && (
              <p className="text-sm text-slate-300 leading-relaxed">{draft.topicSummary}</p>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
            {draft.sourceImageDataUrl && (
              <button
                type="button"
                onClick={() => setShowSourceImage((v) => !v)}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#191D3D] border border-white/10 text-xs sm:text-sm font-medium text-slate-200 hover:bg-white/10 flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {showSourceImage ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                <span>{showSourceImage ? 'Hide Photo' : 'Source Photo'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveDeckClick}
              disabled={isSaving || isSaved}
              className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap transition-all ${
                isSaved
                  ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-200'
                  : 'bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-lg shadow-violet-600/25 hover:brightness-110'
              }`}
            >
              {isSaved ? (
                <>
                  <BookmarkCheck className="w-4 h-4" />
                  <span>Saved to Library</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>{isSaving ? 'Saving...' : 'Save Collection'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onStartStudyMode}
              className="min-h-[44px] px-4 rounded-xl bg-[#191D3D] border border-violet-400/40 text-xs sm:text-sm font-semibold text-violet-100 hover:bg-violet-600/25 flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              <span>Study Deck</span>
            </button>
          </div>
        </div>

        {draft.insufficientSourceNote && (
          <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{draft.insufficientSourceNote}</p>
          </div>
        )}

        {showSourceImage && draft.sourceImageDataUrl && (
          <div className="rounded-2xl bg-[#070916] border border-white/10 p-3 flex flex-col sm:flex-row items-center gap-4">
            <img
              src={draft.sourceImageDataUrl}
              alt="Original scanned study material"
              referrerPolicy="no-referrer"
              className="max-h-72 rounded-xl object-contain"
            />
            <div className="space-y-2 text-xs text-slate-400">
              <p className="font-semibold text-slate-200">Original Uploaded Image</p>
              <p>All flashcards below were extracted directly from this photograph.</p>
              <button
                type="button"
                onClick={onScanAnother}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#191D3D] border border-white/10 text-slate-200 hover:bg-white/10 cursor-pointer"
              >
                Scan Another Page
              </button>
            </div>
          </div>
        )}
      </section>

      {actionError && (
        <div role="alert" className="rounded-2xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-200">
          {actionError}
        </div>
      )}

      {/* Active Flashcard Stage */}
      {activeCard && (
        <section className="max-w-3xl mx-auto space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold text-slate-200 font-mono-nums">
              {currentIndex + 1} / {orderedCards.length}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleShuffle}
                className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                  isShuffled
                    ? 'bg-violet-600/25 border-violet-400/50 text-white'
                    : 'bg-[#11142D] border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Shuffle className="w-4 h-4" />
                <span>{isShuffled ? 'Shuffled' : 'Shuffle'}</span>
              </button>

              <button
                type="button"
                onClick={() => openEditor(activeCard)}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#11142D] border border-white/10 text-xs font-medium text-slate-200 hover:bg-white/10 flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                <span>Edit Card</span>
              </button>

              <button
                type="button"
                onClick={handleRegenerateCard}
                disabled={regeneratingId === activeCard.id}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#11142D] border border-white/10 text-xs font-medium text-sky-200 hover:bg-white/10 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-4 h-4 ${regeneratingId === activeCard.id ? 'animate-spin' : ''}`}
                />
                <span>{regeneratingId === activeCard.id ? 'Regenerating...' : 'Regenerate'}</span>
              </button>
            </div>
          </div>

          <FlipCard
            card={activeCard}
            isFlipped={isFlipped}
            onToggleFlip={() => setIsFlipped((f) => !f)}
          />

          {/* Controls */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={goPrev}
              className="min-h-[48px] rounded-xl bg-[#11142D] border border-white/10 text-sm font-medium text-slate-200 hover:bg-white/10 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateCardStatus(activeCard.id, 'need_review')}
              className={`min-h-[48px] rounded-xl border text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                activeCard.reviewStatus === 'need_review'
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                  : 'bg-[#11142D] border-white/10 text-slate-200 hover:bg-white/10'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>Need Review</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateCardStatus(activeCard.id, 'known')}
              className={`min-h-[48px] rounded-xl border text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                activeCard.reviewStatus === 'known'
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-[#11142D] border-white/10 text-slate-200 hover:bg-white/10'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Mark Known</span>
            </button>

            <button
              type="button"
              onClick={goNext}
              className="min-h-[48px] rounded-xl bg-[#11142D] border border-white/10 text-sm font-medium text-slate-200 hover:bg-white/10 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Full Deck Index List */}
      <section className="space-y-3 pt-2">
        <h2 className="text-base font-bold text-white">All Cards in This Deck</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {orderedCards.map((card, idx) => {
            const isActive = idx === currentIndex;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  setCurrentIndex(idx);
                  setIsFlipped(false);
                }}
                className={`text-left rounded-2xl p-4 border transition-colors cursor-pointer space-y-1.5 ${
                  isActive
                    ? 'bg-[#181C44] border-violet-400/60'
                    : 'bg-[#11142D] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-mono-nums">Card {idx + 1}</span>
                  <span>
                    {card.category} · {card.difficulty}
                  </span>
                </div>
                <p className="text-sm font-semibold text-white line-clamp-2">{card.question}</p>
                <p className="text-xs text-slate-400 line-clamp-1">{card.answer}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Edit Flashcard Modal */}
      {editingCard && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg bg-[#11142D] border border-white/15 rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Edit Flashcard</h3>
              <button
                type="button"
                onClick={() => setEditingCard(null)}
                aria-label="Close editor"
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Question (Front)</span>
              <textarea
                rows={3}
                required
                maxLength={600}
                value={editQuestion}
                onChange={(e) => setEditQuestion(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#090B1A] border border-white/10 text-sm text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Answer (Back)</span>
              <textarea
                rows={4}
                required
                maxLength={1200}
                value={editAnswer}
                onChange={(e) => setEditAnswer(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#090B1A] border border-white/10 text-sm text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Topic / Category</span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#090B1A] border border-white/10 text-sm text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Difficulty</span>
                <select
                  value={editDifficulty}
                  onChange={(e) => setEditDifficulty(e.target.value as DifficultyLevel)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#090B1A] border border-white/10 text-sm text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingCard(null)}
                className="min-h-[44px] px-4 rounded-xl bg-[#191D3D] border border-white/10 text-sm font-medium text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-sm font-semibold text-white cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
