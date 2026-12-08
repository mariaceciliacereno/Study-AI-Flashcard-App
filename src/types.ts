export type QuestionFormat =
  | 'Definition'
  | 'Concept'
  | 'Identification'
  | 'Understanding'
  | 'Application';

export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';

export type ReviewStatus = 'unreviewed' | 'known' | 'need_review';

export interface FlashcardItem {
  id: string;
  deckId?: string;
  orderIndex: number;
  question: string;
  answer: string;
  category: string;
  questionFormat: QuestionFormat;
  difficulty: DifficultyLevel;
  reviewStatus: ReviewStatus;
  uncertainTextNote: string;
}

export interface FlashcardDeck {
  id: string;
  userId: string;
  title: string;
  subject: string;
  topicSummary: string;
  sourceThumbnail: string;
  totalCards: number;
  knownCards: number;
  insufficientSourceNote: string;
  createdAtMs: number;
  updatedAtMs: number;
  cards?: FlashcardItem[];
}

export interface StudySession {
  id: string;
  userId: string;
  deckId: string;
  deckTitle: string;
  cardsReviewed: number;
  cardsKnown: number;
  cardsToReview: number;
  createdAtMs: number;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface GeneratedDeckDraft {
  topic: string;
  subject: string;
  topicSummary: string;
  hasSufficientContent: boolean;
  insufficientSourceNote: string;
  sourceImageDataUrl: string;
  sourceThumbnailDataUrl: string;
  sourceMimeType: string;
  flashcards: FlashcardItem[];
  savedDeckId?: string;
}

export interface StudyPreferences {
  autoAdvanceOnMark: boolean;
  shuffleByDefault: boolean;
}

export type AppTab = 'home' | 'cards' | 'scan' | 'study' | 'profile';
