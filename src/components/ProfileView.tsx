import React, { useState } from 'react';
import {
  Check,
  Clock,
  LogIn,
  LogOut,
  Sliders,
  User as UserIcon,
} from 'lucide-react';
import type { FlashcardDeck, StudyPreferences, StudySession } from '../types';

interface ProfileViewProps {
  isGuest: boolean;
  fullName: string;
  email: string;
  decks: FlashcardDeck[];
  sessions: StudySession[];
  preferences: StudyPreferences;
  onUpdatePreferences: (next: StudyPreferences) => void;
  onUpdateDisplayName: (name: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenAuth: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  isGuest,
  fullName,
  email,
  decks,
  sessions,
  preferences,
  onUpdatePreferences,
  onUpdateDisplayName,
  onSignOut,
  onOpenAuth,
}) => {
  const [nameInput, setNameInput] = useState(fullName);
  const [savingName, setSavingName] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const totalCards = decks.reduce((s, d) => s + d.totalCards, 0);
  const totalKnown = decks.reduce((s, d) => s + d.knownCards, 0);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim() || isGuest) return;
    setSavingName(true);
    setSavedNotice(false);
    try {
      await onUpdateDisplayName(nameInput.trim());
      setSavedNotice(true);
    } finally {
      setSavingName(false);
    }
  };

  const formatSessionDate = (ms: number) =>
    new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(ms));

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-white">Student Profile</h1>

      {/* Identity Card */}
      <section className="bg-[#11142D] border border-white/10 rounded-3xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-violet-600 to-blue-600 flex items-center justify-center text-white shrink-0">
              <UserIcon className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">{fullName}</h2>
              <p className="text-sm text-slate-400">
                {isGuest ? 'Local Guest Mode (saved on this device)' : email}
              </p>
            </div>
          </div>

          {isGuest ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In to Sync</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] px-4 rounded-xl bg-[#191D3D] border border-white/10 text-sm font-medium text-rose-200 hover:bg-rose-500/15 flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Log Out</span>
            </button>
          )}
        </div>

        {!isGuest && (
          <form onSubmit={handleSaveName} className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-white/10">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              maxLength={100}
              placeholder="Display name"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#090B1A] border border-white/10 text-sm text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
            <button
              type="submit"
              disabled={savingName}
              className="min-h-[44px] px-4 rounded-xl bg-[#191D3D] border border-white/15 text-sm font-medium text-white hover:bg-white/10 flex items-center justify-center gap-2 cursor-pointer"
            >
              {savedNotice && <Check className="w-4 h-4 text-emerald-400" />}
              <span>{savingName ? 'Saving...' : 'Update Name'}</span>
            </button>
          </form>
        )}

        <div className="grid grid-cols-3 gap-3 pt-2">
          <div className="rounded-2xl bg-[#090B1A] border border-white/10 p-3.5">
            <p className="text-xs text-slate-400">Decks</p>
            <p className="text-xl font-bold text-white font-mono-nums">{decks.length}</p>
          </div>
          <div className="rounded-2xl bg-[#090B1A] border border-white/10 p-3.5">
            <p className="text-xs text-slate-400">Total Cards</p>
            <p className="text-xl font-bold text-white font-mono-nums">{totalCards}</p>
          </div>
          <div className="rounded-2xl bg-[#090B1A] border border-white/10 p-3.5">
            <p className="text-xs text-slate-400">Known</p>
            <p className="text-xl font-bold text-emerald-300 font-mono-nums">{totalKnown}</p>
          </div>
        </div>
      </section>

      {/* Study Preferences */}
      <section className="bg-[#11142D] border border-white/10 rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-white">
          <Sliders className="w-4 h-4 text-sky-300" />
          <h2 className="text-base font-bold">Study Preferences</h2>
        </div>

        <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-white">Auto-advance after marking</p>
            <p className="text-xs text-slate-400">
              Automatically move to the next card when you tap Known or Need Review
            </p>
          </div>
          <input
            type="checkbox"
            checked={preferences.autoAdvanceOnMark}
            onChange={(e) =>
              onUpdatePreferences({
                ...preferences,
                autoAdvanceOnMark: e.target.checked,
              })
            }
            className="w-5 h-5 accent-violet-500 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-4 py-2 border-t border-white/10 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-white">Shuffle cards by default</p>
            <p className="text-xs text-slate-400">
              Randomize card order whenever opening Study Mode
            </p>
          </div>
          <input
            type="checkbox"
            checked={preferences.shuffleByDefault}
            onChange={(e) =>
              onUpdatePreferences({
                ...preferences,
                shuffleByDefault: e.target.checked,
              })
            }
            className="w-5 h-5 accent-violet-500 cursor-pointer"
          />
        </label>
      </section>

      {/* Recent Study Sessions */}
      <section className="bg-[#11142D] border border-white/10 rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-white">
          <Clock className="w-4 h-4 text-violet-300" />
          <h2 className="text-base font-bold">Recent Study Sessions</h2>
        </div>

        {sessions.length === 0 ? (
          <p className="text-sm text-slate-400">
            Complete a study session to see your review history here.
          </p>
        ) : (
          <div className="divide-y divide-white/10">
            {sessions.slice(0, 8).map((s) => (
              <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{s.deckTitle}</p>
                  <p className="text-xs text-slate-400">
                    {formatSessionDate(s.createdAtMs)}
                  </p>
                </div>
                <p className="text-xs text-slate-300 font-mono-nums whitespace-nowrap">
                  {s.cardsKnown} known · {s.cardsToReview} review
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
