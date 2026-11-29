import { describe, it, expect } from 'vitest';
import { ContentImportValidatorService } from '../ContentImportValidatorService';

describe('ContentImportValidatorService - Comprehensive Import Integrity', () => {
  describe('Kanji Batch Validation', () => {
    it('detects clean valid kanji and flags duplicates or schema errors', () => {
      const existing = [{ kanji: '日', id: 'k1' }];
      const batch = [
        { kanji: '月', level: 'N5', meaningUz: 'Oy' }, // valid
        { kanji: '日', level: 'N5', meaningUz: 'Quyosh' }, // database duplicate
        { kanji: '月', level: 'N5', meaningUz: 'Oy takror' }, // in-file duplicate
        { kanji: '', level: 'N5', meaningUz: 'Bo‘sh' }, // error: empty kanji
        { kanji: '木', level: 'N99', meaningUz: 'Daraxt' }, // error: invalid level
        { kanji: '火', level: 'N5', meaningUz: '' }, // error: empty meaning
      ];

      const report = ContentImportValidatorService.validateKanjiBatch(batch, existing);

      expect(report.totalParsed).toBe(6);
      expect(report.validCount).toBe(1);
      expect(report.duplicateCount).toBe(2);
      expect(report.errorCount).toBe(3);
      expect(report.canProceed).toBe(true);

      const validItem = report.results[0];
      expect(validItem.status).toBe('valid');
      expect(validItem.identifier).toBe('月');

      const dbDup = report.results[1];
      expect(dbDup.status).toBe('duplicate');
      expect(dbDup.duplicateReason).toContain('bazada allaqachon mavjud');

      const fileDup = report.results[2];
      expect(fileDup.status).toBe('duplicate');
      expect(fileDup.duplicateReason).toContain('In-file duplicate');

      const errItem = report.results[3];
      expect(errItem.status).toBe('error');
      expect(errItem.errors).toContain('Kanji belgisi kiritilmagan.');
    });
  });

  describe('Grammar Batch Validation', () => {
    it('validates patterns and detects duplicate grammar patterns', () => {
      const existing = [{ pattern: '〜てはいけない', id: 'g1' }];
      const batch = [
        { pattern: '〜なければならない', level: 'N5', meaningUz: 'Kerak' },
        { pattern: '〜てはいけない', level: 'N5', meaningUz: 'Mumkin emas' },
        { pattern: '', level: 'N5', meaningUz: 'Bo‘sh' },
      ];

      const report = ContentImportValidatorService.validateGrammarBatch(batch, existing);

      expect(report.totalParsed).toBe(3);
      expect(report.validCount).toBe(1);
      expect(report.duplicateCount).toBe(1);
      expect(report.errorCount).toBe(1);
    });
  });

  describe('Quiz Batch Validation', () => {
    it('validates option count and correct answer index bounds', () => {
      const existing = [{ question: 'これはペンですか？', id: 1 }];
      const batch = [
        {
          question: '明日は雨が降りますか？',
          level: 'N5',
          options: ['はい', 'いいえ'],
          correctAnswer: 0,
          explanation: 'Tushuntirish',
        },
        {
          question: 'これはペンですか？',
          level: 'N5',
          options: ['はい', 'いいえ'],
          correctAnswer: 0,
        },
        {
          question: '壊れた質問',
          level: 'N5',
          options: ['Faqat bitta variant'],
          correctAnswer: 5,
        },
      ];

      const report = ContentImportValidatorService.validateQuizBatch(batch, existing);

      expect(report.totalParsed).toBe(3);
      expect(report.validCount).toBe(1);
      expect(report.duplicateCount).toBe(1);
      expect(report.errorCount).toBe(1);
      expect(report.results[2].errors.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Dokkai Batch Validation', () => {
    it('validates reading passage title, content, and question array', () => {
      const existing = [{ title: 'Kutubxona qoidalari', id: 'd1' }];
      const batch = [
        {
          title: 'Yangi maqola',
          level: 'N3',
          japaneseContent: '日本での生活について...',
          questions: [{ id: 'q1', questionText: 'Savol?', options: ['A', 'B'], correctIndex: 0 }],
        },
        {
          title: 'Kutubxona qoidalari',
          level: 'N3',
          japaneseContent: 'Matn',
          questions: [{ id: 'q2', questionText: 'Savol?', options: ['A', 'B'], correctIndex: 0 }],
        },
        {
          title: 'Savolsiz matn',
          level: 'N3',
          japaneseContent: 'Matn',
          questions: [],
        },
      ];

      const report = ContentImportValidatorService.validateDokkaiBatch(batch, existing);

      expect(report.validCount).toBe(1);
      expect(report.duplicateCount).toBe(1);
      expect(report.errorCount).toBe(1);
      expect(report.results[2].errors).toContain('Matnga oid savollar (questions) mavjud emas.');
    });
  });

  describe('Choukai Batch Validation', () => {
    it('validates script, audio prompt, and options', () => {
      const existing = [{ questionText: 'Qayerga boradi?', id: 10 }];
      const batch = [
        {
          questionText: 'Nima sotib oladi?',
          script: 'A: B: suhbat',
          level: 'N4',
          options: ['Non', 'Choy'],
          correctAnswer: 0,
        },
        {
          questionText: 'Qayerga boradi?',
          script: 'A: B:',
          level: 'N4',
          options: ['Maktab', 'Uy'],
          correctAnswer: 1,
        },
        {
          questionText: '',
          script: '',
          level: 'N4',
          options: [],
          correctAnswer: -1,
        },
      ];

      const report = ContentImportValidatorService.validateChoukaiBatch(batch, existing);

      expect(report.validCount).toBe(1);
      expect(report.duplicateCount).toBe(1);
      expect(report.errorCount).toBe(1);
      expect(report.results[2].errors).toContain(
        'Tinglash savoli matni (questionText) kiritilmagan.',
      );
      expect(report.results[2].errors).toContain('Audio skripti (script) kiritilmagan.');
    });
  });
});
