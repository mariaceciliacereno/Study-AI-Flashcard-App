import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, updateProfile, type User } from 'firebase/auth';
import {
  BookOpen,
  Camera,
  Home,
  Layers,
  User as UserIcon,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { DeckWorkspaceView } from './components/DeckWorkspaceView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView } from './components/HomeView';
import { LibraryView } from './components/LibraryView';
import { ProfileView } from './components/ProfileView';
import { ScanView } from './components/ScanView';
import { StudyView } from './components/StudyView';
import { auth, testFirestoreConnection } from './lib/firebase';
import {
  deleteDeckFromFirestore,
  fetchDeckCards,
  fetchStudySessions,
  fetchUserDecks,
  recordStudySession,
  renameDeckInFirestore,
  saveDeckWithCards,
  syncUserProfile,
  updateCardInFirestore,
  updateUserProfileName,
} from './lib/firestoreService';
import type {
  AppTab,
  FlashcardDeck,
  FlashcardItem,
  GeneratedDeckDraft,
  ReviewStatus,
  StudyPreferences,
  StudySession,
} from './types';

const PREFS_STORAGE_KEY = 'snap_to_study_prefs_v1';
const GUEST_DECKS_KEY = 'snap_to_study_guest_decks_v1';
const GUEST_SESSIONS_KEY = 'snap_to_study_guest_sessions_v1';

const DEFAULT_PREFS: StudyPreferences = {
  autoAdvanceOnMark: true,
  shuffleByDefault: false,
};

function loadPrefs(): StudyPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      autoAdvanceOnMark:
        typeof parsed.autoAdvanceOnMark === 'boolean'
          ? parsed.autoAdvanceOnMark
          : DEFAULT_PREFS.autoAdvanceOnMark,
      shuffleByDefault:
        typeof parsed.shuffleByDefault === 'boolean'
          ? parsed.shuffleByDefault
          : DEFAULT_PREFS.shuffleByDefault,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function loadGuestDecks(): FlashcardDeck[] {
  try {
    const raw = localStorage.getItem(GUEST_DECKS_KEY);
    return raw ? (JSON.parse(raw) as FlashcardDeck[]) : [];
  } catch {
    return [];
  }
}

function loadGuestSessions(): StudySession[] {
  try {
    const raw = localStorage.getItem(GUEST_SESSIONS_KEY);
    return raw ? (JSON.parse(raw) as StudySession[]) : [];
  } catch {
    return [];
  }
}

function MainApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [displayName, setDisplayName] = useState('Student');

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [scanInitialMode, setScanInitialMode] = useState<'camera' | 'upload'>('camera');
  const [scanSessionKey, setScanSessionKey] = useState(0);

  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [loadingDecks, setLoadingDecks] = useState(false);

  const [activeDraft, setActiveDraft] = useState<GeneratedDeckDraft | null>(null);
  const [savingDeck, setSavingDeck] = useState(false);

  const [studyDeckId, setStudyDeckId] = useState<string | null>(null);
  const [cardsByDeck, setCardsByDeck] = useState<Record<string, FlashcardItem[]>>({});
  const [loadingStudyCards, setLoadingStudyCards] = useState(false);

  const [preferences, setPreferences] = useState<StudyPreferences>(loadPrefs);
  const [globalBanner, setGlobalBanner] = useState<string | null>(null);

  useEffect(() => {
    testFirestoreConnection().then((online) => {
      if (!online) {
        setGlobalBanner('Cloud connection appears offline. Check your network connection.');
      }
    });
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setGuestMode(false);
        const resolvedName =
          nextUser.displayName || nextUser.email?.split('@')[0] || 'Student';
        setDisplayName(resolvedName);

        if (nextUser.emailVerified) {
          setLoadingDecks(true);
          try {
            const profile = await syncUserProfile(
              nextUser.uid,
              resolvedName,
              nextUser.email || ''
            );
            setDisplayName(profile.fullName);
            const [loadedDecks, loadedSessions] = await Promise.all([
              fetchUserDecks(nextUser.uid),
              fetchStudySessions(nextUser.uid),
            ]);
            setDecks(loadedDecks);
            setSessions(loadedSessions);
            if (loadedDecks.length > 0) {
              setStudyDeckId((prev) => prev || loadedDecks[0].id);
            }
          } catch (err) {
            setGlobalBanner(
              err instanceof Error ? err.message : 'Could not load your saved flashcard library.'
            );
          } finally {
            setLoadingDecks(false);
          }
        }
      } else {
        setDecks([]);
        setSessions([]);
        setCardsByDeck({});
        setActiveDraft(null);
      }
    });
    return unsub;
  }, []);

  const persistGuestDecks = useCallback((nextDecks: FlashcardDeck[]) => {
    setDecks(nextDecks);
    try {
      localStorage.setItem(GUEST_DECKS_KEY, JSON.stringify(nextDecks));
    } catch {
      // ignore quota
    }
  }, []);

  const persistGuestSessions = useCallback((nextSessions: StudySession[]) => {
    setSessions(nextSessions);
    try {
      localStorage.setItem(GUEST_SESSIONS_KEY, JSON.stringify(nextSessions));
    } catch {
      // ignore quota
    }
  }, []);

  const handleEnterGuestMode = () => {
    setGuestMode(true);
    setDisplayName('Guest Student');
    const localDecks = loadGuestDecks();
    const localSessions = loadGuestSessions();
    setDecks(localDecks);
    setSessions(localSessions);
    const map: Record<string, FlashcardItem[]> = {};
    localDecks.forEach((d) => {
      if (d.cards) map[d.id] = d.cards;
    });
    setCardsByDeck(map);
    if (localDecks.length > 0) {
      setStudyDeckId(localDecks[0].id);
    }
  };

  const ensureDeckCardsLoaded = useCallback(
    async (deck: FlashcardDeck): Promise<FlashcardItem[]> => {
      if (cardsByDeck[deck.id]) return cardsByDeck[deck.id];
      if (deck.cards) {
        setCardsByDeck((prev) => ({ ...prev, [deck.id]: deck.cards! }));
        return deck.cards;
      }
      if (!user || !user.emailVerified) return [];
      setLoadingStudyCards(true);
      try {
        const fetched = await fetchDeckCards(deck.id, user.uid);
        setCardsByDeck((prev) => ({ ...prev, [deck.id]: fetched }));
        return fetched;
      } finally {
        setLoadingStudyCards(false);
      }
    },
    [cardsByDeck, user]
  );

  const openScan = (mode: 'camera' | 'upload') => {
    setActiveDraft(null);
    setScanInitialMode(mode);
    setScanSessionKey((k) => k + 1);
    setActiveTab('scan');
  };

  const handleOpenDeckWorkspace = async (deck: FlashcardDeck) => {
    const cards = await ensureDeckCardsLoaded(deck);
    setActiveDraft({
      topic: deck.title,
      subject: deck.subject,
      topicSummary: deck.topicSummary,
      hasSufficientContent: cards.length >= 20,
      insufficientSourceNote: deck.insufficientSourceNote,
      sourceImageDataUrl: deck.sourceThumbnail,
      sourceThumbnailDataUrl: deck.sourceThumbnail,
      sourceMimeType: 'image/jpeg',
      flashcards: cards,
      savedDeckId: deck.id,
    });
    setActiveTab('scan');
  };

  const handleOpenStudyDeck = async (deck: FlashcardDeck) => {
    setStudyDeckId(deck.id);
    setActiveTab('study');
    await ensureDeckCardsLoaded(deck);
  };

  const handleSaveCollection = async (title: string, subject: string) => {
    if (!activeDraft) return;
    setSavingDeck(true);
    try {
      if (guestMode || !user || !user.emailVerified) {
        const deckId = `guest_deck_${Date.now()}`;
        const knownCards = activeDraft.flashcards.filter(
          (c) => c.reviewStatus === 'known'
        ).length;
        const newDeck: FlashcardDeck = {
          id: deckId,
          userId: 'guest',
          title: title.trim() || activeDraft.topic,
          subject: subject.trim() || activeDraft.subject,
          topicSummary: activeDraft.topicSummary,
          sourceThumbnail: activeDraft.sourceThumbnailDataUrl,
          totalCards: activeDraft.flashcards.length,
          knownCards,
          insufficientSourceNote: activeDraft.insufficientSourceNote,
          createdAtMs: Date.now(),
          updatedAtMs: Date.now(),
          cards: activeDraft.flashcards,
        };
        persistGuestDecks([newDeck, ...decks]);
        setCardsByDeck((prev) => ({ ...prev, [deckId]: activeDraft.flashcards }));
        setActiveDraft({ ...activeDraft, topic: newDeck.title, subject: newDeck.subject, savedDeckId: deckId });
        setStudyDeckId(deckId);
        return;
      }

      const saved = await saveDeckWithCards({
        uid: user.uid,
        title: title.trim() || activeDraft.topic,
        subject: subject.trim() || activeDraft.subject,
        topicSummary: activeDraft.topicSummary,
        sourceThumbnail: activeDraft.sourceThumbnailDataUrl,
        insufficientSourceNote: activeDraft.insufficientSourceNote,
        cards: activeDraft.flashcards,
      });

      const savedCards = saved.cards || activeDraft.flashcards;
      setDecks((prev) => [saved, ...prev]);
      setCardsByDeck((prev) => ({ ...prev, [saved.id]: savedCards }));
      setActiveDraft({
        ...activeDraft,
        topic: saved.title,
        subject: saved.subject,
        flashcards: savedCards,
        savedDeckId: saved.id,
      });
      setStudyDeckId(saved.id);
    } finally {
      setSavingDeck(false);
    }
  };

  const handleUpdateDraftCardStatus = async (cardId: string, status: ReviewStatus) => {
    if (!activeDraft) return;
    const nextCards = activeDraft.flashcards.map((c) =>
      c.id === cardId ? { ...c, reviewStatus: status } : c
    );
    setActiveDraft({ ...activeDraft, flashcards: nextCards });

    if (activeDraft.savedDeckId) {
      await handleMarkCardInSavedDeck(activeDraft.savedDeckId, cardId, status, nextCards);
    }
  };

  const handleUpdateDraftCardContent = async (updatedCard: FlashcardItem) => {
    if (!activeDraft) return;
    const nextCards = activeDraft.flashcards.map((c) =>
      c.id === updatedCard.id ? updatedCard : c
    );
    setActiveDraft({ ...activeDraft, flashcards: nextCards });

    if (activeDraft.savedDeckId) {
      const deckId = activeDraft.savedDeckId;
      const knownCount = nextCards.filter((c) => c.reviewStatus === 'known').length;
      setCardsByDeck((prev) => ({ ...prev, [deckId]: nextCards }));
      if (guestMode || !user?.emailVerified) {
        persistGuestDecks(
          decks.map((d) =>
            d.id === deckId
              ? { ...d, knownCards: knownCount, cards: nextCards, updatedAtMs: Date.now() }
              : d
          )
        );
      } else {
        setDecks((prev) =>
          prev.map((d) =>
            d.id === deckId ? { ...d, knownCards: knownCount, updatedAtMs: Date.now() } : d
          )
        );
        await updateCardInFirestore(deckId, updatedCard, knownCount, nextCards.length);
      }
    }
  };

  const handleMarkCardInSavedDeck = async (
    deckId: string,
    cardId: string,
    status: ReviewStatus,
    overrideCards?: FlashcardItem[]
  ) => {
    const baseCards = overrideCards || cardsByDeck[deckId] || [];
    const nextCards = baseCards.map((c) =>
      c.id === cardId ? { ...c, reviewStatus: status } : c
    );
    const updatedCard = nextCards.find((c) => c.id === cardId);
    const knownCount = nextCards.filter((c) => c.reviewStatus === 'known').length;

    setCardsByDeck((prev) => ({ ...prev, [deckId]: nextCards }));
    if (guestMode || !user?.emailVerified) {
      persistGuestDecks(
        decks.map((d) =>
          d.id === deckId
            ? { ...d, knownCards: knownCount, cards: nextCards, updatedAtMs: Date.now() }
            : d
        )
      );
      return;
    }

    setDecks((prev) =>
      prev.map((d) =>
        d.id === deckId ? { ...d, knownCards: knownCount, updatedAtMs: Date.now() } : d
      )
    );
    if (updatedCard) {
      await updateCardInFirestore(deckId, updatedCard, knownCount, nextCards.length);
    }
  };

  const handleRenameDeck = async (deckId: string, newTitle: string, newSubject: string) => {
    if (guestMode || !user?.emailVerified) {
      persistGuestDecks(
        decks.map((d) =>
          d.id === deckId
            ? { ...d, title: newTitle, subject: newSubject, updatedAtMs: Date.now() }
            : d
        )
      );
      return;
    }
    await renameDeckInFirestore(deckId, newTitle, newSubject);
    setDecks((prev) =>
      prev.map((d) =>
        d.id === deckId
          ? { ...d, title: newTitle, subject: newSubject, updatedAtMs: Date.now() }
          : d
      )
    );
  };

  const handleDeleteDeck = async (deckId: string) => {
    if (guestMode || !user?.emailVerified) {
      persistGuestDecks(decks.filter((d) => d.id !== deckId));
    } else if (user) {
      await deleteDeckFromFirestore(deckId, user.uid);
      setDecks((prev) => prev.filter((d) => d.id !== deckId));
    }
    if (studyDeckId === deckId) {
      setStudyDeckId(null);
    }
    if (activeDraft?.savedDeckId === deckId) {
      setActiveDraft(null);
    }
  };

  const handleFinishStudySession = async (params: {
    deckId: string;
    deckTitle: string;
    cardsReviewed: number;
    cardsKnown: number;
    cardsToReview: number;
  }) => {
    if (guestMode || !user?.emailVerified) {
      const localSess: StudySession = {
        id: `guest_sess_${Date.now()}`,
        userId: 'guest',
        deckId: params.deckId,
        deckTitle: params.deckTitle,
        cardsReviewed: params.cardsReviewed,
        cardsKnown: params.cardsKnown,
        cardsToReview: params.cardsToReview,
        createdAtMs: Date.now(),
      };
      persistGuestSessions([localSess, ...sessions]);
      return;
    }
    const created = await recordStudySession({
      uid: user.uid,
      ...params,
    });
    setSessions((prev) => [created, ...prev]);
  };

  const handleUpdatePreferences = (next: StudyPreferences) => {
    setPreferences(next);
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleUpdateDisplayName = async (newName: string) => {
    if (!user) return;
    await updateProfile(user, { displayName: newName });
    if (user.emailVerified) {
      await updateUserProfileName(user.uid, newName, user.email || '');
    }
    setDisplayName(newName);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setGuestMode(false);
    setActiveTab('home');
  };

  useEffect(() => {
    if (activeTab === 'study' && decks.length > 0) {
      const target = decks.find((d) => d.id === studyDeckId) || decks[0];
      if (target) {
        if (studyDeckId !== target.id) setStudyDeckId(target.id);
        ensureDeckCardsLoaded(target);
      }
    }
  }, [activeTab, decks, studyDeckId, ensureDeckCardsLoaded]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#090B1A] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!user && !guestMode) {
    return <AuthScreen onContinueAsGuest={handleEnterGuestMode} />;
  }

  const activeStudyDeck = decks.find((d) => d.id === studyDeckId) || decks[0] || null;
  const activeStudyCards = activeStudyDeck ? cardsByDeck[activeStudyDeck.id] || [] : [];

  return (
    <div className="min-h-screen bg-[#090B1A] text-slate-100 pb-24 md:pb-12">
      {/* Desktop Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="hidden md:flex items-center justify-between gap-8 max-w-6xl mx-auto px-6 py-4 border-b border-white/10">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 font-display cursor-pointer"
        >
          Snap-to-Study AI
        </button>

        <nav className="flex items-center gap-6 text-sm font-medium text-slate-300">
          {(
            [
              { id: 'home', label: 'Home' },
              { id: 'cards', label: 'My Cards' },
              { id: 'study', label: 'Study' },
              { id: 'profile', label: 'Profile' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                activeTab === item.id
                  ? 'text-white border-b-2 border-violet-400'
                  : 'hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={() => openScan('camera')}
            className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-xs font-semibold text-white flex items-center gap-2 hover:brightness-110 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>Scan Notes</span>
          </button>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6">
        {user && !user.emailVerified && (
          <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-xs sm:text-sm text-amber-200 flex flex-wrap items-center justify-between gap-3">
            <span>
              Please verify your email address to enable cloud deck syncing, or sign in with Google.
            </span>
          </div>
        )}

        {globalBanner && (
          <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs sm:text-sm text-rose-200 flex items-center justify-between gap-3">
            <span>{globalBanner}</span>
            <button
              type="button"
              onClick={() => setGlobalBanner(null)}
              className="text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'home' && (
          <HomeView
            userName={displayName}
            decks={decks}
            onStartCameraScan={() => openScan('camera')}
            onStartUploadScan={() => openScan('upload')}
            onOpenDeck={handleOpenDeckWorkspace}
            onStudyDeck={handleOpenStudyDeck}
            onViewAllDecks={() => setActiveTab('cards')}
          />
        )}

        {activeTab === 'scan' &&
          (activeDraft ? (
            <DeckWorkspaceView
              draft={activeDraft}
              isSaving={savingDeck}
              isSaved={Boolean(activeDraft.savedDeckId)}
              onUpdateDraft={setActiveDraft}
              onSaveCollection={handleSaveCollection}
              onUpdateCardStatus={handleUpdateDraftCardStatus}
              onUpdateCardContent={handleUpdateDraftCardContent}
              onStartStudyMode={async () => {
                if (!activeDraft.savedDeckId) {
                  await handleSaveCollection(activeDraft.topic, activeDraft.subject);
                }
                setActiveTab('study');
              }}
              onScanAnother={() => openScan('camera')}
            />
          ) : (
            <ScanView
              key={scanSessionKey}
              initialMode={scanInitialMode}
              onDeckGenerated={(draft) => setActiveDraft(draft)}
            />
          ))}

        {activeTab === 'cards' && (
          <LibraryView
            decks={decks}
            loading={loadingDecks}
            onOpenDeck={handleOpenDeckWorkspace}
            onStudyDeck={handleOpenStudyDeck}
            onRenameDeck={handleRenameDeck}
            onDeleteDeck={handleDeleteDeck}
            onGoToScan={() => openScan('camera')}
          />
        )}

        {activeTab === 'study' && (
          <StudyView
            decks={decks}
            activeDeck={activeStudyDeck}
            activeCards={activeStudyCards}
            loadingCards={loadingStudyCards}
            preferences={preferences}
            onSelectDeck={handleOpenStudyDeck}
            onMarkCardStatus={(deckId, cardId, status) =>
              handleMarkCardInSavedDeck(deckId, cardId, status)
            }
            onFinishSession={handleFinishStudySession}
            onGoToScan={() => openScan('camera')}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            isGuest={guestMode || !user}
            fullName={displayName}
            email={user?.email || ''}
            decks={decks}
            sessions={sessions}
            preferences={preferences}
            onUpdatePreferences={handleUpdatePreferences}
            onUpdateDisplayName={handleUpdateDisplayName}
            onSignOut={handleSignOut}
            onOpenAuth={() => {
              setGuestMode(false);
            }}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (5 Tabs with Emphasized Scan CTA) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B0E23]/95 backdrop-blur-md border-t border-white/10 pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              activeTab === 'home' ? 'text-violet-300' : 'text-slate-400'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10px] font-medium">Home</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cards')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              activeTab === 'cards' ? 'text-violet-300' : 'text-slate-400'
            }`}
          >
            <Layers className="w-5 h-5" />
            <span className="text-[10px] font-medium">My Cards</span>
          </button>

          <div className="flex items-center justify-center -mt-4">
            <button
              type="button"
              onClick={() => openScan('camera')}
              aria-label="Scan Notes"
              className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-violet-600 to-blue-500 text-white shadow-lg shadow-violet-600/40 border border-white/20 flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform cursor-pointer"
            >
              <Camera className="w-5 h-5" />
              <span className="text-[10px] font-semibold">Scan</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('study')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              activeTab === 'study' ? 'text-violet-300' : 'text-slate-400'
            }`}
          >
            <BookOpen className="w-5 h-5" />
            <span className="text-[10px] font-medium">Study</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              activeTab === 'profile' ? 'text-violet-300' : 'text-slate-400'
            }`}
          >
            <UserIcon className="w-5 h-5" />
            <span className="text-[10px] font-medium">Profile</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
