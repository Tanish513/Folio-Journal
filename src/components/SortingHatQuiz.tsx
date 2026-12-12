import React, { useState } from 'react';
import { Check, RotateCcw, Sparkles } from 'lucide-react';
import type { HogwartsHouse } from '../types/journal';
import {
  computeSortedHouse,
  getHogwartsHouseDef,
  SORTING_QUIZ_QUESTIONS,
} from '../utils/hogwarts';

interface SortingHatQuizProps {
  currentHouse: HogwartsHouse;
  onSortedHouse: (house: HogwartsHouse) => void;
}

export const SortingHatQuiz: React.FC<SortingHatQuizProps> = ({
  currentHouse,
  onSortedHouse,
}) => {
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState<Record<string, HogwartsHouse>>({});
  const [sortedResult, setSortedResult] = useState<HogwartsHouse | null>(null);

  const answeredCount = Object.keys(answers).length;
  const allAnswered = answeredCount === SORTING_QUIZ_QUESTIONS.length;

  const handlePick = (questionId: string, house: HogwartsHouse) => {
    const next = { ...answers, [questionId]: house };
    setAnswers(next);
    if (Object.keys(next).length === SORTING_QUIZ_QUESTIONS.length) {
      const winner = computeSortedHouse(next);
      setSortedResult(winner);
      onSortedHouse(winner);
    }
  };

  const handleReset = () => {
    setAnswers({});
    setSortedResult(null);
  };

  if (!open) {
    return (
      <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] m-0" style={{ color: 'var(--ink-3)' }}>
          Unsure which House fits your writing rhythm?
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="folio-btn-outline !min-h-[30px] !px-2.5 text-xs"
          style={{ borderColor: 'var(--violet-ink)', color: 'var(--violet-ink)' }}
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Take Sorting Hat quiz</span>
        </button>
      </div>
    );
  }

  const winnerDef = sortedResult ? getHogwartsHouseDef(sortedResult) : null;

  return (
    <div
      className="mt-2 p-3.5 border space-y-3"
      style={{
        background: 'var(--paper-raised)',
        borderColor: 'var(--rule)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold m-0" style={{ color: 'var(--ink)' }}>
            The Sorting Ceremony
          </p>
          <p className="text-[11px] m-0" style={{ color: 'var(--ink-3)' }}>
            Answer three quick questions to sort your chronicle ({answeredCount}/3)
          </p>
        </div>
        <div className="flex items-center gap-2">
          {answeredCount > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 bg-transparent border-0 p-0 text-[11px] underline underline-offset-4 cursor-pointer"
              style={{ color: 'var(--ink-3)' }}
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="bg-transparent border-0 p-0 text-[11px] underline underline-offset-4 cursor-pointer"
            style={{ color: 'var(--ink-2)' }}
          >
            Hide
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {SORTING_QUIZ_QUESTIONS.map((q, idx) => {
          const selected = answers[q.id];
          return (
            <fieldset key={q.id} className="border-0 p-0 m-0 space-y-1.5">
              <legend className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
                {idx + 1}. {q.prompt}
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {q.options.map((opt) => {
                  const isSelected = selected === opt.house;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handlePick(q.id, opt.house)}
                      className="text-left px-2.5 py-2 border text-xs cursor-pointer flex items-start justify-between gap-2 transition-colors"
                      style={{
                        borderColor: isSelected ? 'var(--violet)' : 'var(--rule)',
                        background: isSelected ? 'var(--paper-subtle)' : 'var(--paper)',
                        color: isSelected ? 'var(--ink)' : 'var(--ink-2)',
                      }}
                    >
                      <span className="leading-snug">{opt.label}</span>
                      {isSelected && (
                        <Check
                          className="w-3.5 h-3.5 shrink-0 mt-0.5"
                          style={{ color: 'var(--violet-ink)' }}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>

      {allAnswered && winnerDef && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 border flex items-center justify-between gap-3"
          style={{
            borderColor: 'var(--violet)',
            background: 'var(--paper-subtle)',
          }}
        >
          <div>
            <p className="text-xs font-semibold m-0" style={{ color: 'var(--violet-ink)' }}>
              Sorted into {winnerDef.name}!
            </p>
            <p className="text-[11px] m-0 mt-0.5" style={{ color: 'var(--ink-2)' }}>
              “{winnerDef.motto}” · {winnerDef.commonRoom}
              {currentHouse === winnerDef.id ? ' (Applied)' : ''}
            </p>
          </div>
          <span
            aria-hidden="true"
            className="w-7 h-7 shrink-0 border flex items-center justify-center font-display text-xs font-bold"
            style={{
              background: winnerDef.bannerHex,
              borderColor: winnerDef.metalHex,
              color: '#FFF9EC',
            }}
          >
            {winnerDef.name[0]}
          </span>
        </div>
      )}
    </div>
  );
};
