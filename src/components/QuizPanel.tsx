import React, { useState, useEffect } from 'react';
import { CheckCircle2, XCircle, RotateCcw, Award, HelpCircle } from 'lucide-react';
import { QuizQuestion } from '../types/textbook';
import { MathRender, RichText } from './MathBlock';

interface QuizPanelProps {
  lectureId: string;
  questions: QuizQuestion[];
  savedAnswers: Record<string, number>;
  onAnswer: (questionId: string, optionIndex: number) => void;
  onReset: () => void;
}

export const QuizPanel: React.FC<QuizPanelProps> = ({
  lectureId,
  questions,
  savedAnswers,
  onAnswer,
  onReset,
}) => {
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const init: Record<string, boolean> = {};
    for (const q of questions) {
      if (savedAnswers[q.id] !== undefined) init[q.id] = true;
    }
    setRevealed(init);
  }, [lectureId, questions, savedAnswers]);

  const answeredCount = questions.filter((q) => savedAnswers[q.id] !== undefined).length;
  const correctCount = questions.filter((q) => savedAnswers[q.id] === q.correctIndex).length;
  const allDone = answeredCount === questions.length && questions.length > 0;

  return (
    <div className="rounded-2xl border border-stone-200 bg-white shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-stone-50/80 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <HelpCircle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-stone-900">Завдання для самоперевірки</h3>
            <p className="text-xs text-stone-500">
              Перевірте засвоєння матеріалу лекції • {correctCount} / {questions.length} правильних
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {allDone && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                correctCount === questions.length
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
            >
              <Award className="h-3.5 w-3.5" />
              {Math.round((correctCount / questions.length) * 100)}%
            </span>
          )}
          {answeredCount > 0 && (
            <button
              onClick={() => {
                setRevealed({});
                onReset();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Скинути
            </button>
          )}
        </div>
      </div>

      <div className="divide-y divide-stone-100">
        {questions.map((q, qIdx) => {
          const selected = savedAnswers[q.id];
          const isRevealed = revealed[q.id] || selected !== undefined;
          const isCorrect = selected === q.correctIndex;

          return (
            <div key={q.id} className="p-6 space-y-3.5">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xs font-semibold text-stone-700">
                  {qIdx + 1}
                </span>
                <div className="space-y-2 flex-1">
                  <p className="text-sm font-medium text-stone-900 leading-relaxed">
                    <RichText text={q.question} />
                  </p>
                  {q.formula && (
                    <div className="rounded-lg bg-stone-50 px-4 py-2 border border-stone-200/70">
                      <MathRender latex={q.formula} display />
                    </div>
                  )}
                </div>
              </div>

              <div className="grid gap-2 pl-9">
                {q.options.map((opt, optIdx) => {
                  const chosen = selected === optIdx;
                  const right = optIdx === q.correctIndex;
                  let style =
                    'border-stone-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40 text-stone-800';
                  if (isRevealed) {
                    if (right) {
                      style = 'border-emerald-400 bg-emerald-50/80 text-emerald-950 font-medium';
                    } else if (chosen && !right) {
                      style = 'border-rose-400 bg-rose-50/80 text-rose-950';
                    } else {
                      style = 'border-stone-200/70 bg-stone-50/50 text-stone-500';
                    }
                  }

                  return (
                    <button
                      key={optIdx}
                      onClick={() => {
                        onAnswer(q.id, optIdx);
                        setRevealed((r) => ({ ...r, [q.id]: true }));
                      }}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left text-sm transition cursor-pointer ${style}`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="font-mono text-xs opacity-60">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        <RichText text={opt} />
                      </span>
                      {isRevealed && right && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      )}
                      {isRevealed && chosen && !right && (
                        <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                      )}
                    </button>
                  );
                })}
              </div>

              {isRevealed && (
                <div
                  className={`ml-9 rounded-xl px-4 py-3 text-xs leading-relaxed border ${
                    isCorrect
                      ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50/70 border-amber-200 text-amber-950'
                  }`}
                >
                  <span className="font-semibold">
                    {isCorrect ? 'Правильно! ' : 'Пояснення: '}
                  </span>
                  <RichText text={q.explanation} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
