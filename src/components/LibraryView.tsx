import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Camera,
  Edit3,
  FolderOpen,
  Play,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { FlashcardDeck } from '../types';

interface LibraryViewProps {
  decks: FlashcardDeck[];
  loading: boolean;
  onOpenDeck: (deck: FlashcardDeck) => void;
  onStudyDeck: (deck: FlashcardDeck) => void;
  onRenameDeck: (deckId: string, newTitle: string, newSubject: string) => Promise<void>;
  onDeleteDeck: (deckId: string) => Promise<void>;
  onGoToScan: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  decks,
  loading,
  onOpenDeck,
  onStudyDeck,
  onRenameDeck,
  onDeleteDeck,
  onGoToScan,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('All');
  const [groupBySubject, setGroupBySubject] = useState(false);

  const [renamingDeck, setRenamingDeck] = useState<FlashcardDeck | null>(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [renameSubject, setRenameSubject] = useState('');

  const [confirmDeleteDeck, setConfirmDeleteDeck] = useState<FlashcardDeck | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const subjects = useMemo(() => {
    const set = new Set<string>();
    decks.forEach((d) => {
      if (d.subject) set.add(d.subject);
    });
    return ['All', ...Array.from(set).sort()];
  }, [decks]);

  const filteredDecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return decks.filter((deck) => {
      if (selectedSubject !== 'All' && deck.subject !== selectedSubject) {
        return false;
      }
      if (!q) return true;
      const matchMeta =
        deck.title.toLowerCase().includes(q) ||
        deck.subject.toLowerCase().includes(q) ||
        deck.topicSummary.toLowerCase().includes(q);
      const matchCards =
        Array.isArray(deck.cards) &&
        deck.cards.some(
          (c) =>
            c.question.toLowerCase().includes(q) ||
            c.answer.toLowerCase().includes(q) ||
            c.category.toLowerCase().includes(q)
        );
      return matchMeta || matchCards;
    });
  }, [decks, searchQuery, selectedSubject]);

  const groupedDecks = useMemo(() => {
    const map = new Map<string, FlashcardDeck[]>();
    filteredDecks.forEach((d) => {
      const key = d.subject || 'General';
      const arr = map.get(key) || [];
      arr.push(d);
      map.set(key, arr);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredDecks]);

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingDeck || !renameTitle.trim()) return;
    setBusyId(renamingDeck.id);
    try {
      await onRenameDeck(
        renamingDeck.id,
        renameTitle.trim(),
        renameSubject.trim() || renamingDeck.subject
      );
      setRenamingDeck(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteDeck) return;
    setBusyId(confirmDeleteDeck.id);
    try {
      await onDeleteDeck(confirmDeleteDeck.id);
      setConfirmDeleteDeck(null);
    } finally {
      setBusyId(null);
    }
  };

  const formatDate = (ms: number) =>
    new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(ms));

  const renderDeckCard = (deck: FlashcardDeck) => {
    const pct =
      deck.totalCards > 0 ? Math.round((deck.knownCards / deck.totalCards) * 100) : 0;

    return (
      <div
        key={deck.id}
        className="bg-[#11142D] border border-white/10 rounded-3xl p-5 flex flex-col justify-between gap-4 hover:border-violet-400/35 transition-colors"
      >
        <div className="flex gap-4 items-start">
          <button
            type="button"
            onClick={() => onOpenDeck(deck)}
            className="w-16 h-20 rounded-2xl overflow-hidden bg-[#191D3D] shrink-0 flex items-center justify-center cursor-pointer"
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
              <h3 className="text-base sm:text-lg font-bold text-white truncate">
                {deck.title}
              </h3>
            </button>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
              <span className="text-sky-300 font-medium">{deck.subject}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums">{deck.totalCards} cards</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {formatDate(deck.createdAtMs)}
              </span>
            </div>
            {deck.topicSummary && (
              <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                {deck.topicSummary}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Mastery Progress</span>
            <span className="font-mono-nums text-slate-200">
              {deck.knownCards}/{deck.totalCards} ({pct}%)
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setRenamingDeck(deck);
                setRenameTitle(deck.title);
                setRenameSubject(deck.subject);
              }}
              aria-label={`Rename ${deck.title}`}
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
              <span>Rename</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteDeck(deck)}
              aria-label={`Delete ${deck.title}`}
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl text-xs font-medium text-rose-300 hover:text-rose-200 hover:bg-rose-500/10 flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenDeck(deck)}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#191D3D] border border-white/10 text-xs font-semibold text-slate-100 hover:bg-white/10 cursor-pointer"
            >
              Edit Cards
            </button>
            <button
              type="button"
              onClick={() => onStudyDeck(deck)}
              className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-xs font-semibold text-white flex items-center gap-1.5 hover:brightness-110 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Study</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">My Flashcards</h1>
          <p className="text-sm text-slate-400">
            Search, organize by subject, rename, edit, or review your saved decks
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToScan}
          className="min-h-[46px] px-5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Camera className="w-4 h-4" />
          <span>New Scan</span>
        </button>
      </div>

      {/* Search & Organization Controls */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search decks, topics, subjects, or flashcards..."
              className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-[#11142D] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>

          <button
            type="button"
            onClick={() => setGroupBySubject((g) => !g)}
            className={`min-h-[46px] px-4 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              groupBySubject
                ? 'bg-violet-600/25 border-violet-400/50 text-white'
                : 'bg-[#11142D] border-white/10 text-slate-300 hover:bg-white/10'
            }`}
          >
            <FolderOpen className="w-4 h-4" />
            <span>{groupBySubject ? 'Grouped by Subject' : 'Group by Subject'}</span>
          </button>
        </div>

        {/* Subject Filter Tabs */}
        {subjects.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {subjects.map((subj) => (
              <button
                key={subj}
                type="button"
                onClick={() => setSelectedSubject(subj)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedSubject === subj
                    ? 'bg-violet-600 text-white'
                    : 'bg-[#11142D] border border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {subj}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Decks Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-48 rounded-3xl bg-[#11142D] border border-white/10 animate-pulse"
            />
          ))}
        </div>
      ) : filteredDecks.length === 0 ? (
        <div className="bg-[#11142D] border border-white/10 rounded-3xl p-8 text-center space-y-3">
          <p className="text-base font-semibold text-white">
            {decks.length === 0 ? 'Your library is empty' : 'No matching flashcard decks'}
          </p>
          <p className="text-sm text-slate-400">
            {decks.length === 0
              ? 'Scan a textbook page or handwritten notes to create your first 20-card collection.'
              : 'Try adjusting your search query or subject filter.'}
          </p>
        </div>
      ) : groupBySubject ? (
        <div className="space-y-8">
          {groupedDecks.map(([subj, list]) => (
            <div key={subj} className="space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <h2 className="text-base font-bold text-white">{subj}</h2>
                <span className="text-xs text-slate-400 font-mono-nums">
                  {list.length} {list.length === 1 ? 'deck' : 'decks'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {list.map(renderDeckCard)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDecks.map(renderDeckCard)}
        </div>
      )}

      {/* Rename Modal */}
      {renamingDeck && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleRenameSubmit}
            className="w-full max-w-md bg-[#11142D] border border-white/15 rounded-3xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Rename Collection</h3>
              <button
                type="button"
                onClick={() => setRenamingDeck(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Collection Title</span>
              <input
                type="text"
                required
                maxLength={140}
                value={renameTitle}
                onChange={(e) => setRenameTitle(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#090B1A] border border-white/10 text-sm text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Subject</span>
              <input
                type="text"
                required
                maxLength={80}
                value={renameSubject}
                onChange={(e) => setRenameSubject(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#090B1A] border border-white/10 text-sm text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </label>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRenamingDeck(null)}
                className="min-h-[44px] px-4 rounded-xl bg-[#191D3D] border border-white/10 text-sm text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === renamingDeck.id}
                className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-sm font-semibold text-white cursor-pointer"
              >
                {busyId === renamingDeck.id ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteDeck && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#11142D] border border-white/15 rounded-3xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">Delete Collection?</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              This will permanently remove <span className="font-semibold text-white">{confirmDeleteDeck.title}</span> and all {confirmDeleteDeck.totalCards} flashcards in it.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteDeck(null)}
                className="min-h-[44px] px-4 rounded-xl bg-[#191D3D] border border-white/10 text-sm text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={busyId === confirmDeleteDeck.id}
                className="min-h-[44px] px-5 rounded-xl bg-rose-600 text-sm font-semibold text-white hover:bg-rose-500 cursor-pointer"
              >
                {busyId === confirmDeleteDeck.id ? 'Deleting...' : 'Delete Deck'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
