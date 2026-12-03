import { JlptMockExamPage } from './JlptMockExamPage';
import { PageHeader } from '../components/ui/PageHeader';
import { useSafeT } from '../hooks/useSafeT';

export default function ExamsPage() {
  const t = useSafeT();

  return (
    <div className="study-page space-y-ds-section">
      <PageHeader
        eyebrow={t('exams.eyebrow')}
        title={t('exams.title')}
        subtitle={t('exams.subtitle')}
      />
      <JlptMockExamPage embedded />
    </div>
  );
}
