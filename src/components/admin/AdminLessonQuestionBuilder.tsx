import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2, Upload } from 'lucide-react';
import type { LessonStep, TestQuestion } from '../../types/lesson';
import { CustomContentService } from '../../services/CustomContentService';
import { toast } from '../../hooks/use-toast';
import { Button } from '../ui/Button';

interface AdminLessonQuestionBuilderProps {
  steps: LessonStep[];
  onChange: (steps: LessonStep[]) => void;
}

const makeQuestion = (step: LessonStep, questionNumber: number): TestQuestion => ({
  id: `${step.id}-question-${Date.now()}-${questionNumber}`,
  question: 'Yangi savol',
  options: ['A', 'B', 'C', 'D'],
  correctAnswerIndex: 0,
  explanation: 'To‘g‘ri javob izohi',
  category: step.title.toLowerCase().includes('ting') ? 'listening' : 'grammar',
  ...(step.title.toLowerCase().includes('ting')
    ? { audioScript: 'ここに日本語の音声スクリプトを書いてください。' }
    : {}),
});

export const AdminLessonQuestionBuilder: React.FC<AdminLessonQuestionBuilderProps> = ({
  steps,
  onChange,
}) => {
  const [uploadingQuestionId, setUploadingQuestionId] = useState('');
  const moveQuestion = (stepIndex: number, questionIndex: number, direction: -1 | 1) => {
    const step = steps[stepIndex];
    if (!step.testData) return;
    const destination = questionIndex + direction;
    if (destination < 0 || destination >= step.testData.questions.length) return;
    const questions = [...step.testData.questions];
    [questions[questionIndex], questions[destination]] = [
      questions[destination],
      questions[questionIndex],
    ];
    updateStep(stepIndex, { ...step, testData: { ...step.testData, questions } });
  };
  const updateStep = (stepIndex: number, nextStep: LessonStep) => {
    onChange(steps.map((step, index) => (index === stepIndex ? nextStep : step)));
  };

  const updateQuestion = (
    stepIndex: number,
    questionIndex: number,
    patch: Partial<TestQuestion>,
  ) => {
    const step = steps[stepIndex];
    if (!step.testData) return;
    const questions = step.testData.questions.map((question, index) =>
      index === questionIndex ? { ...question, ...patch } : question,
    );
    updateStep(stepIndex, { ...step, testData: { ...step.testData, questions } });
  };

  const testSteps = steps
    .map((step, index) => ({ step, index }))
    .filter(({ step }) => step.type === 'test' && step.testData);

  const uploadAudio = async (
    event: React.ChangeEvent<HTMLInputElement>,
    stepIndex: number,
    questionIndex: number,
    questionId: string,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      toast({ variant: 'destructive', title: 'Faqat audio fayl yuklash mumkin' });
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      toast({ variant: 'destructive', title: 'Audio fayl 25 MB dan katta bo‘lmasin' });
      return;
    }

    setUploadingQuestionId(questionId);
    const result = await CustomContentService.uploadChoukaiAudioFile(file);
    setUploadingQuestionId('');
    if (!result.success || !result.url) {
      toast({
        variant: 'destructive',
        title: 'Audio yuklanmadi',
        description: result.error || 'Storage xatosi.',
      });
      return;
    }
    updateQuestion(stepIndex, questionIndex, { audioUrl: result.url });
    toast({ title: 'Audio yuklandi', description: file.name });
  };

  if (testSteps.length === 0) {
    return (
      <div className="flex min-h-[440px] items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center text-sm text-muted-foreground">
        Test bosqichi topilmadi. Avval “Namuna yaratish” tugmasini bosing yoki JSON orqali test
        bosqichini qo‘shing.
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
      {testSteps.map(({ step, index: stepIndex }) => {
        const data = step.testData!;
        const isListening = step.title.toLowerCase().includes('ting');
        return (
          <section key={step.id} className="rounded-xl border border-border bg-background p-3">
            <div className="grid gap-2 sm:grid-cols-[1fr_120px]">
              <label className="text-xs font-bold text-foreground">
                Test bosqichi
                <input
                  value={step.title}
                  onChange={(event) =>
                    updateStep(stepIndex, { ...step, title: event.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-card p-2"
                />
              </label>
              <label className="text-xs font-bold text-foreground">
                O‘tish bali (%)
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={data.passingScorePercentage}
                  onChange={(event) =>
                    updateStep(stepIndex, {
                      ...step,
                      testData: {
                        ...data,
                        passingScorePercentage: Number(event.target.value),
                      },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-card p-2"
                />
              </label>
            </div>

            <label className="mt-2 block text-xs font-bold text-foreground">
              Ko‘rsatma
              <input
                value={data.instructions}
                onChange={(event) =>
                  updateStep(stepIndex, {
                    ...step,
                    testData: { ...data, instructions: event.target.value },
                  })
                }
                className="mt-1 w-full rounded-lg border border-border bg-card p-2"
              />
            </label>

            <div className="mt-3 space-y-3">
              {data.questions.map((question, questionIndex) => (
                <div key={question.id} className="rounded-lg border border-border bg-card p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-foreground">
                      Savol {questionIndex + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="secondary"
                        aria-label={`${questionIndex + 1}-savolni yuqoriga ko‘chirish`}
                        disabled={questionIndex === 0}
                        className="h-8 px-2"
                        onClick={() => moveQuestion(stepIndex, questionIndex, -1)}
                      >
                        <ChevronUp size={13} />
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        aria-label={`${questionIndex + 1}-savolni pastga ko‘chirish`}
                        disabled={questionIndex === data.questions.length - 1}
                        className="h-8 px-2"
                        onClick={() => moveQuestion(stepIndex, questionIndex, 1)}
                      >
                        <ChevronDown size={13} />
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        aria-label={`${questionIndex + 1}-savolni o‘chirish`}
                        className="h-8 px-2 text-destructive"
                        onClick={() => {
                          const questions = data.questions.filter((_, i) => i !== questionIndex);
                          updateStep(stepIndex, { ...step, testData: { ...data, questions } });
                        }}
                      >
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  </div>

                  <label className="mt-2 block text-xs font-bold text-foreground">
                    Savol matni
                    <textarea
                      rows={2}
                      value={question.question}
                      onChange={(event) =>
                        updateQuestion(stepIndex, questionIndex, { question: event.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                    />
                  </label>

                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {question.options.map((option, optionIndex) => (
                      <label
                        key={`${question.id}-option-${optionIndex}`}
                        className="text-[11px] font-bold text-foreground"
                      >
                        {String.fromCharCode(65 + optionIndex)} variant
                        <input
                          value={option}
                          onChange={(event) => {
                            const options = [...question.options];
                            options[optionIndex] = event.target.value;
                            updateQuestion(stepIndex, questionIndex, { options });
                          }}
                          className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <label className="text-xs font-bold text-foreground">
                      To‘g‘ri javob
                      <select
                        value={question.correctAnswerIndex}
                        onChange={(event) =>
                          updateQuestion(stepIndex, questionIndex, {
                            correctAnswerIndex: Number(event.target.value),
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                      >
                        {question.options.map((_, optionIndex) => (
                          <option key={optionIndex} value={optionIndex}>
                            {String.fromCharCode(65 + optionIndex)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs font-bold text-foreground">
                      Kategoriya
                      <select
                        value={question.category || 'grammar'}
                        onChange={(event) =>
                          updateQuestion(stepIndex, questionIndex, {
                            category: event.target.value as TestQuestion['category'],
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                      >
                        <option value="kanji">Kanji</option>
                        <option value="vocabulary">Lug‘at</option>
                        <option value="grammar">Grammatika</option>
                        <option value="reading">O‘qish</option>
                        <option value="listening">Tinglash</option>
                      </select>
                    </label>
                  </div>

                  <label className="mt-2 block text-xs font-bold text-foreground">
                    Javob izohi
                    <textarea
                      rows={2}
                      value={question.explanation}
                      onChange={(event) =>
                        updateQuestion(stepIndex, questionIndex, {
                          explanation: event.target.value,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                    />
                  </label>

                  {(isListening || question.category === 'listening') && (
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <label className="text-xs font-bold text-foreground">
                        Audio URL
                        <input
                          value={question.audioUrl || ''}
                          onChange={(event) =>
                            updateQuestion(stepIndex, questionIndex, {
                              audioUrl: event.target.value,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                        />
                        <span className="mt-1.5 flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-muted px-2 py-2 text-[11px] font-bold text-foreground hover:bg-muted/70">
                          <Upload size={13} />
                          {uploadingQuestionId === question.id
                            ? 'Audio yuklanmoqda…'
                            : 'MP3/WAV yuklash'}
                          <input
                            type="file"
                            accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4,.mp3,.wav,.ogg,.m4a"
                            disabled={uploadingQuestionId === question.id}
                            onChange={(event) =>
                              void uploadAudio(event, stepIndex, questionIndex, question.id)
                            }
                            className="hidden"
                          />
                        </span>
                      </label>
                      <label className="text-xs font-bold text-foreground">
                        Audio skript
                        <textarea
                          rows={2}
                          value={question.audioScript || ''}
                          onChange={(event) =>
                            updateQuestion(stepIndex, questionIndex, {
                              audioScript: event.target.value,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-border bg-background p-2"
                        />
                      </label>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <Button
              type="button"
              variant="secondary"
              className="mt-3 w-full gap-1.5 text-xs"
              onClick={() =>
                updateStep(stepIndex, {
                  ...step,
                  testData: {
                    ...data,
                    questions: [...data.questions, makeQuestion(step, data.questions.length + 1)],
                  },
                })
              }
            >
              <Plus size={14} /> Yangi test savoli
            </Button>
          </section>
        );
      })}
    </div>
  );
};
