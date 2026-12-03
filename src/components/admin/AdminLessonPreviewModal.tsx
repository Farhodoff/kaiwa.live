import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Monitor, Smartphone, X } from 'lucide-react';
import type { Lesson } from '../../types/lesson';
import { Button } from '../ui/Button';
import { LearnStepView } from '../lesson/LearnStepView';
import { PracticeStepView } from '../lesson/PracticeStepView';
import { TestStepView } from '../lesson/TestStepView';

interface AdminLessonPreviewModalProps {
  lesson: Lesson;
  onClose: () => void;
}

export const AdminLessonPreviewModal: React.FC<AdminLessonPreviewModalProps> = ({
  lesson,
  onClose,
}) => {
  const [device, setDevice] = useState<'mobile' | 'desktop'>('desktop');
  const [stepIndex, setStepIndex] = useState(0);
  const step = lesson.steps[stepIndex];

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-black/80 p-3 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 rounded-t-2xl border border-b-0 border-border bg-card px-4 py-3">
        <div>
          <h2 className="text-sm font-black text-foreground">Qoralama dars preview</h2>
          <p className="text-xs text-muted-foreground">
            Publish qilinmaydi • foydalanuvchi ko‘rinishi
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant={device === 'mobile' ? 'default' : 'secondary'}
            className="gap-1 text-xs"
            onClick={() => setDevice('mobile')}
          >
            <Smartphone size={14} /> Mobil
          </Button>
          <Button
            type="button"
            variant={device === 'desktop' ? 'default' : 'secondary'}
            className="gap-1 text-xs"
            onClick={() => setDevice('desktop')}
          >
            <Monitor size={14} /> Desktop
          </Button>
          <button
            type="button"
            aria-label="Previewni yopish"
            onClick={onClose}
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="mx-auto min-h-0 w-full max-w-7xl flex-1 overflow-auto rounded-b-2xl border border-border bg-muted/40 p-3 sm:p-5">
        <div
          className={`mx-auto min-h-full rounded-2xl border border-border bg-background shadow-xl transition-[max-width] ${device === 'mobile' ? 'max-w-[390px]' : 'max-w-5xl'}`}
        >
          <div className="border-b border-border p-4 sm:p-6">
            <span className="text-xs font-black text-primary">
              {lesson.level} • {lesson.unitTitle}
            </span>
            <h1 className="mt-1 text-xl font-black text-foreground">{lesson.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{lesson.description}</p>
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
              {lesson.steps.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStepIndex(index)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${index === stepIndex ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
                >
                  {index + 1}. {item.title}
                </button>
              ))}
            </div>
          </div>

          <main key={`${device}-${step?.id}-${stepIndex}`} className="p-3 sm:p-6">
            {!step && (
              <p className="py-12 text-center text-sm text-muted-foreground">
                Darsda bosqich topilmadi.
              </p>
            )}
            {step?.type === 'learn' && step.learnData && (
              <LearnStepView
                content={step.learnData}
                language="ja"
                lesson={lesson}
                userId="admin-preview"
              />
            )}
            {step?.type === 'practice' && step.practiceData && (
              <PracticeStepView
                instructions={step.practiceData.instructions}
                exercises={step.practiceData.exercises}
              />
            )}
            {step?.type === 'test' && step.testData && (
              <TestStepView
                instructions={step.testData.instructions}
                questions={step.testData.questions}
                passingScorePercentage={step.testData.passingScorePercentage}
              />
            )}
          </main>

          <div className="flex items-center justify-between border-t border-border p-4">
            <Button
              type="button"
              variant="secondary"
              disabled={stepIndex === 0}
              onClick={() => setStepIndex((value) => Math.max(0, value - 1))}
              className="gap-1"
            >
              <ChevronLeft size={14} /> Oldingi
            </Button>
            <span className="text-xs font-bold text-muted-foreground">
              {Math.min(stepIndex + 1, lesson.steps.length)} / {lesson.steps.length}
            </span>
            <Button
              type="button"
              disabled={stepIndex >= lesson.steps.length - 1}
              onClick={() => setStepIndex((value) => Math.min(lesson.steps.length - 1, value + 1))}
              className="gap-1"
            >
              Keyingi <ChevronRight size={14} />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
