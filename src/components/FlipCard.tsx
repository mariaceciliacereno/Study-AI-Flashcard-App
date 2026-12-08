import React from 'react';
import { AlertTriangle, CheckCircle2, RotateCw } from 'lucide-react';
import type { FlashcardItem } from '../types';

interface FlipCardProps {
  card: FlashcardItem;
  isFlipped: boolean;
  onToggleFlip: () => void;
}

export const FlipCard: React.FC<FlipCardProps> = ({
  card,
  isFlipped,
  onToggleFlip,
}) => {
  const statusLabel =
    card.reviewStatus === 'known'
      ? 'Known'
      : card.reviewStatus === 'need_review'
        ? 'Need Review'
        : 'Unreviewed';

  const statusColor =
    card.reviewStatus === 'known'
      ? 'text-emerald-300'
      : card.reviewStatus === 'need_review'
        ? 'text-amber-300'
        : 'text-slate-400';

  return (
    <div className="perspective-1200 w-full">
      <button
        type="button"
        onClick={onToggleFlip}
        aria-label={isFlipped ? 'Flip card to show question' : 'Flip card to reveal answer'}
        className={`relative w-full min-h-[290px] sm:min-h-[330px] text-left preserve-3d transition-transform duration-500 ease-out cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded-3xl ${
          isFlipped ? 'rotate-y-180' : ''
        }`}
      >
        {/* Front Face */}
        <div className="backface-hidden absolute inset-0 bg-gradient-to-br from-[#171B42] to-[#10132C] border border-white/15 rounded-3xl p-6 sm:p-8 flex flex-col justify-between shadow-xl shadow-indigo-950/40">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-300 truncate max-w-[70%]">
              <span>{card.category}</span>
              <span aria-hidden="true"> · </span>
              <span>{card.questionFormat}</span>
              <span aria-hidden="true"> · </span>
              <span>{card.difficulty}</span>
            </div>
            <span className={`font-medium flex items-center gap-1 ${statusColor}`}>
              {card.reviewStatus === 'known' && <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>{statusLabel}</span>
            </span>
          </div>

          <div className="my-auto py-4 space-y-3">
            <p className="text-xs font-medium text-sky-300">Question</p>
            <h3 className="text-xl sm:text-2xl font-bold text-white leading-snug">
              {card.question}
            </h3>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-white/10">
            <span>Tap card to reveal answer</span>
            <RotateCw className="w-4 h-4 text-slate-400" />
          </div>
        </div>

        {/* Back Face */}
        <div className="backface-hidden rotate-y-180 absolute inset-0 bg-gradient-to-br from-[#1B1848] to-[#0F132E] border border-violet-400/35 rounded-3xl p-6 sm:p-8 flex flex-col justify-between shadow-xl shadow-violet-950/40">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-violet-300">Answer</span>
            <span className="text-slate-400">
              <span>{card.category}</span>
              <span aria-hidden="true"> · </span>
              <span>{card.difficulty}</span>
            </span>
          </div>

          <div className="my-auto py-4 space-y-3 overflow-y-auto max-h-[210px]">
            <p className="text-base sm:text-lg text-slate-100 leading-relaxed whitespace-pre-line">
              {card.answer}
            </p>
            {card.uncertainTextNote && (
              <div className="flex items-start gap-2 rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-xs text-amber-200">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>Unclear handwriting note: {card.uncertainTextNote}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-white/10">
            <span>Tap card to view question</span>
            <RotateCw className="w-4 h-4 text-violet-300" />
          </div>
        </div>
      </button>
    </div>
  );
};
