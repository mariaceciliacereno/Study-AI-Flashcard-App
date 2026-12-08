import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import type {
  FlashcardDeck,
  FlashcardItem,
  StudySession,
  UserProfile,
} from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export async function syncUserProfile(
  uid: string,
  fullName: string,
  email: string
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    const cleanName = (fullName || email.split('@')[0] || 'Student').trim().slice(0, 100);
    const cleanEmail = email.trim().slice(0, 200);

    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        fullName: cleanName,
        email: cleanEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        uid,
        fullName: cleanName,
        email: cleanEmail,
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
    }

    const existingData = snap.data();
    return {
      uid,
      fullName: String(existingData.fullName || cleanName),
      email: String(existingData.email || cleanEmail),
      createdAtMs: toMs(existingData.createdAt),
      updatedAtMs: toMs(existingData.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileName(uid: string, fullName: string, email: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    const cleanName = fullName.trim().slice(0, 100);
    if (!cleanName) throw new Error('Name cannot be empty.');
    await updateDoc(doc(db, 'users', uid), {
      fullName: cleanName,
      email: email.trim().slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserDecks(uid: string): Promise<FlashcardDeck[]> {
  const path = 'flashcard_decks';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          title: String(data.title),
          subject: String(data.subject),
          topicSummary: String(data.topicSummary || ''),
          sourceThumbnail: String(data.sourceThumbnail || ''),
          totalCards: Number(data.totalCards || 0),
          knownCards: Number(data.knownCards || 0),
          insufficientSourceNote: String(data.insufficientSourceNote || ''),
          createdAtMs: toMs(data.createdAt),
          updatedAtMs: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchDeckCards(deckId: string, uid: string): Promise<FlashcardItem[]> {
  const path = `flashcard_decks/${deckId}/cards`;
  try {
    const q = query(
      collection(db, 'flashcard_decks', deckId, 'cards'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          deckId: String(data.deckId),
          orderIndex: Number(data.orderIndex ?? 0),
          question: String(data.question),
          answer: String(data.answer),
          category: String(data.category),
          questionFormat: data.questionFormat,
          difficulty: data.difficulty,
          reviewStatus: data.reviewStatus,
          uncertainTextNote: String(data.uncertainTextNote || ''),
        } as FlashcardItem;
      })
      .sort((a, b) => a.orderIndex - b.orderIndex);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveDeckWithCards(params: {
  uid: string;
  title: string;
  subject: string;
  topicSummary: string;
  sourceThumbnail: string;
  insufficientSourceNote: string;
  cards: FlashcardItem[];
}): Promise<FlashcardDeck> {
  const deckId = generateSafeId('deck');
  const path = `flashcard_decks/${deckId}`;
  try {
    const batch = writeBatch(db);
    const deckRef = doc(db, 'flashcard_decks', deckId);

    const safeTitle = params.title.trim().slice(0, 140) || 'Scanned Study Notes';
    const safeSubject = params.subject.trim().slice(0, 80) || 'General Study';
    const safeSummary = params.topicSummary.trim().slice(0, 400);
    const safeThumb = params.sourceThumbnail.length <= 120000 ? params.sourceThumbnail : '';
    const safeInsufficient = params.insufficientSourceNote.trim().slice(0, 500);
    const knownCount = params.cards.filter((c) => c.reviewStatus === 'known').length;

    batch.set(deckRef, {
      userId: params.uid,
      title: safeTitle,
      subject: safeSubject,
      topicSummary: safeSummary,
      sourceThumbnail: safeThumb,
      totalCards: params.cards.length,
      knownCards: knownCount,
      insufficientSourceNote: safeInsufficient,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const savedCards: FlashcardItem[] = params.cards.slice(0, 100).map((card, index) => {
      const cardId = generateSafeId(`c${index}`);
      const cardRef = doc(db, 'flashcard_decks', deckId, 'cards', cardId);
      batch.set(cardRef, {
        deckId,
        userId: params.uid,
        orderIndex: index,
        question: card.question.trim().slice(0, 600),
        answer: card.answer.trim().slice(0, 1200),
        category: (card.category || safeSubject).trim().slice(0, 80),
        questionFormat: card.questionFormat,
        difficulty: card.difficulty,
        reviewStatus: card.reviewStatus,
        uncertainTextNote: (card.uncertainTextNote || '').trim().slice(0, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        ...card,
        id: cardId,
        deckId,
        orderIndex: index,
      };
    });

    await batch.commit();

    return {
      id: deckId,
      userId: params.uid,
      title: safeTitle,
      subject: safeSubject,
      topicSummary: safeSummary,
      sourceThumbnail: safeThumb,
      totalCards: savedCards.length,
      knownCards: knownCount,
      insufficientSourceNote: safeInsufficient,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
      cards: savedCards,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function renameDeckInFirestore(
  deckId: string,
  title: string,
  subject: string
): Promise<void> {
  const path = `flashcard_decks/${deckId}`;
  try {
    await updateDoc(doc(db, 'flashcard_decks', deckId), {
      title: title.trim().slice(0, 140),
      subject: subject.trim().slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCardInFirestore(
  deckId: string,
  card: FlashcardItem,
  newKnownCount: number,
  totalCards: number
): Promise<void> {
  const path = `flashcard_decks/${deckId}/cards/${card.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'flashcard_decks', deckId, 'cards', card.id), {
      question: card.question.trim().slice(0, 600),
      answer: card.answer.trim().slice(0, 1200),
      category: card.category.trim().slice(0, 80),
      questionFormat: card.questionFormat,
      difficulty: card.difficulty,
      reviewStatus: card.reviewStatus,
      uncertainTextNote: (card.uncertainTextNote || '').trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'flashcard_decks', deckId), {
      knownCards: Math.max(0, Math.min(newKnownCount, totalCards)),
      totalCards,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDeckFromFirestore(deckId: string, uid: string): Promise<void> {
  const path = `flashcard_decks/${deckId}`;
  try {
    const cardsSnap = await getDocs(
      query(
        collection(db, 'flashcard_decks', deckId, 'cards'),
        where('userId', '==', uid),
        limit(100)
      )
    );
    const batch = writeBatch(db);
    cardsSnap.docs.forEach((c) => batch.delete(c.ref));
    batch.delete(doc(db, 'flashcard_decks', deckId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordStudySession(params: {
  uid: string;
  deckId: string;
  deckTitle: string;
  cardsReviewed: number;
  cardsKnown: number;
  cardsToReview: number;
}): Promise<StudySession> {
  const sessionId = generateSafeId('sess');
  const path = `study_sessions/${sessionId}`;
  try {
    await setDoc(doc(db, 'study_sessions', sessionId), {
      userId: params.uid,
      deckId: params.deckId,
      deckTitle: params.deckTitle.trim().slice(0, 140),
      cardsReviewed: Math.max(0, Math.min(500, Math.round(params.cardsReviewed))),
      cardsKnown: Math.max(0, Math.min(500, Math.round(params.cardsKnown))),
      cardsToReview: Math.max(0, Math.min(500, Math.round(params.cardsToReview))),
      createdAt: serverTimestamp(),
    });
    return {
      id: sessionId,
      userId: params.uid,
      deckId: params.deckId,
      deckTitle: params.deckTitle,
      cardsReviewed: params.cardsReviewed,
      cardsKnown: params.cardsKnown,
      cardsToReview: params.cardsToReview,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchStudySessions(uid: string): Promise<StudySession[]> {
  const path = 'study_sessions';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          deckId: String(data.deckId),
          deckTitle: String(data.deckTitle),
          cardsReviewed: Number(data.cardsReviewed || 0),
          cardsKnown: Number(data.cardsKnown || 0),
          cardsToReview: Number(data.cardsToReview || 0),
          createdAtMs: toMs(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
