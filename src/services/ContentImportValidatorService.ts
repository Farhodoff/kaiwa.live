/**
 * ContentImportValidatorService.ts
 *
 * Pre-flight validation, duplicate detection, and schema verification
 * before committing imported content into the system database.
 * Supports Kanji, Grammar, Quiz Questions, Dokkai Passages, and Choukai Audio tracks.
 */

export type ContentKind = 'kanji' | 'grammar' | 'quiz' | 'dokkai' | 'choukai' | 'vocab' | 'lesson';
export type WorkflowStatus = 'draft' | 'review' | 'published';

export type ValidationReport<T = unknown> = ContentValidationReport<T>;

export interface ValidationItemResult<T> {
  item: T;
  index: number;
  status: 'valid' | 'duplicate' | 'error';
  identifier: string;
  errors: string[];
  warnings: string[];
  duplicateReason?: string;
}

export interface ContentValidationReport<T = unknown> {
  kind: ContentKind;
  totalParsed: number;
  validCount: number;
  duplicateCount: number;
  errorCount: number;
  results: ValidationItemResult<T>[];
  canProceed: boolean;
}

export class ContentImportValidatorService {
  static validateKanji = ContentImportValidatorService.validateKanjiBatch;
  static validateGrammar = ContentImportValidatorService.validateGrammarBatch;
  static validateQuizQuestions = ContentImportValidatorService.validateQuizBatch;
  static validateReadingPassages = ContentImportValidatorService.validateDokkaiBatch;
  static validateChoukaiQuestions = ContentImportValidatorService.validateChoukaiBatch;

  /**
   * Normalize strings for fuzzy collision & duplicate detection
   */
  static normalizeText(str?: string): string {
    if (!str) return '';
    return str
      .normalize('NFKC')
      .replace(/\[.*?\]/g, '') // strip Furigana
      .replace(/\s+/g, '')
      .toLowerCase();
  }

  /**
   * Validate Kanji entries prior to database commit
   */
  static validateKanjiBatch(
    newItems: Array<Record<string, unknown>>,
    existingItems: Array<{ kanji: string; id?: string }>,
  ): ContentValidationReport {
    const results: ValidationItemResult<Record<string, unknown>>[] = [];
    const seenInBatch = new Set<string>();
    const existingSet = new Set(existingItems.map((k) => k.kanji.trim()));

    for (let i = 0; i < newItems.length; i++) {
      const item = newItems[i];
      const errors: string[] = [];
      const warnings: string[] = [];
      const kanji = typeof item.kanji === 'string' ? item.kanji.trim() : '';
      const level = typeof item.level === 'string' ? item.level.toUpperCase() : '';
      const meaningUz = typeof item.meaningUz === 'string' ? item.meaningUz.trim() : '';

      if (!kanji) {
        errors.push('Kanji belgisi kiritilmagan.');
      } else if (!/^[\u4e00-\u9faf]$/.test(kanji)) {
        warnings.push(
          `"${kanji}" bitta standart kanji belgisi emas (birikma yoki noto‘g‘ri belgi bo‘lishi mumkin).`,
        );
      }

      if (!['N5', 'N4', 'N3', 'N2', 'N1'].includes(level)) {
        errors.push(
          `JLPT darajasi noto‘g‘ri (${level || "ko'rsatilmagan"}). N1-N5 bo‘lishi shart.`,
        );
      }

      if (!meaningUz) {
        errors.push("O'zbekcha ma'nosi bo'sh.");
      }

      let status: 'valid' | 'duplicate' | 'error' = errors.length > 0 ? 'error' : 'valid';
      let duplicateReason: string | undefined;

      if (kanji) {
        if (seenInBatch.has(kanji)) {
          status = 'duplicate';
          duplicateReason = 'Faylning o‘zida takroriy kiritilgan (In-file duplicate).';
        } else if (existingSet.has(kanji)) {
          status = 'duplicate';
          duplicateReason = 'Ushbu kanji bazada allaqachon mavjud.';
        }
        seenInBatch.add(kanji);
      }

      results.push({
        item: { ...item, status: (item.status as WorkflowStatus) || 'draft' },
        index: i,
        status,
        identifier: kanji || `Kanji #${i + 1}`,
        errors,
        warnings,
        duplicateReason,
      });
    }

    return this.summarize('kanji', results);
  }

  /**
   * Validate Grammar entries prior to database commit
   */
  static validateGrammarBatch(
    newItems: Array<Record<string, unknown>>,
    existingItems: Array<{ pattern?: string; id?: string }>,
  ): ContentValidationReport {
    const results: ValidationItemResult<Record<string, unknown>>[] = [];
    const seenInBatch = new Set<string>();
    const existingPatterns = new Set(existingItems.map((g) => this.normalizeText(g.pattern || '')));

    for (let i = 0; i < newItems.length; i++) {
      const item = newItems[i];
      const errors: string[] = [];
      const warnings: string[] = [];
      const pattern = typeof item.pattern === 'string' ? item.pattern.trim() : '';
      const level = typeof item.level === 'string' ? item.level.toUpperCase() : '';
      const meaningUz = typeof item.meaningUz === 'string' ? item.meaningUz.trim() : '';

      if (!pattern) {
        errors.push('Grammatik qolip (pattern) kiritilmagan.');
      }

      if (!['N5', 'N4', 'N3', 'N2', 'N1'].includes(level)) {
        errors.push(
          `JLPT darajasi noto‘g‘ri (${level || "ko'rsatilmagan"}). N1-N5 bo‘lishi shart.`,
        );
      }

      if (!meaningUz) {
        errors.push("O'zbekcha ma'nosi bo'sh.");
      }

      let status: 'valid' | 'duplicate' | 'error' = errors.length > 0 ? 'error' : 'valid';
      let duplicateReason: string | undefined;

      const normP = this.normalizeText(pattern);
      if (normP) {
        if (seenInBatch.has(normP)) {
          status = 'duplicate';
          duplicateReason = 'Faylning o‘zida ayni shu grammatik qolip takrorlangan.';
        } else if (existingPatterns.has(normP)) {
          status = 'duplicate';
          duplicateReason = 'Ushbu grammatik qolip bazada allaqachon mavjud.';
        }
        seenInBatch.add(normP);
      }

      results.push({
        item: { ...item, status: (item.status as WorkflowStatus) || 'draft' },
        index: i,
        status,
        identifier: pattern || `Grammar #${i + 1}`,
        errors,
        warnings,
        duplicateReason,
      });
    }

    return this.summarize('grammar', results);
  }

  /**
   * Validate Quiz Questions (Grammar/Vocabulary) prior to database commit
   */
  static validateQuizBatch(
    newItems: Array<Record<string, unknown>>,
    existingItems: Array<{ question?: string; id?: string | number }>,
  ): ContentValidationReport {
    const results: ValidationItemResult<Record<string, unknown>>[] = [];
    const seenInBatch = new Set<string>();
    const existingQuestions = new Set(
      existingItems.map((q) => this.normalizeText(q.question || '')),
    );

    for (let i = 0; i < newItems.length; i++) {
      const item = newItems[i];
      const errors: string[] = [];
      const warnings: string[] = [];

      const question =
        typeof item.question === 'string'
          ? item.question.trim()
          : typeof item.prompt === 'string'
            ? item.prompt.trim()
            : '';
      const level = typeof item.level === 'string' ? item.level.toUpperCase() : '';
      const options = Array.isArray(item.options) ? item.options : [];
      const correctIdx =
        typeof item.correctAnswer === 'number'
          ? item.correctAnswer
          : typeof item.correctAnswerIndex === 'number'
            ? item.correctAnswerIndex
            : -1;

      if (!question) {
        errors.push('Savol matni kiritilmagan.');
      }

      if (!['N5', 'N4', 'N3', 'N2', 'N1'].includes(level)) {
        errors.push(`JLPT darajasi noto‘g‘ri (${level || "ko'rsatilmagan"}).`);
      }

      if (options.length < 2) {
        errors.push(
          `Variantlar soni yetarli emas (${options.length} ta). Kamida 2 ta variant kerak.`,
        );
      }

      if (correctIdx < 0 || correctIdx >= options.length) {
        errors.push(
          `To‘g‘ri javob indeksi noto‘g‘ri (${correctIdx}). 0 va ${options.length - 1} oralig‘ida bo‘lishi lozim.`,
        );
      }

      const explanation = typeof item.explanation === 'string' ? item.explanation.trim() : '';
      if (!explanation) {
        warnings.push('Tushuntirish (explanation) kiritilmagan.');
      }

      let status: 'valid' | 'duplicate' | 'error' = errors.length > 0 ? 'error' : 'valid';
      let duplicateReason: string | undefined;

      const normQ = this.normalizeText(question);
      if (normQ) {
        if (seenInBatch.has(normQ)) {
          status = 'duplicate';
          duplicateReason = 'Faylning o‘zida aynan shu savol takrorlangan.';
        } else if (existingQuestions.has(normQ)) {
          status = 'duplicate';
          duplicateReason = 'Ushbu savol bazada allaqachon mavjud.';
        }
        seenInBatch.add(normQ);
      }

      results.push({
        item: { ...item, status: (item.status as WorkflowStatus) || 'draft' },
        index: i,
        status,
        identifier: question ? question.slice(0, 50) + '...' : `Savol #${i + 1}`,
        errors,
        warnings,
        duplicateReason,
      });
    }

    return this.summarize('quiz', results);
  }

  /**
   * Validate Reading Passages (Dokkai)
   */
  static validateDokkaiBatch(
    newItems: Array<Record<string, unknown>>,
    existingItems: Array<{ title?: string; id?: string }>,
  ): ContentValidationReport {
    const results: ValidationItemResult<Record<string, unknown>>[] = [];
    const seenTitles = new Set<string>();
    const existingTitles = new Set(existingItems.map((d) => this.normalizeText(d.title || '')));

    for (let i = 0; i < newItems.length; i++) {
      const item = newItems[i];
      const errors: string[] = [];
      const warnings: string[] = [];

      const title = typeof item.title === 'string' ? item.title.trim() : '';
      const level = typeof item.level === 'string' ? item.level.toUpperCase() : '';
      const content = typeof item.japaneseContent === 'string' ? item.japaneseContent.trim() : '';
      const questions = Array.isArray(item.questions) ? item.questions : [];

      if (!title) errors.push('Matn sarlavhasi yo‘q.');
      if (!content) errors.push('Yaponcha matn mazmuni (japaneseContent) bo‘sh.');
      if (!['N5', 'N4', 'N3', 'N2', 'N1'].includes(level)) {
        errors.push(`JLPT darajasi noto‘g‘ri (${level}).`);
      }
      if (questions.length === 0) {
        errors.push('Matnga oid savollar (questions) mavjud emas.');
      }

      let status: 'valid' | 'duplicate' | 'error' = errors.length > 0 ? 'error' : 'valid';
      let duplicateReason: string | undefined;

      const normTitle = this.normalizeText(title);
      if (normTitle) {
        if (seenTitles.has(normTitle)) {
          status = 'duplicate';
          duplicateReason = 'Faylda ayni sarlavhali matn bir necha bor uchradi.';
        } else if (existingTitles.has(normTitle)) {
          status = 'duplicate';
          duplicateReason = 'Bazada ayni sarlavhali o‘qish matni mavjud.';
        }
        seenTitles.add(normTitle);
      }

      results.push({
        item: { ...item, status: (item.status as WorkflowStatus) || 'draft' },
        index: i,
        status,
        identifier: title || `Dokkai #${i + 1}`,
        errors,
        warnings,
        duplicateReason,
      });
    }

    return this.summarize('dokkai', results);
  }

  /**
   * Validate Choukai (Listening) Questions
   */
  static validateChoukaiBatch(
    newItems: Array<Record<string, unknown>>,
    existingItems: Array<{ questionText?: string; titleUz?: string; id?: string | number }>,
  ): ContentValidationReport {
    const results: ValidationItemResult<Record<string, unknown>>[] = [];
    const seenPrompts = new Set<string>();
    const existingPrompts = new Set(
      existingItems.map((c) => this.normalizeText(c.questionText || c.titleUz || '')),
    );

    for (let i = 0; i < newItems.length; i++) {
      const item = newItems[i];
      const errors: string[] = [];
      const warnings: string[] = [];

      const questionText = typeof item.questionText === 'string' ? item.questionText.trim() : '';
      const script = typeof item.script === 'string' ? item.script.trim() : '';
      const level = typeof item.level === 'string' ? item.level.toUpperCase() : '';
      const options = Array.isArray(item.options) ? item.options : [];
      const correctIdx = typeof item.correctAnswer === 'number' ? item.correctAnswer : -1;

      if (!questionText) errors.push('Tinglash savoli matni (questionText) kiritilmagan.');
      if (!script) errors.push('Audio skripti (script) kiritilmagan.');
      if (!['N5', 'N4', 'N3', 'N2', 'N1'].includes(level)) {
        errors.push(`JLPT darajasi noto‘g‘ri (${level}).`);
      }
      if (options.length < 2) errors.push('Kamida 2 ta variant bo‘lishi lozim.');
      if (correctIdx < 0 || correctIdx >= options.length) {
        errors.push('To‘g‘ri javob varianti belgilanmagan.');
      }

      let status: 'valid' | 'duplicate' | 'error' = errors.length > 0 ? 'error' : 'valid';
      let duplicateReason: string | undefined;

      const normP = this.normalizeText(questionText);
      if (normP) {
        if (seenPrompts.has(normP)) {
          status = 'duplicate';
          duplicateReason = 'Faylda ayni shu tinglash savoli takrorlangan.';
        } else if (existingPrompts.has(normP)) {
          status = 'duplicate';
          duplicateReason = 'Bazada ayni shu savol allaqachon mavjud.';
        }
        seenPrompts.add(normP);
      }

      results.push({
        item: { ...item, status: (item.status as WorkflowStatus) || 'draft' },
        index: i,
        status,
        identifier: questionText || `Choukai #${i + 1}`,
        errors,
        warnings,
        duplicateReason,
      });
    }

    return this.summarize('choukai', results);
  }

  /**
   * Summarize result list into structured report
   */
  private static summarize(
    kind: ContentKind,
    results: ValidationItemResult<Record<string, unknown>>[],
  ): ContentValidationReport {
    let validCount = 0;
    let duplicateCount = 0;
    let errorCount = 0;

    for (const res of results) {
      if (res.status === 'valid') validCount++;
      else if (res.status === 'duplicate') duplicateCount++;
      else if (res.status === 'error') errorCount++;
    }

    return {
      kind,
      totalParsed: results.length,
      validCount,
      duplicateCount,
      errorCount,
      results,
      canProceed: validCount > 0,
    };
  }
}
