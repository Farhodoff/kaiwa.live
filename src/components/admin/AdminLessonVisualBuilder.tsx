import React from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import type { GrammarRule, LessonStep, PracticeExercise, VocabItem } from '../../types/lesson';
import { Button } from '../ui/Button';
import { AdminLessonQuestionBuilder } from './AdminLessonQuestionBuilder';

interface AdminLessonVisualBuilderProps {
  steps: LessonStep[];
  onChange: (steps: LessonStep[]) => void;
}

const swap = <T,>(items: T[], from: number, to: number): T[] => {
  if (to < 0 || to >= items.length) return items;
  const next = [...items];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
};

const ItemActions: React.FC<{
  label: string;
  index: number;
  total: number;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
}> = ({ label, index, total, onMove, onDelete }) => (
  <div className="flex items-center gap-1">
    <Button
      type="button"
      variant="secondary"
      aria-label={`${label}ni yuqoriga ko‘chirish`}
      disabled={index === 0}
      className="h-8 px-2"
      onClick={() => onMove(-1)}
    >
      <ChevronUp size={13} />
    </Button>
    <Button
      type="button"
      variant="secondary"
      aria-label={`${label}ni pastga ko‘chirish`}
      disabled={index === total - 1}
      className="h-8 px-2"
      onClick={() => onMove(1)}
    >
      <ChevronDown size={13} />
    </Button>
    <Button
      type="button"
      variant="secondary"
      aria-label={`${label}ni o‘chirish`}
      className="h-8 px-2 text-destructive"
      onClick={onDelete}
    >
      <Trash2 size={13} />
    </Button>
  </div>
);

const makeExercise = (stepId: string, type: PracticeExercise['type']): PracticeExercise => {
  const base = {
    id: `${stepId}-exercise-${Date.now()}`,
    type,
    prompt: 'Yangi mashq savoli',
    explanation: 'Javob izohi',
  };
  if (type === 'sentence-order') {
    return {
      ...base,
      fragments: ['私', 'は', '学生', 'です'],
      correctOrder: [0, 1, 2, 3],
      correctAnswer: '私は学生です',
    };
  }
  if (type === 'fill-in-blank') return { ...base, correctAnswer: 'です' };
  if (type === 'true-false')
    return { ...base, options: ['To‘g‘ri', 'Noto‘g‘ri'], correctAnswer: 0 };
  return { ...base, options: ['To‘g‘ri javob', 'Noto‘g‘ri javob'], correctAnswer: 0 };
};

export const AdminLessonVisualBuilder: React.FC<AdminLessonVisualBuilderProps> = ({
  steps,
  onChange,
}) => {
  const updateStep = (stepIndex: number, nextStep: LessonStep) => {
    onChange(steps.map((step, index) => (index === stepIndex ? nextStep : step)));
  };

  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
      {steps.map((step, stepIndex) => {
        if (step.type === 'learn' && step.learnData) {
          const data = step.learnData;
          const vocabulary = data.vocabulary || [];
          const grammarRules = data.grammarRules || [];
          const updateVocabulary = (next: VocabItem[]) =>
            updateStep(stepIndex, { ...step, learnData: { ...data, vocabulary: next } });
          const updateGrammar = (next: GrammarRule[]) =>
            updateStep(stepIndex, { ...step, learnData: { ...data, grammarRules: next } });

          return (
            <section key={step.id} className="rounded-xl border border-border bg-background p-3">
              <h3 className="text-sm font-black text-foreground">
                1. O‘rganish: lug‘at va grammatika
              </h3>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <label className="text-xs font-bold text-foreground">
                  Mavzu nomi
                  <input
                    value={data.title}
                    onChange={(e) =>
                      updateStep(stepIndex, {
                        ...step,
                        learnData: { ...data, title: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-card p-2"
                  />
                </label>
                <label className="text-xs font-bold text-foreground">
                  Daqiqa
                  <input
                    type="number"
                    min={1}
                    value={step.estimatedMinutes}
                    onChange={(e) =>
                      updateStep(stepIndex, { ...step, estimatedMinutes: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-card p-2"
                  />
                </label>
              </div>
              <label className="mt-2 block text-xs font-bold text-foreground">
                Tushuntirish
                <textarea
                  rows={4}
                  value={data.explanation}
                  onChange={(e) =>
                    updateStep(stepIndex, {
                      ...step,
                      learnData: { ...data, explanation: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-card p-2"
                />
              </label>

              <div className="mt-4 flex items-center justify-between gap-2">
                <h4 className="text-xs font-black text-foreground">
                  Lug‘atlar ({vocabulary.length})
                </h4>
                <Button
                  type="button"
                  variant="secondary"
                  className="gap-1 text-xs"
                  onClick={() =>
                    updateVocabulary([
                      ...vocabulary,
                      { term: '単語', reading: 'たんご', meaning: 'yangi so‘z' },
                    ])
                  }
                >
                  <Plus size={13} /> Lug‘at qo‘shish
                </Button>
              </div>
              <div className="mt-2 space-y-2">
                {vocabulary.map((item, index) => (
                  <div
                    key={`${step.id}-vocab-${index}`}
                    className="rounded-lg border border-border bg-card p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-foreground">Lug‘at {index + 1}</span>
                      <ItemActions
                        label={`${index + 1}-lug‘at`}
                        index={index}
                        total={vocabulary.length}
                        onMove={(direction) =>
                          updateVocabulary(swap(vocabulary, index, index + direction))
                        }
                        onDelete={() => updateVocabulary(vocabulary.filter((_, i) => i !== index))}
                      />
                    </div>
                    <div className="mt-2 grid gap-2 sm:grid-cols-3">
                      {(
                        [
                          ['term', 'Yaponcha'],
                          ['reading', 'O‘qilishi'],
                          ['meaning', 'Ma’nosi'],
                        ] as const
                      ).map(([field, label]) => (
                        <label key={field} className="text-[11px] font-bold text-foreground">
                          {label}
                          <input
                            value={item[field] || ''}
                            onChange={(e) =>
                              updateVocabulary(
                                vocabulary.map((entry, i) =>
                                  i === index ? { ...entry, [field]: e.target.value } : entry,
                                ),
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                          />
                        </label>
                      ))}
                    </div>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <label className="text-[11px] font-bold text-foreground">
                        Misol gap
                        <input
                          value={item.exampleSentence || ''}
                          onChange={(e) =>
                            updateVocabulary(
                              vocabulary.map((entry, i) =>
                                i === index ? { ...entry, exampleSentence: e.target.value } : entry,
                              ),
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                        />
                      </label>
                      <label className="text-[11px] font-bold text-foreground">
                        Misol tarjimasi
                        <input
                          value={item.exampleTranslation || ''}
                          onChange={(e) =>
                            updateVocabulary(
                              vocabulary.map((entry, i) =>
                                i === index
                                  ? { ...entry, exampleTranslation: e.target.value }
                                  : entry,
                              ),
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2">
                <h4 className="text-xs font-black text-foreground">
                  Grammatika ({grammarRules.length})
                </h4>
                <Button
                  type="button"
                  variant="secondary"
                  className="gap-1 text-xs"
                  onClick={() =>
                    updateGrammar([
                      ...grammarRules,
                      {
                        pattern: '〜です',
                        meaning: 'Ma’nosi',
                        examples: [{ sentence: '学生です。', translation: 'Talabaman.' }],
                      },
                    ])
                  }
                >
                  <Plus size={13} /> Qoida qo‘shish
                </Button>
              </div>
              <div className="mt-2 space-y-2">
                {grammarRules.map((rule, index) => (
                  <div
                    key={`${step.id}-grammar-${index}`}
                    className="rounded-lg border border-border bg-card p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-foreground">Qoida {index + 1}</span>
                      <ItemActions
                        label={`${index + 1}-qoida`}
                        index={index}
                        total={grammarRules.length}
                        onMove={(direction) =>
                          updateGrammar(swap(grammarRules, index, index + direction))
                        }
                        onDelete={() => updateGrammar(grammarRules.filter((_, i) => i !== index))}
                      />
                    </div>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <label className="text-[11px] font-bold text-foreground">
                        Pattern
                        <input
                          value={rule.pattern}
                          onChange={(e) =>
                            updateGrammar(
                              grammarRules.map((entry, i) =>
                                i === index ? { ...entry, pattern: e.target.value } : entry,
                              ),
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                        />
                      </label>
                      <label className="text-[11px] font-bold text-foreground">
                        Ma’nosi
                        <input
                          value={rule.meaning}
                          onChange={(e) =>
                            updateGrammar(
                              grammarRules.map((entry, i) =>
                                i === index ? { ...entry, meaning: e.target.value } : entry,
                              ),
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                        />
                      </label>
                    </div>
                    <label className="mt-2 block text-[11px] font-bold text-foreground">
                      Qo‘llanish izohi
                      <textarea
                        rows={2}
                        value={rule.usageNotes || ''}
                        onChange={(e) =>
                          updateGrammar(
                            grammarRules.map((entry, i) =>
                              i === index ? { ...entry, usageNotes: e.target.value } : entry,
                            ),
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                      />
                    </label>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <label className="text-[11px] font-bold text-foreground">
                        Misol gap
                        <input
                          value={rule.examples[0]?.sentence || ''}
                          onChange={(e) =>
                            updateGrammar(
                              grammarRules.map((entry, i) =>
                                i === index
                                  ? {
                                      ...entry,
                                      examples: [
                                        {
                                          sentence: e.target.value,
                                          translation: entry.examples[0]?.translation || '',
                                        },
                                        ...entry.examples.slice(1),
                                      ],
                                    }
                                  : entry,
                              ),
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                        />
                      </label>
                      <label className="text-[11px] font-bold text-foreground">
                        Tarjima
                        <input
                          value={rule.examples[0]?.translation || ''}
                          onChange={(e) =>
                            updateGrammar(
                              grammarRules.map((entry, i) =>
                                i === index
                                  ? {
                                      ...entry,
                                      examples: [
                                        {
                                          sentence: entry.examples[0]?.sentence || '',
                                          translation: e.target.value,
                                        },
                                        ...entry.examples.slice(1),
                                      ],
                                    }
                                  : entry,
                              ),
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        }

        if (step.type === 'practice' && step.practiceData) {
          const data = step.practiceData;
          const exercises = data.exercises;
          const updateExercises = (next: PracticeExercise[]) =>
            updateStep(stepIndex, { ...step, practiceData: { ...data, exercises: next } });
          return (
            <section key={step.id} className="rounded-xl border border-border bg-background p-3">
              <h3 className="text-sm font-black text-foreground">2. Mashqlar</h3>
              <label className="mt-2 block text-xs font-bold text-foreground">
                Ko‘rsatma
                <input
                  value={data.instructions}
                  onChange={(e) =>
                    updateStep(stepIndex, {
                      ...step,
                      practiceData: { ...data, instructions: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-card p-2"
                />
              </label>
              <div className="mt-3 space-y-3">
                {exercises.map((exercise, index) => (
                  <div key={exercise.id} className="rounded-lg border border-border bg-card p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-foreground">Mashq {index + 1}</span>
                      <ItemActions
                        label={`${index + 1}-mashq`}
                        index={index}
                        total={exercises.length}
                        onMove={(direction) =>
                          updateExercises(swap(exercises, index, index + direction))
                        }
                        onDelete={() => updateExercises(exercises.filter((_, i) => i !== index))}
                      />
                    </div>
                    <div className="mt-2 grid gap-2 sm:grid-cols-[180px_1fr]">
                      <label className="text-[11px] font-bold text-foreground">
                        Turi
                        <select
                          value={exercise.type}
                          onChange={(e) =>
                            updateExercises(
                              exercises.map((entry, i) =>
                                i === index
                                  ? makeExercise(
                                      step.id,
                                      e.target.value as PracticeExercise['type'],
                                    )
                                  : entry,
                              ),
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                        >
                          <option value="multiple-choice">Multiple choice</option>
                          <option value="fill-in-blank">Fill in blank</option>
                          <option value="sentence-order">Sentence order</option>
                          <option value="true-false">True / false</option>
                        </select>
                      </label>
                      <label className="text-[11px] font-bold text-foreground">
                        Savol
                        <input
                          value={exercise.prompt}
                          onChange={(e) =>
                            updateExercises(
                              exercises.map((entry, i) =>
                                i === index ? { ...entry, prompt: e.target.value } : entry,
                              ),
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                        />
                      </label>
                    </div>
                    {(exercise.type === 'multiple-choice' || exercise.type === 'true-false') && (
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {(exercise.options || []).map((option, optionIndex) => (
                          <label
                            key={optionIndex}
                            className="text-[11px] font-bold text-foreground"
                          >
                            {String.fromCharCode(65 + optionIndex)} variant
                            <span className="mt-1 flex gap-1">
                              <input
                                value={option}
                                onChange={(e) => {
                                  const options = [...(exercise.options || [])];
                                  options[optionIndex] = e.target.value;
                                  updateExercises(
                                    exercises.map((entry, i) =>
                                      i === index ? { ...entry, options } : entry,
                                    ),
                                  );
                                }}
                                className="min-w-0 flex-1 rounded-lg border border-border bg-background p-2"
                              />
                              {exercise.type === 'multiple-choice' &&
                                (exercise.options?.length || 0) > 2 && (
                                  <button
                                    type="button"
                                    aria-label={`${String.fromCharCode(65 + optionIndex)} variantni o‘chirish`}
                                    onClick={() => {
                                      const options = (exercise.options || []).filter(
                                        (_, i) => i !== optionIndex,
                                      );
                                      const currentAnswer = Number(exercise.correctAnswer);
                                      const correctAnswer =
                                        currentAnswer === optionIndex
                                          ? 0
                                          : currentAnswer > optionIndex
                                            ? currentAnswer - 1
                                            : currentAnswer;
                                      updateExercises(
                                        exercises.map((entry, i) =>
                                          i === index
                                            ? { ...entry, options, correctAnswer }
                                            : entry,
                                        ),
                                      );
                                    }}
                                    className="rounded-lg border border-border px-2 text-destructive hover:bg-muted"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                            </span>
                          </label>
                        ))}
                        <label className="text-[11px] font-bold text-foreground">
                          To‘g‘ri javob
                          <select
                            value={Number(exercise.correctAnswer)}
                            onChange={(e) =>
                              updateExercises(
                                exercises.map((entry, i) =>
                                  i === index
                                    ? { ...entry, correctAnswer: Number(e.target.value) }
                                    : entry,
                                ),
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                          >
                            {(exercise.options || []).map((_, optionIndex) => (
                              <option key={optionIndex} value={optionIndex}>
                                {String.fromCharCode(65 + optionIndex)}
                              </option>
                            ))}
                          </select>
                        </label>
                        {exercise.type === 'multiple-choice' && (
                          <Button
                            type="button"
                            variant="secondary"
                            className="gap-1 self-end text-xs"
                            onClick={() =>
                              updateExercises(
                                exercises.map((entry, i) =>
                                  i === index
                                    ? {
                                        ...entry,
                                        options: [
                                          ...(entry.options || []),
                                          `Variant ${(entry.options?.length || 0) + 1}`,
                                        ],
                                      }
                                    : entry,
                                ),
                              )
                            }
                          >
                            <Plus size={13} /> Variant qo‘shish
                          </Button>
                        )}
                      </div>
                    )}
                    {exercise.type === 'fill-in-blank' && (
                      <label className="mt-2 block text-[11px] font-bold text-foreground">
                        To‘g‘ri javob
                        <input
                          value={String(exercise.correctAnswer)}
                          onChange={(e) =>
                            updateExercises(
                              exercises.map((entry, i) =>
                                i === index ? { ...entry, correctAnswer: e.target.value } : entry,
                              ),
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                        />
                      </label>
                    )}
                    {exercise.type === 'sentence-order' && (
                      <label className="mt-2 block text-[11px] font-bold text-foreground">
                        Bo‘laklar (`|` bilan ajrating)
                        <input
                          value={(exercise.fragments || []).join(' | ')}
                          onChange={(e) => {
                            const fragments = e.target.value
                              .split('|')
                              .map((part) => part.trim())
                              .filter(Boolean);
                            updateExercises(
                              exercises.map((entry, i) =>
                                i === index
                                  ? {
                                      ...entry,
                                      fragments,
                                      correctOrder: fragments.map(
                                        (_, fragmentIndex) => fragmentIndex,
                                      ),
                                      correctAnswer: fragments.join(''),
                                    }
                                  : entry,
                              ),
                            );
                          }}
                          className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                        />
                      </label>
                    )}
                    <label className="mt-2 block text-[11px] font-bold text-foreground">
                      Javob izohi
                      <textarea
                        rows={2}
                        value={exercise.explanation || ''}
                        onChange={(e) =>
                          updateExercises(
                            exercises.map((entry, i) =>
                              i === index ? { ...entry, explanation: e.target.value } : entry,
                            ),
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                      />
                    </label>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {(['multiple-choice', 'fill-in-blank', 'sentence-order'] as const).map((type) => (
                  <Button
                    key={type}
                    type="button"
                    variant="secondary"
                    className="gap-1 text-xs"
                    onClick={() => updateExercises([...exercises, makeExercise(step.id, type)])}
                  >
                    <Plus size={13} /> {type}
                  </Button>
                ))}
              </div>
            </section>
          );
        }

        return null;
      })}

      <AdminLessonQuestionBuilder steps={steps} onChange={onChange} />
    </div>
  );
};
