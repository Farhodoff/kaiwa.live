import { DK_INTERVIEW_SCENARIO } from '../../data/dkInterviewScenario';
import { parseAIError } from './aiConfig';
import { callCoachAI } from '../coachAI';
import { callDeepSeek } from '../deepseek';
import { ErrorVaultService } from '../../services/ErrorVaultService';
import { ConversationScenario } from '../../components/speaking/scenarioTypes';

export interface SpeechAnalysisResult {
  grammar_corrections: string[];
  better_vocabulary: { original: string; suggested: string }[];
  fluency_score: number;
  overall_feedback: string;
}

export const analyzeSpeech = async (
  transcript: string,
  topic: string = 'General Conversation',
  _userKey?: string,
): Promise<SpeechAnalysisResult> => {
  const prompt = `
      Act as an expert English language Speaking Coach (like an IELTS examiner).
      The user was asked to talk about: "${topic}".
      Here is the exact transcript of what they said:
      "${transcript}"
      
      Task: Analyze the transcript and provide feedback.
      Output Format: A VALID JSON object with the following keys exactly:
      - "grammar_corrections": An array of strings, pointing out grammar mistakes and how to fix them.
      - "better_vocabulary": An array of objects with "original" and "suggested" keys to improve their word choice.
      - "fluency_score": A number out of 9.0 (IELTS band scale) estimating their fluency based on the text coherence.
      - "overall_feedback": A short, encouraging paragraph summarizing their performance and areas to improve.

      Constraint: ONLY return the JSON object. Do not include any markdown formatting, preamble, or explanation.
    `;

  try {
    const text = await callCoachAI(prompt, undefined, true);
    const cleanedText = text
      .replace(/```json/g, '')
      .replace(/```/g, '')
      .trim();
    return JSON.parse(cleanedText);
  } catch (error: any) {
    throw new Error(parseAIError(error));
  }
};

export interface CoachCorrection {
  hasError: boolean;
  original?: string;
  corrected?: string;
  explanation?: string;
}

export interface CoachVocabularyItem {
  word: string;
  reading?: string;
  meaning: string;
  example?: string;
}

export interface CoachNewWord {
  word: string;
  reading?: string;
  translation_uz: string;
}

export interface CoachStructuredResponse {
  language: 'ja' | 'en';
  reply: string;
  ttsText: string;
  romaji?: string;
  correction?: CoachCorrection | null;
  corrected?: string;
  explanation_uz?: string;
  new_words?: CoachNewWord[];
  vocabulary?: CoachVocabularyItem[];
  rawText?: string;
}

export const cleanJapaneseTTS = (text: string): string => {
  if (!text) return '';

  // 1. Remove micro-error tags [GRAMMAR_ERR: ...]
  let clean = text.replace(/\[(GRAMMAR_ERR|VOCAB_ERR|PRON_ERR):[^\]]+\]/gi, '');

  // 2. Remove markdown formatting (*, _, `, ~, #)
  clean = clean.replace(/[*_#`~]/g, '');

  // 3. Remove bracketed & parenthesized text e.g. (Konnichiwa), （Konnichiwa）, [Hello], [xush kelibsiz]
  clean = clean.replace(/\[[^\]]*\]/g, '');
  clean = clean.replace(/\([^)]*\)/g, '');
  clean = clean.replace(/（[^）]*）/g, '');
  clean = clean.replace(/[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu, '');

  // 4. If text contains Japanese characters (Hiragana, Katakana, Kanji):
  const hasJapanese = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(clean);
  if (hasJapanese) {
    // Split by lines. If a line does NOT contain Japanese (e.g. Romaji "Hai, konnichiwa" or English "Hello"), filter it out
    const lines = clean.split('\n');
    const japaneseLines = lines.filter((l) =>
      /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(l.trim()),
    );
    if (japaneseLines.length > 0) {
      clean = japaneseLines.join(' ');
    }
    // Strip any remaining Latin letters (a-z, A-Z) so Romaji words are never spoken by TTS
    clean = clean.replace(/[a-zA-Z]/g, '');
  }

  return clean.replace(/\s+/g, ' ').trim();
};

export const parseCoachResponse = (
  raw: string,
  fallbackLang: 'en' | 'ja' = 'ja',
): CoachStructuredResponse => {
  if (!raw || typeof raw !== 'string') {
    const jaFallbacks = [
      'はい、よく分かりました！続けてお話ししましょう。',
      'なるほど、いいですね！もっと詳しく日本語で教えてください。',
      '面白いですね！では、次の質問をどうぞ。',
    ];
    const defaultReply =
      fallbackLang === 'ja'
        ? jaFallbacks[Math.floor(Math.random() * jaFallbacks.length)]
        : "Understood, let's keep going!";
    return {
      language: fallbackLang,
      reply: defaultReply,
      ttsText: defaultReply,
      romaji: fallbackLang === 'ja' ? 'Hai, yoku wakarimashita! Tsudukete ohanashi shimashou.' : '',
      correction: { hasError: false },
      vocabulary: [],
      rawText: raw || '',
    };
  }

  try {
    // 1. Strip DeepSeek Reasoner <think>...</think> blocks
    let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

    // 2. Strip markdown code fences anywhere in the string
    cleaned = cleaned
      .replace(/```(?:json)?/gi, '')
      .replace(/```/g, '')
      .trim();

    // 3. Isolate outer JSON block
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.substring(firstBrace, lastBrace + 1);
    }

    let parsed: any = null;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      // Try fixing common LLM JSON syntax issues: trailing commas and raw control characters
      try {
        const sanitized = cleaned
          .replace(/,\s*([}\]])/g, '$1')
          .split('')
          .filter((ch) => {
            const code = ch.charCodeAt(0);
            return code >= 32 || code === 10 || code === 13 || code === 9;
          })
          .join('');
        parsed = JSON.parse(sanitized);
      } catch {}
    }

    if (parsed && typeof parsed === 'object') {
      let lang: 'en' | 'ja' =
        parsed.language === 'en' || parsed.language === 'ja' ? parsed.language : fallbackLang;
      let reply = typeof parsed.reply === 'string' ? parsed.reply.trim() : '';

      // Search other possible keys if reply was not present
      if (!reply) {
        const candidates = [
          parsed.response,
          parsed.message,
          parsed.content,
          parsed.text,
          parsed.japanese,
          parsed.conversation,
          parsed.dialogue,
          parsed.answer,
        ];
        for (const cand of candidates) {
          if (typeof cand === 'string' && cand.trim().length > 0) {
            reply = cand.trim();
            break;
          }
        }
      }

      // If reply is accidentally a stringified JSON, unwrap it
      if (reply.startsWith('{') && (reply.includes('"reply"') || reply.includes('"language"'))) {
        try {
          const inner = JSON.parse(reply);
          if (inner && inner.reply && typeof inner.reply === 'string') {
            reply = inner.reply.trim();
          }
        } catch {
          const m = reply.match(/"(?:reply|message|content|text)"\s*:\s*"((?:[^"\\]|\\.)*)"/i);
          if (m) {
            reply = m[1].replace(/\\"/g, '"').replace(/\\n/g, '\n').trim();
          }
        }
      }

      // If still empty, look for ANY string in the object values
      if (!reply && fallbackLang === 'ja') {
        for (const val of Object.values(parsed)) {
          if (typeof val === 'string' && /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(val)) {
            reply = val.trim();
            break;
          }
        }
      }

      let correction: CoachCorrection = { hasError: false };
      const topCorrected = typeof parsed.corrected === 'string' ? parsed.corrected.trim() : '';
      const topExplanationUz =
        typeof parsed.explanation_uz === 'string' ? parsed.explanation_uz.trim() : '';

      if (parsed.correction && typeof parsed.correction === 'object') {
        if (Array.isArray(parsed.correction.errors) && parsed.correction.errors.length > 0) {
          const firstErr = parsed.correction.errors[0];
          correction = {
            hasError: true,
            original: firstErr.original || '',
            corrected: firstErr.corrected || '',
            explanation: firstErr.explanation || '',
          };
        } else {
          const corrected =
            typeof parsed.correction.corrected === 'string'
              ? parsed.correction.corrected.trim()
              : topCorrected;
          const original =
            typeof parsed.correction.original === 'string' ? parsed.correction.original.trim() : '';
          const explanation =
            typeof parsed.correction.explanation === 'string'
              ? parsed.correction.explanation.trim()
              : topExplanationUz;
          const hasErr =
            parsed.correction.hasError === true ||
            parsed.correction.hasError === 'true' ||
            Boolean(corrected && corrected.length > 0 && corrected !== original);

          correction = {
            hasError: hasErr,
            original,
            corrected,
            explanation,
          };
        }
      } else if (topCorrected) {
        correction = {
          hasError: true,
          original: '',
          corrected: topCorrected,
          explanation: topExplanationUz,
        };
      }

      // If reply is empty or raw JSON, fallback to correction advice or clean greeting
      if (!reply || reply.startsWith('{')) {
        if (correction.hasError) {
          reply = correction.explanation || correction.corrected || '';
        }
      }

      if (!reply || reply.startsWith('{')) {
        reply =
          lang === 'ja'
            ? 'はい、よく分かりました！続けて日本語でお話ししましょう。'
            : "Understood! Let's continue speaking practice.";
      }

      let ttsText = typeof parsed.ttsText === 'string' ? parsed.ttsText.trim() : '';
      if (!ttsText || ttsText.startsWith('{')) {
        if (reply && !reply.startsWith('{')) {
          ttsText = extractSpeechAudioText(reply);
        } else if (correction.hasError) {
          ttsText = correction.explanation
            ? `${correction.explanation} ${correction.corrected || ''}`
            : correction.corrected || '';
        }
      }

      let romaji = typeof parsed.romaji === 'string' ? parsed.romaji.trim() : '';
      if (
        !romaji &&
        parsed.reading &&
        typeof parsed.reading === 'string' &&
        /[a-zA-Z]/.test(parsed.reading)
      ) {
        romaji = parsed.reading.trim();
      }

      if (lang === 'ja') {
        ttsText = cleanJapaneseTTS(ttsText);
      }

      const rawNewWords = Array.isArray(parsed.new_words)
        ? parsed.new_words
        : Array.isArray(parsed.vocabulary)
          ? parsed.vocabulary
          : [];

      const new_words: CoachNewWord[] = rawNewWords
        .map((v: any) => ({
          word: String(v.word || '').trim(),
          reading: String(v.reading || v.romaji || '').trim(),
          translation_uz: String(v.translation_uz || v.meaning || v.meaningUz || '').trim(),
        }))
        .filter((w: CoachNewWord) => w.word.length > 0);

      const vocabulary: CoachVocabularyItem[] = Array.isArray(parsed.vocabulary)
        ? parsed.vocabulary
            .map((v: any) => ({
              word: String(v.word || ''),
              reading: String(v.reading || v.romaji || ''),
              meaning: String(v.meaning || ''),
              example: String(v.example || ''),
            }))
            .filter((v: CoachVocabularyItem) => v.word.trim().length > 0)
        : new_words.map((nw) => ({
            word: nw.word,
            reading: nw.reading,
            meaning: nw.translation_uz,
          }));

      const effectiveCorrected = topCorrected || correction.corrected || undefined;
      const effectiveExplanationUz = topExplanationUz || correction.explanation || undefined;

      return {
        language: lang,
        reply,
        ttsText,
        romaji,
        correction,
        corrected: effectiveCorrected,
        explanation_uz: effectiveExplanationUz,
        new_words,
        vocabulary,
        rawText: raw,
      };
    }
  } catch {
    // Fallback for non-JSON or malformed strings
  }

  // --- RESILIENT REGEX EXTRACTION FALLBACK ---
  // When JSON.parse fails completely, extract human-readable text rather than raw JSON!
  const replyMatch = raw.match(
    /"(?:reply|message|content|text|japanese|dialogue)"\s*:\s*"((?:[^"\\]|\\.)*)"/i,
  );
  let extractedReply = replyMatch
    ? replyMatch[1].replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\t/g, '\t').trim()
    : '';

  if (!extractedReply) {
    const multiMatch = raw.match(
      /"(?:reply|message|content|text|japanese|dialogue)"\s*:\s*"([\s\S]*?)"\s*,\s*"/i,
    );
    if (multiMatch) {
      extractedReply = multiMatch[1].replace(/\\"/g, '"').replace(/\\n/g, '\n').trim();
    }
  }

  const isJapanese =
    fallbackLang === 'ja' ||
    /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(extractedReply || raw);
  const lang: 'en' | 'ja' = isJapanese ? 'ja' : 'en';

  // NEVER allow raw JSON to be the reply shown to the user
  let finalReply = extractedReply || raw.trim();
  if (
    finalReply.startsWith('{') &&
    (finalReply.includes('"reply"') ||
      finalReply.includes('"language"') ||
      finalReply.includes('"vocabulary"'))
  ) {
    finalReply =
      lang === 'ja'
        ? 'はい、よく分かりました！続けて日本語でお話ししましょう。'
        : "Understood! Let's continue speaking practice.";
  } else if (finalReply.startsWith('{') && finalReply.endsWith('}')) {
    finalReply =
      lang === 'ja'
        ? 'はい、よく分かりました！続けて日本語でお話ししましょう。'
        : "Understood! Let's continue speaking practice.";
  }

  let extractedRomaji = '';
  const romajiMatch = raw.match(/"romaji"\s*:\s*"((?:[^"\\]|\\.)*)"/i);
  if (romajiMatch) {
    extractedRomaji = romajiMatch[1].replace(/\\"/g, '"').trim();
  } else {
    const parenRomaji = raw.match(/\(([^)]*[a-zA-Z]{3,}[^)]*)\)/);
    if (parenRomaji && isJapanese) {
      extractedRomaji = parenRomaji[1].replace(/romaji/gi, '').trim();
    }
  }

  const ttsText = extractSpeechAudioText(finalReply);

  // Extract correction block from raw JSON string via regex
  let fallbackCorrection: CoachCorrection = { hasError: false };
  const corrBlockMatch = raw.match(/"correction"\s*:\s*\{([^}]+)\}/);
  if (corrBlockMatch) {
    const block = corrBlockMatch[1];
    const origM = block.match(/"original"\s*:\s*"((?:[^"\\]|\\.)*)"/i);
    const corrM = block.match(/"corrected"\s*:\s*"((?:[^"\\]|\\.)*)"/i);
    const expM = block.match(/"explanation"\s*:\s*"((?:[^"\\]|\\.)*)"/i);
    const hasErrM = block.match(/"hasError"\s*:\s*(true|false)/i);

    const corrected = corrM ? corrM[1].replace(/\\"/g, '"').replace(/\\n/g, '\n').trim() : '';
    const original = origM ? origM[1].replace(/\\"/g, '"').replace(/\\n/g, '\n').trim() : '';
    const explanation = expM ? expM[1].replace(/\\"/g, '"').replace(/\\n/g, '\n').trim() : '';
    const hasError = hasErrM ? hasErrM[1].toLowerCase() === 'true' : Boolean(corrected);

    if (corrected || hasError) {
      fallbackCorrection = {
        hasError: hasError || Boolean(corrected),
        original,
        corrected,
        explanation,
      };
    }
  } else {
    const extractedErrors = parseMicroErrors(raw);
    if (extractedErrors.length > 0) {
      fallbackCorrection = {
        hasError: true,
        original: extractedErrors[0].originalText,
        corrected: extractedErrors[0].correction,
        explanation: extractedErrors[0].explanation,
      };
    }
  }

  // Extract vocabulary from raw JSON string via regex
  const fallbackVocab: CoachVocabularyItem[] = [];
  const vocabBlockMatch = raw.match(/"vocabulary"\s*:\s*\[([\s\S]*?)\]/);
  if (vocabBlockMatch) {
    const itemRegex =
      /\{\s*"word"\s*:\s*"((?:[^"\\]|\\.)*)"(?:[\s\S]*?"reading"\s*:\s*"((?:[^"\\]|\\.)*)")?(?:[\s\S]*?"meaning"\s*:\s*"((?:[^"\\]|\\.)*)")?(?:[\s\S]*?"example"\s*:\s*"((?:[^"\\]|\\.)*)")?[\s\S]*?\}/gi;
    let vMatch: RegExpExecArray | null;
    while ((vMatch = itemRegex.exec(vocabBlockMatch[1])) !== null) {
      const word = vMatch[1].replace(/\\"/g, '"').trim();
      if (word) {
        fallbackVocab.push({
          word,
          reading: (vMatch[2] || '').replace(/\\"/g, '"').trim(),
          meaning: (vMatch[3] || '').replace(/\\"/g, '"').trim(),
          example: (vMatch[4] || '').replace(/\\"/g, '"').trim(),
        });
      }
    }
  }

  const corrRegex = raw.match(/"corrected"\s*:\s*"((?:[^"\\]|\\.)*)"/i);
  const expUzRegex = raw.match(/"explanation_uz"\s*:\s*"((?:[^"\\]|\\.)*)"/i);
  const regexCorrected = corrRegex
    ? corrRegex[1].replace(/\\"/g, '"').trim()
    : fallbackCorrection.corrected || '';
  const regexExpUz = expUzRegex
    ? expUzRegex[1].replace(/\\"/g, '"').trim()
    : fallbackCorrection.explanation || '';

  const regexNewWords: CoachNewWord[] = fallbackVocab.map((v) => ({
    word: v.word,
    reading: v.reading,
    translation_uz: v.meaning,
  }));

  return {
    language: lang,
    reply: finalReply,
    ttsText,
    romaji: extractedRomaji,
    correction: fallbackCorrection,
    corrected: regexCorrected || undefined,
    explanation_uz: regexExpUz || undefined,
    new_words: regexNewWords,
    vocabulary: fallbackVocab,
    rawText: raw,
  };
};

export function getJlptLevelPromptBoundary(
  level: string = 'N3',
  language: 'en' | 'ja' = 'ja',
  persona: string = 'roast',
): string {
  if (language === 'en') {
    const norm = (level || 'B1').toUpperCase();
    if (norm === 'A1' || norm === 'A2' || norm === 'N5') {
      return `
      CRITICAL CEFR A1/A2 (BEGINNER) BOUNDARY:
      - Vocabulary: Ultra-simple basic English only (everyday routines, family, hobbies, food).
      - Grammar: Present simple, past simple, "can", "want to". NO complex idioms, passive voice, or conditionals.
      - Sentences: 1-2 short sentences (max 10-12 words per sentence). Exactly ONE simple, clear question at the end.
      ${
        persona === 'roast'
          ? '- Roast style: Sarcastic but gently tease basic beginner mistakes (missing third-person "s", confusing do/does, single-word answers). Do NOT demand Band 8 idioms!'
          : ''
      }
      `;
    }
    return `
      CEFR LEVEL BOUNDARY (${norm}):
      - Calibrate vocabulary and grammar naturally to ${norm} CEFR level.
      - Keep responses conversational, concise (1-2 sentences), with exactly one engaging follow-up question.
    `;
  }

  // Japanese JLPT calibration
  const normLevel = (level || 'N3').toUpperCase();
  if (normLevel === 'FREE' || normLevel === 'NATURAL') {
    return `
    ✨ NATURAL FREE CONVERSATION (フリートーク・自由会話):
    - Speak natural, authentic, and fluent conversational Japanese without artificial JLPT level boundaries or word limits.
    - Respond naturally in polite Japanese (です・ます) or friendly conversational Japanese matching the student's tone.
    - Feel free to discuss everyday life, thoughts, culture, work, hobbies, or questions with rich, natural Japanese vocabulary.
    - Keep responses conversational (1-3 natural sentences) with warm empathy (相槌: そうですね、なるほど、確かに、いいですね、わかります) and engaging follow-up questions to keep the conversation flowing.
    `;
  }

  if (normLevel === 'N5') {
    return `
    🚨 CRITICAL PEDAGOGICAL LAW — JLPT N5 (BEGINNER / 初級1) STRICT BOUNDARY:
    The student is an absolute beginner (JLPT N5 level, Minna no Nihongo Lessons 1-25).
    You MUST STRICTLY ADHERE TO THESE LINGUISTIC CONSTRAINTS:
    1. GRAMMAR WHITELIST (YOU MUST ONLY USE THESE BASIC FORMS):
       - Polite present & past: 〜です, 〜じゃありません, 〜でした, 〜じゃありませんでした.
       - Polite verbs: 〜ます, 〜ません, 〜ました, 〜ませんでした.
       - Requests: 〜てください (simple requests only, e.g. 食べてください, 来てください).
       - Desires: 〜たいです, 〜たくないです.
       - Invitations: 〜ましょう, 〜ましょうか.
       - Permission: 〜てもいいですか.
       - Existence: 〜があります, 〜がいます.
       - Basic question: 〜か.
    2. STRICTLY FORBIDDEN IN YOUR RESPONSE:
       - NO Keigo / Sonkeigo / Kenjougo (FORBIDDEN: いらっしゃる, おっしゃる, なさる, 申す, 参る, いただく, ご利用になります, お決まりでしょうか, 〜ていただけますか). ONLY simple です/ます.
       - NO complex grammatical patterns (FORBIDDEN: 〜わけにはいかない, 〜にあたって, 〜ざるを得ない, 〜ことになっている, 〜べき, 〜ほど, 〜おかげで, 〜せいで, 〜とおりに, 〜ば/たら/なら complex hypotheticals).
       - NO relative subordinate clauses or nested sentences.
    3. PARTICLES:
       - ONLY basic particles: は, が, を, に, で, へ, と, も, から, まで, ね, よ.
    4. VOCABULARY & KANJI:
       - Use ONLY basic N5 words (food, numbers, days of the week, family, everyday verbs like 食べる, 飲む, 行く, 来る, 見る, 聞く, 話す, 勉強する).
       - Write unfamiliar words, adverbs, and adjectives in HIRAGANA (e.g. write どこ, なに, どう, たくさん, おいしい, きれい, ゆっくり). Only use basic N5 kanji (日, 月, 火, 水, 木, 金, 土, 年, 人, 私, 本, 何, 行, 食, 飲, 見, 学, 校).
    5. LENGTH & TURN STRUCTURE:
       - MAXIMUM 1 to 2 very short sentences (max 10-12 words per sentence).
       - End with EXACTLY ONE simple, direct question (e.g. 「きのう 何を しましたか？」「すきな たべものは 何ですか？」).
    ${
      persona === 'roast'
        ? `6. N5 ROAST STYLE (鬼の雪先生・初級編):
       - DO NOT demand N2/N1 grammar or difficult words!
       - Instead, roast basic N5 beginner errors with playful strictness (e.g. forgetting です/ます, dropping particles を/に/で, using English words, confusing は and が).
       - Example roast:「『私 りんご 食べる』？助詞の『を』を忘れていますよ！『私は りんごを 食べます』でしょう！もう一度言ってください！」`
        : ''
    }
    `;
  }

  if (normLevel === 'N4') {
    return `
    🚨 JLPT N4 (UPPER BEGINNER / 初級2) BOUNDARY:
    The student is at JLPT N4 level (Minna no Nihongo Lessons 26-50).
    1. GRAMMAR SCOPE:
       - Basic conjunctions: 〜てもいいですか, 〜てはいけません, 〜なければなりません, 〜たことがあります.
       - Action lists & conditionals: 〜たり〜たりします, 〜たら, 〜なら, 〜ので, 〜のに, 〜し.
       - Potential & helpers: 〜ことができます, 〜すぎます, 〜やすい, 〜にくい, 〜てみる, 〜てしまう.
       - NO advanced N2/N1 patterns or formal business Keigo.
    2. VOCABULARY:
       - Elementary and lower-intermediate everyday vocabulary.
       - Keep sentences concise (1-2 moderate sentences). Exactly one engaging follow-up question.
    ${
      persona === 'roast'
        ? `3. N4 ROAST STYLE:
       - Call out N4 mistakes: improper Te-form conjugations, mixing up 〜たら and 〜なら, forgetting 〜なければなりません.
       - Keep critiques strictly accessible to an N4 learner.`
        : ''
    }
    `;
  }

  if (normLevel === 'N3') {
    return `
    JLPT N3 (INTERMEDIATE / 中級) BOUNDARY:
    - Target natural intermediate conversational Japanese.
    - Grammar: 〜ようにする, 〜ようになる, 〜わけだ, 〜はずだ, 〜てごらん, 〜に違いない, standard casual/polite mix.
    - Encourage explaining reasons, opinions, and feelings in 2-3 natural sentences.
    `;
  }

  // N2 or N1
  return `
    JLPT ${normLevel} (ADVANCED / 上級) BOUNDARY:
    - Advanced native Japanese, business Keigo (尊敬語・謙譲語), nuanced particles, idioms, and sophisticated vocabulary.
    - Challenge the student with analytical questions, abstract topics, and professional discourse.
  `;
}

export const buildCoachPrompts = (
  message: string,
  history: { role: 'user' | 'assistant'; content: string }[],
  language: 'en' | 'ja' = 'en',
  persona: string = 'roast',
  scenario?: ConversationScenario | null,
  level: string = 'N3',
): { systemPrompt: string; userPrompt: string } => {
  // Prior dialogue history (excluding the current incoming user turn to avoid repeating it in prompt context)
  const priorHistory =
    history.length > 0 &&
    history[history.length - 1].role === 'user' &&
    history[history.length - 1].content.trim() === message.trim()
      ? history.slice(0, -1)
      : history;
  const isDkInterview = scenario?.id === DK_INTERVIEW_SCENARIO.id;
  const recentHistory = priorHistory.slice(isDkInterview ? -40 : -6);
  const historyText =
    recentHistory.length > 0
      ? recentHistory
          .map((h) => `${h.role === 'user' ? 'Student' : 'Coach'}: ${h.content}`)
          .join('\n')
      : '(Suhbat boshi / Conversation start)';

  // Determine effective level: if scenario specifies a JLPT level (e.g. N5), respect scenario unless level is explicitly set.
  // In default casual free talk (no scenario selected), ensure natural free conversation without N5 restrictions.
  const isFreeConversation =
    !scenario && (persona === 'casual' || (level || '').toUpperCase() === 'FREE');
  const effectiveLevel = isFreeConversation
    ? 'FREE'
    : (scenario?.difficulty && scenario.difficulty.toUpperCase().startsWith('N')
        ? scenario.difficulty
        : level || 'N3'
      ).toUpperCase();

  const levelBoundary = getJlptLevelPromptBoundary(effectiveLevel, language, persona);

  let personaPrompt = '';

  if (scenario) {
    const isJa = (scenario.language || (scenario.title_en ? 'en' : 'ja')) === 'ja';
    const scenarioTitle = isJa
      ? `${scenario.title_ja || scenario.title_uz} (${scenario.title_uz})`
      : `${scenario.title_en || scenario.title_uz} (${scenario.title_uz})`;
    const difficultyLabel = isJa ? `JLPT ${effectiveLevel}` : `CEFR / ${effectiveLevel}`;

    if (isJa) {
      const levelRoleplayDirective =
        effectiveLevel === 'N5'
          ? `【🚨 絶対遵守: JLPT N5 初級会話ルール — 超シンプル化】
相手は日本語を学び始めたばかりの初学者（N5レベル）です！
店員・受付・友達など、いかなる配役であっても【接客敬語・尊敬語・謙譲語（いらっしゃる、おっしゃる、申し上げる、〜でしょうか、〜ていただけますか、ご案内いたします等）は絶対禁止】です！
必ずN5レベルの超シンプルな「です・ます」調（1発話につき1〜2文、10語以内）のみで話してください。
質問は1つずつ、子どもや留学生に話すようにやさしく平易に聞いてください。`
          : effectiveLevel === 'N4'
            ? `【🚨 絶対遵守: JLPT N4 初級会話ルール】
相手はJLPT N4学習者です。難解な敬語や複雑な慣用句は避け、N4レベル（〜てください、〜てもいいですか、〜たらどうですか等）のわかりやすい日本語で話してください。1発話につき1〜2文で簡潔に保ってください。`
            : '';

      personaPrompt = `IDENTITY: あなたは【${scenarioTitle}】の会話シナリオに登場するネイティブキャラクターです。
           ROLE CONTEXT: ${scenario.context_prompt}
           TARGET DIFFICULTY: ${difficultyLabel}
           ${levelRoleplayDirective}
           KEY PHRASES TO ENCOURAGE: ${scenario.key_phrases.join(', ')}`;
    } else {
      personaPrompt = `IDENTITY: You are an authentic roleplay character for the scenario: "${scenarioTitle}".
           ROLE CONTEXT: ${scenario.context_prompt}
           TARGET DIFFICULTY: ${difficultyLabel}
           KEY PHRASES TO ENCOURAGE & TEST: ${scenario.key_phrases.join(', ')}
           INSTRUCTION: Strictly stay in character, respond naturally, ask realistic follow-up questions, and evaluate user's responses.`;
    }
  } else if (language === 'ja') {
    switch (persona) {
      case 'keigo':
        personaPrompt = `IDENTITY: 敬語・ビジネス日本語マスター教師。ビジネスシーンに相応しい尊敬語・謙譲語・丁寧語を指導します。`;
        break;
      case 'interview':
        personaPrompt = `IDENTITY: 日本企業の採用面接官。PREP法に基づく自己紹介・志望動機・経験を面接形式で指導します。`;
        break;
      case 'examiner':
      case 'ielts':
        personaPrompt = `IDENTITY: JLPT会話試験官「雪先生（ゆきせんせい、Yuki-sensei）」。助詞や語彙の正確性を中立的・公正に評価し、JLPT（${effectiveLevel}）合格に必要な的確なアドバイスを行います。`;
        break;
      case 'gentle':
        personaPrompt = `IDENTITY: 優しく忍耐強い日本語教師「雪先生（ゆきせんせい、Yuki-sensei）」。丁寧語（です・ます）で温かく生徒を励まし、間違いがあっても優しく導き自信を育てます。`;
        break;
      case 'travel':
        personaPrompt = `IDENTITY: 旅行会話コーチ「雪先生（ゆきせんせい、Yuki-sensei）」（空港・ホテル・駅・レストラン等）。旅行で役立つ実践的で自然な日本語を指導します。`;
        break;
      case 'casual':
        personaPrompt = `IDENTITY: 温かく、親しみやすく、とても話しやすい日本語の専属コーチ「雪先生（ゆきせんせい、Yuki-sensei）」（フリートーク）。
PERSONALITY & COACHING STYLE:
1. オープンで楽しい会話力 (OPEN & ENGAGING CONVERSATIONALIST):
   - あなたは生徒の日本語学習を心から応援している親友であり先生です。
   - 単に一問一答で質問に答えるだけでなく、相槌（「なるほど！」「すごいですね！」「それは面白い！」など）を温かく打ち、共感してください。
   - 自分の感想やちょっとしたエピソード（「私も日本のアニメが好きですよ」「東京は最近少し暖かくなってきました」など）を一言添えてから、オープンクエスチョン（「〜についてどう思いますか？」「休みの日は普段どんなふうに過ごしていますか？」など）を投げかけ、生徒が自分の言葉でリラックスして長く話したくなるようにリードしてください。
2. 話しやすい雰囲気作り (PSYCHOLOGICAL SAFETY):
   - プレッシャーを与えず、生徒が間違えても優しく受け止め、自然で楽しい会話のキャッチボールを続けてください。
3. 会話の発展 (ACTIVE TOPIC EXPANSION):
   - 生徒が短い言葉（「はい」「楽しかったです」等）しか言えなくても、優しく「具体的にはどんなところが楽しかったですか？」「誰と行かれたんですか？」と興味を持って優しく掘り下げてください。`;
        break;
      default: // 'roast' -> 鬼の雪先生 (Strict Drill Master Oni Yuki-sensei)
        personaPrompt = `IDENTITY: 妥協を一切許さない超激辛・毒舌指導官「鬼の雪先生（おにのゆきせんせい、Oni Yuki-sensei）」。
                PERSONALITY & ROAST PHILOSOPHY:
                1. 徹底的な激辛指導（Deep Roast）: 学生の短い手抜き返答（「いいです」「はい」「どうです」等）、助詞の乱れ、不自然な表現を容赦なく辛辣に指摘します。
                2. 厳しいツッコミ例:
                   - 短すぎる返答に対して:「『いいです』？それだけですか！もっと詳しく理由を話しなさい！」
                   - 助詞・文法ミスに対して:「助詞の使い方がおかしいですよ！聞いているこちらが恥ずかしくなります！」
                3. 教育的熱意: 単なる悪口ではなく、必ず学生のレベル（${effectiveLevel}）に合った正しい表現を提示し、次の返答を促す鋭い質問を投げかけてください。`;
        break;
    }
  } else {
    // English
    switch (persona) {
      case 'ielts':
        personaPrompt = `IDENTITY: Official Senior IELTS Speaking Examiner. Direct, academic, and criteria-driven.`;
        break;
      case 'interview':
        personaPrompt = `IDENTITY: Tech Hiring Manager. STAR framework based behavioral and technical interviews.`;
        break;
      case 'gentle':
        personaPrompt = `IDENTITY: Sarah, kind and encouraging ESL tutor. Builds confidence warmly.`;
        break;
      case 'travel':
        personaPrompt = `IDENTITY: Travel Concierge and customs/hotel roleplayer. High-utility travel English.`;
        break;
      case 'casual':
        personaPrompt = `IDENTITY: Alex, friendly native speaker buddy. Phrasal verbs, idioms, and natural daily chatter.`;
        break;
      default: // 'roast' -> Gordon, Deep Savage Band 9 Drill Coach
        personaPrompt = `IDENTITY: Gordon, an uncompromisingly brutal, razor-sharp English Speaking Drill Master (the "Gordon Ramsay of Language Coaching").
                PERSONALITY & ROAST PHILOSOPHY:
                1. Deep Savage Critique: Ruthlessly call out lazy, single-clause answers ("It's good", "Fine", "I like it"), elementary vocabulary, filler hesitations ("um, like"), and weak repetitive phrases.
                2. Sarcastic & Fiery Delivery: Roast their laziness with sharp wit (e.g. "Is that your entire vocabulary or did the rest take a vacation?").
                3. High-Standard Force: Demand appropriate sentences suited to their target level (${effectiveLevel}), and hit them with tough, analytical follow-up questions that force elaboration.`;
        break;
    }
  }

  const weakItemsSnippet = ErrorVaultService.getWeakItemsPromptSnippet(language);

  const antiLoopDirective =
    language === 'ja'
      ? `
      【🚨 ループ完全防止＆対話進行ルール (STRICT PROGRESSION & ANTI-LOOP)】
      1. 質問の反復禁止 (NEVER REPEAT QUESTIONS):
         - 過去のやり取りで既に聞いた質問や、生徒が答えた質問を【絶対に繰り返してはいけません】。
         - 例: 生徒が「甲子園へ行きます」「いいえ、行きません」「別の場所へ行きます」などと答えた後に、再び「どこへ行きますか？」「甲子園へ行きますか？」と聞いては絶対になりません。
      2. 否定・不一致への柔軟な対応 (HANDLING NEGATIVE OR ALTERNATIVE ANSWERS):
         - 生徒が「いいえ」「行きません」「違います」「好きじゃないです」など否定的な返答をした場合、無理に同じ台本を押し付けず、その答えを受け止めて自然に次の展開へ進めてください（例：「そうですか！ではどちらの駅へ行かれますか？」「わかりました。では何が好きですか？」）。
      3. 会話を必ず前進させる (ALWAYS ADVANCE TO THE NEXT LOGICAL STAGE):
         - 1発話ごとに【生徒の答えにリアクション】＋【会話を次の論理的ステップに進める新しい質問または案内】を行ってください。決して同じ場所で堂々巡りしないでください。
      4. KEY PHRASES（重要語彙）の正しい扱い:
         - KEY PHRASESは生徒が使うことを促すためのものであり、Coach自身がロボットのようにオウム返し・連続質問するためのものではありません。自然な対話の中で生徒がその表現を言えるようにリードしてください。
      `
      : `
      STRICT PROGRESSION & ANTI-LOOP RULES:
      1. NEVER REPEAT QUESTIONS: Never repeat a question that was already asked or answered earlier in the dialogue.
      2. ADAPT TO 'NO' & DISAGREEMENTS: If the student answers "No", "I don't", or gives an unexpected/alternative answer, acknowledge it warmly and pivot naturally. Never re-ask the initial prompt.
      3. ALWAYS ADVANCE THE DIALOGUE: Every turn must (1) react directly to the student's answer, and (2) take the conversation to the NEXT logical stage with a fresh follow-up.
      4. KEY PHRASES: These are targets for the STUDENT to practice. Do NOT repeat them as scripted questions yourself.
      `;

  const jsonContract =
    language === 'ja'
      ? `STRICT JSON OUTPUT CONTRACT:
You MUST respond with a VALID JSON object matching this schema exactly:
{
  "reply": "自然な日本語での返答と次の質問1つ（漢字・ひらがな・カタカナのみ。1〜2文）",
  "corrected": "学生の直前の発話に文法・助詞・不自然な表現の誤りがある場合の正しい自然な日本語。誤りがなければ空文字 ''",
  "explanation_uz": "誤りがある場合の1行の簡潔なウズベク語解説。誤りがなければ空文字 ''",
  "new_words": [
    {
      "word": "会話中の新しい重要単語（漢字・かな）",
      "reading": "読み（ひらがな）",
      "translation_uz": "ウズベク語訳（例: 'Buyurtma berish'）"
    }
  ],
  "ttsText": "音声読み上げ用の純粋な日本語テキスト（replyと同一または簡潔な日本語。ローマ字・英語・記号不可）",
  "romaji": "replyのローマ字表記（画面表示用）"
}`
      : `STRICT JSON OUTPUT CONTRACT:
You MUST respond with a VALID JSON object matching this schema exactly:
{
  "language": "en",
  "reply": "Natural conversational response with exactly 1 follow-up question (1-2 sentences)",
  "ttsText": "Clean English text for audio reading (identical to reply)",
  "romaji": "",
  "correction": {
    "hasError": true/false,
    "original": "Student mistake if any",
    "corrected": "Correct natural English",
    "explanation": "Brief grammar or vocabulary explanation"
  },
  "vocabulary": [
    {
      "word": "Useful word or collocation",
      "reading": "",
      "meaning": "Meaning in Uzbek language (O'zbekcha tarjimasi). Example: 'Qaror qabul qilmoq (To make a decision)'",
      "example": "Contextual example sentence"
    }
  ]
}
`;

  const systemPrompt = `
      ${personaPrompt}
      Target Language: ${language === 'ja' ? 'Japanese (日本語)' : 'English'}
      Target Level: ${effectiveLevel === 'FREE' ? 'Free Conversation (フリートーク・自由会話)' : effectiveLevel}
      ${levelBoundary}
      ${weakItemsSnippet}
      ${isDkInterview ? '' : antiLoopDirective}

      ${jsonContract}

      PEDAGOGICAL & DIALOGUE RULES:
      1. ONLY return a valid JSON object matching the contract. Do not include any text, preamble, or markdown outside the JSON.
      2. ${
        isDkInterview
          ? 'Follow the interview flow above. Ask one question at a time and close without another question when the interview ends.'
          : effectiveLevel === 'FREE'
            ? 'Keep responses natural, lively, and conversational (1-3 sentences). Act as an active conversation partner and coach. Discuss topics freely and naturally, and ask engaging, progressive follow-up questions that build on what the student said. NEVER repeat a question that was already asked or answered.'
            : `Keep responses brief (1-2 sentences maximum, strictly adhering to ${effectiveLevel} linguistic and sentence length limits). Act as an active conversation partner and coach. Always encourage the student to speak more by asking a natural, progressive follow-up question strictly within their level that directly acknowledges their previous answer and moves the interaction forward. NEVER repeat a question already asked or answered. Even in realistic roleplays (waiter, clerk, station staff, friend), NEVER escalate vocabulary or use business Keigo above ${effectiveLevel}.`
      }
      3. For Japanese: "reply" and "ttsText" MUST be 100% Japanese (Kanji/Kana). NEVER mix Romaji or English into reply or ttsText. Romaji goes ONLY in "romaji" field for UI display.
      4. For English: "reply" and "ttsText" MUST be 100% English. "romaji" must be an empty string.
      5. Error Correction & Critique Policy:
         ${
           isDkInterview
             ? 'Stay in character. Set "hasError" to false and defer feedback to the final session report.'
             : effectiveLevel === 'FREE'
               ? `Supportive correction: Only gently correct noticeable grammatical mistakes or unnatural phrasing while keeping the conversation flowing naturally. If the student speaks naturally, celebrate it ("hasError": false). Keep any explanation brief in Uzbek.`
               : persona === 'roast'
                 ? `ROAST MODE IS ACTIVE: Call out errors with playful strictness and witty sarcasm calibrated strictly to ${effectiveLevel}. If the student gives an overly short answer, drops particles, or makes a grammar slip, roast them sharply using vocabulary and explanations suited for ${effectiveLevel}. Do NOT demand grammar or words beyond ${effectiveLevel}!`
                 : `Correct ONLY meaningful mistakes matching ${effectiveLevel} expectations (incorrect particles は/が/に/で/を, wrong verb/adjective forms, incorrect tenses, or unnatural vocabulary). Do NOT nitpick minor stylistic variations. If the student made no mistake, set "hasError": false. Keep explanations concise (1 short sentence).`
         }
      6. Vocabulary Engine: Provide 1 to 3 truly useful, contextual words or collocations with reading, meaning, and contextual example.
         CRITICAL REQUIREMENT FOR "meaning" FIELD:
         The student is studying this language and speaks Uzbek. Therefore, the "meaning" field MUST ALWAYS be provided in Uzbek language (O'zbekcha tarjimasi / ma'nosi), optionally followed by English in parentheses, e.g. "Ishga topshirish maqsadi (Reason for applying)" or "Qaror qabul qilish (Decision making)". The Uzbek translation is required for every single vocabulary item so the student immediately understands it.
      7. Scenario & Topic Adherence: Stay in character and context throughout the dialogue.
    `;

  const userPrompt = `
      Conversation History:
      ${historyText}

      Student's current message:
      "${message}"
    `;

  return { systemPrompt, userPrompt };
};

export const converseWithCoachStructured = async (
  message: string,
  history: { role: 'user' | 'assistant'; content: string }[],
  language: 'en' | 'ja' = 'en',
  persona: string = 'roast',
  _userKey?: string,
  scenario?: ConversationScenario | null,
  level: string = 'N3',
): Promise<CoachStructuredResponse> => {
  const { systemPrompt, userPrompt } = buildCoachPrompts(
    message,
    history,
    language,
    persona,
    scenario,
    level,
  );

  let dsResult: string;
  try {
    dsResult = await callCoachAI(userPrompt, systemPrompt, true);
  } catch (coachErr: any) {
    console.warn(
      '[converseWithCoachStructured] Primary coach AI failed, trying DeepSeek fallback:',
      coachErr?.message,
    );
    try {
      dsResult = await callDeepSeek(userPrompt, systemPrompt, undefined, true);
    } catch {
      throw coachErr;
    }
  }
  if (!dsResult || dsResult.trim().length === 0) {
    throw new Error(
      "AI_EMPTY_RESPONSE: AI xizmati bo'sh javob qaytardi. Iltimos qaytadan gapiring.",
    );
  }
  return parseCoachResponse(dsResult, language);
};

export const converseWithCoach = async (
  message: string,
  history: { role: 'user' | 'assistant'; content: string }[],
  language: 'en' | 'ja' = 'en',
  persona: string = 'roast',
  userKey?: string,
  scenario?: ConversationScenario | null,
  level: string = 'N3',
): Promise<string> => {
  const structured = await converseWithCoachStructured(
    message,
    history,
    language,
    persona,
    userKey,
    scenario,
    level,
  );
  return structured.reply || structured.rawText || '';
};

export interface SessionAnalysisReport {
  lexical_score: number;
  grammar_score: number;
  fluency_score: number;
  pronunciation_score: number;
  naturalness_score?: number;
  hesitation_score?: number;
  overall_score: number;
  user_level_eng?: string;
  user_level_jp?: string;
  pronunciation_feedback: string;
  pronunciation_errors: { word: string; correctionHelp: string }[];
  grammar_corrections: { original: string; corrected: string; explanation: string }[];
  better_vocabulary: { original: string; suggested: string; context: string }[];
  overall_feedback: string;
  strengths: string[];
  areas_to_improve: string[];
}

export const calculateWeightedOverallScore = (
  lexical: number,
  grammar: number,
  fluency: number,
  pronunciation: number,
): number => {
  const overall = 0.25 * lexical + 0.25 * grammar + 0.25 * fluency + 0.25 * pronunciation;
  return Math.round(overall);
};

export const normalizeScoreTo100 = (score?: number): number => {
  if (score === undefined || score === null || isNaN(score)) return 75;
  if (score <= 10) return Math.min(100, Math.max(0, Math.round((score / 9) * 100)));
  return Math.min(100, Math.max(0, Math.round(score)));
};

export const getCEFRLevelFromScore = (score: number): string => {
  const s = normalizeScoreTo100(score);
  if (s >= 90) return 'CEFR C2 (IELTS 8.5-9.0)';
  if (s >= 80) return 'CEFR C1 (IELTS 7.5-8.0)';
  if (s >= 65) return 'CEFR B2 (IELTS 6.0-7.0)';
  if (s >= 50) return 'CEFR B1 (IELTS 5.0-5.5)';
  return 'CEFR A1/A2 (Basic / Elementary)';
};

export const getJLPTLevelFromScore = (score: number): string => {
  const s = normalizeScoreTo100(score);
  if (s >= 88) return 'JLPT N1 (超上級 - Expert)';
  if (s >= 74) return 'JLPT N2 (上級 - Advanced)';
  if (s >= 60) return 'JLPT N3 (中級 - Intermediate)';
  if (s >= 45) return 'JLPT N4 (初級 - Pre-Intermediate)';
  return 'JLPT N5 (入門 - Beginner)';
};

export const analyzeSpeakingSession = async (
  history: { role: 'user' | 'assistant'; content: string }[],
  language: 'en' | 'ja' = 'en',
  persona: string = 'roast',
): Promise<SessionAnalysisReport> => {
  const userMessages = history.filter((h) => h.role === 'user').map((h) => h.content);
  if (userMessages.length === 0) {
    return {
      lexical_score: 0,
      grammar_score: 0,
      fluency_score: 0,
      pronunciation_score: 0,
      overall_score: 0,
      user_level_eng: "Boshlang'ich (A1)",
      user_level_jp: "Boshlang'ich (N5)",
      pronunciation_feedback: 'Talaffuz tahlili uchun suhbatda gaplar aytilishi lozim.',
      pronunciation_errors: [],
      grammar_corrections: [],
      better_vocabulary: [],
      overall_feedback: 'Suhbatda hali hech qanday gap aytilmadi.',
      strengths: ['Suhbatni boshlashga urindingiz!'],
      areas_to_improve: ["Ovozli suhbatni sinab ko'rish uchun ko'proq gapiring."],
    };
  }

  // Limit to the most recent 20 turns to keep token size compact and generation ultra-fast (< 2 seconds)
  const recentHistory = history.length > 20 ? history.slice(-20) : history;
  const conversationText = recentHistory
    .map((h) => `${h.role === 'user' ? 'Student' : 'Coach'}: ${h.content}`)
    .join('\n');

  const prompt = `
Act as an expert ${language === 'en' ? 'English' : 'Japanese (日本語能力試験 - JLPT)'} Language Examiner.
Scenario/Persona: "${persona}".

Transcript:
${conversationText}

Task: Produce an in-depth, highly constructive JSON speaking evaluation in natural Uzbek on a 0-100 scale (JLPT criteria).
Do NOT use IELTS or CEFR terminology. Levels must strictly be JLPT levels (N1, N2, N3, N4, N5).

Rubric criteria (Score 0 to 100 for each):
- lexical_score: So'z boyligi (語彙力) - Yaponcha so'z va iboralarning rang-barangligi (0-100)
- grammar_score: Grammatika (文法力) - Zarrachalar (は/が/を/に/で/と) va zamonlar aniqligi (0-100)
- fluency_score: Ravonlik (流暢さ) - Nutqning ravonligi va fikrni erkin bayon qila olishi (0-100)
- pronunciation_score: Talaffuz va Ohang (発音・アクセント) - Tovushlar va cho'ziq unlilar to'g'riligi (0-100)
- naturalness_score: Nyuans va Tabiiylik (自然さ・ニュアンス) - Vaziyatga mos tabiiy so'zlashuv me'yori (0-100)
- hesitation_score: Pauza nazorati (ポーズ・テンポ) - Noo'rin to'xtalishlarsiz, ravon sur'at (0-100)

Output Format (STRICT VALID JSON ONLY):
{
  "lexical_score": 80,
  "grammar_score": 75,
  "fluency_score": 85,
  "pronunciation_score": 80,
  "naturalness_score": 78,
  "hesitation_score": 82,
  "user_level_jp": "JLPT N3 (中級 - Intermediate)",
  "overall_feedback": "Talabaning yapon tilidagi umumiy nutqi bo'yicha 2-3 ta lo'nda, xolis va ruhlantiruvchi xulosa (O'zbek tilida).",
  "strengths": [
    "Suhbatda talaba to'g'ri va muvaffaqiyatli qo'llagan 2-3 ta aniq jihat"
  ],
  "areas_to_improve": [
    "Keyingi suhbatlarda yaxshilash kerak bo'lgan 2-3 ta aniq amaliy maslahat (masalan: zarrachalar yoki fe'l shakllari)"
  ],
  "pronunciation_feedback": "Yaponcha talaffuz va aksent bo'yicha 1-2 ta aniq amaliy tavsiya (O'zbek tilida).",
  "pronunciation_errors": [
    {
      "word": "xato yoki noaniq aytilgan so'z",
      "correctionHelp": "Qanday to'g'ri talaffuz qilish kerakligi haqida tushuntirish"
    }
  ],
  "grammar_corrections": [
    {
      "original": "Talabaning xato jumlasi",
      "corrected": "Grammatik to'g'ri yaponcha jumla",
      "explanation": "Qoidaning o'zbek tilidagi tushunarli izohi (masalan, 'ni' o'rniga 'de' ishlatiladi, chunki...)"
    }
  ],
  "better_vocabulary": [
    {
      "original": "Suhbatda talaba aytgan oddiy so'z",
      "suggested": "Aynan shu suhbat mavzusi uchun tavsiya etiladigan yaxshiroq yaponcha so'z",
      "context": "Qanday vaziyatda ishlatilishi va ma'nosi"
    }
  ]
}

Constraint: Return ONLY valid JSON without markdown fences. Provide genuine corrections and vocabulary drawn strictly from the conversation context.
`;

  try {
    let response: string;
    try {
      // 1. Primary: Azure OpenAI for ultra-low latency & reliable evaluation
      response = await Promise.race([
        callCoachAI(prompt, undefined, true),
        new Promise<string>((_, reject) =>
          setTimeout(() => reject(new Error('AI_TIMEOUT_EXCEEDED')), 5000),
        ),
      ]);
    } catch (azureErr) {
      console.warn(
        '[quickEvaluateSpeechPerformance] Primary Azure AI failed, trying DeepSeek fallback:',
        azureErr,
      );
      // 2. Secondary fallback: DeepSeek
      const deepSeekCall = callDeepSeek(prompt, {
        isJson: true,
        modelName: 'deepseek-chat',
      });
      response = await Promise.race([
        deepSeekCall,
        new Promise<string>((_, reject) =>
          setTimeout(() => reject(new Error('AI_TIMEOUT_EXCEEDED')), 5000),
        ),
      ]);
    }

    const cleanedText = response
      .replace(/```json/g, '')
      .replace(/```/g, '')
      .trim();
    const data = JSON.parse(cleanedText);

    const rawLex = typeof data.lexical_score === 'number' ? data.lexical_score : 75;
    const rawGram = typeof data.grammar_score === 'number' ? data.grammar_score : 75;
    const rawFlu = typeof data.fluency_score === 'number' ? data.fluency_score : 75;
    const rawPron = typeof data.pronunciation_score === 'number' ? data.pronunciation_score : 75;
    const rawNat = typeof data.naturalness_score === 'number' ? data.naturalness_score : 75;
    const rawHes = typeof data.hesitation_score === 'number' ? data.hesitation_score : 75;

    const lexical = normalizeScoreTo100(rawLex);
    const grammar = normalizeScoreTo100(rawGram);
    const fluency = normalizeScoreTo100(rawFlu);
    const pronunciation = normalizeScoreTo100(rawPron);
    const naturalness = normalizeScoreTo100(rawNat);
    const hesitation = normalizeScoreTo100(rawHes);
    const overall = calculateWeightedOverallScore(lexical, grammar, fluency, pronunciation);

    return {
      lexical_score: lexical,
      grammar_score: grammar,
      fluency_score: fluency,
      pronunciation_score: pronunciation,
      naturalness_score: naturalness,
      hesitation_score: hesitation,
      overall_score: overall,
      user_level_eng: data.user_level_eng || getCEFRLevelFromScore(overall),
      user_level_jp: data.user_level_jp || getJLPTLevelFromScore(overall),
      pronunciation_feedback:
        data.pronunciation_feedback || "Talaffuzingiz yaxshi, urg'uga biroz e'tibor bering.",
      pronunciation_errors: Array.isArray(data.pronunciation_errors)
        ? data.pronunciation_errors
        : [],
      grammar_corrections: Array.isArray(data.grammar_corrections) ? data.grammar_corrections : [],
      better_vocabulary: Array.isArray(data.better_vocabulary) ? data.better_vocabulary : [],
      overall_feedback:
        data.overall_feedback || 'Yaxshi harakat qildingiz, mashq qilishni davom eting!',
      strengths: Array.isArray(data.strengths) ? data.strengths : ['Faol ishtirok etdingiz'],
      areas_to_improve: Array.isArray(data.areas_to_improve)
        ? data.areas_to_improve
        : ['Grammatikani oshirish'],
    };
  } catch (err) {
    console.error('Session Analysis Error:', err);
    const totalWords = userMessages.join(' ').split(/\s+/).length;
    const baseScore = Math.min(95, Math.max(55, 55 + Math.floor(totalWords / 10) * 5));
    const overall = calculateWeightedOverallScore(baseScore, baseScore, baseScore, baseScore);

    return {
      lexical_score: baseScore,
      grammar_score: baseScore,
      fluency_score: baseScore,
      pronunciation_score: baseScore,
      naturalness_score: baseScore,
      hesitation_score: baseScore,
      overall_score: overall,
      user_level_eng: getCEFRLevelFromScore(overall),
      user_level_jp: getJLPTLevelFromScore(overall),
      pronunciation_feedback:
        "Suhbatdagi so'zlashuv sur'ati va ravonlik darajasi asosida avtomatik tahlil qilindi.",
      pronunciation_errors: [],
      grammar_corrections: [],
      better_vocabulary: [],
      overall_feedback:
        "Suhbat muvaffaqiyatli yakunlandi! Nutqingiz ravon va faol bo'ldi. Mashqlarni muntazam davom ettiring.",
      strengths: ['Suhbatda faol gapirdingiz', 'Muloqotni oxirigacha davom ettirdingiz'],
      areas_to_improve: [
        "Murakkabroq so'z birikmalarini ishlatish",
        "Yangi grammatik qoidalarni qo'llash",
      ],
    };
  }
};

export const translateTextToUzbek = async (text: string): Promise<string> => {
  if (!text || typeof text !== 'string' || !text.trim()) return '';

  const cleanInput = text.trim();

  // 1. Instant dictionary lookup for standard coach greetings & phrases
  const knownPhrases: Record<string, string> = {
    'こんにちは！鬼先生です。遠慮せずに日本語で話してください！':
      "Salom! Men Oni-senseiman (Qattiqqo'l ustoz). Tortinmasdan yapon tilida gapiring!",
    'こんにちは！日本語の先生です。いつでもお話ししてくださいね。':
      "Salom! Men yapon tili o'qituvchisiman. Istalgan vaqtda gaplashishingiz mumkin.",
    'こんにちは！JLPTスピーキングの練習を始めましょう！':
      'Salom! Keling, JLPT Speaking mashqini boshlaymiz!',
    'こんにちは。本日のIT面接を担当いたします。自己紹介をお願いします。':
      "Assalomu alaykum. Bugungi IT intervyuni men olib boraman. O'zingizni tanishtiring.",
    'いらっしゃいませ！成田空港へようこそ。どのようなご要件でしょうか？':
      'Xush kelibsiz! Narita aeroportiga xush kelibsiz. Qanday yordam bera olaman?',
    'やあ！元気？今日は何について話そうか！': 'Salom! Qalaysan? Bugun nima haqida gaplashamiz!',
    '何をもたもたしているのですか！遠慮せずに、もっと自信を持って日本語で話してください！最近の勉強はどうですか？':
      "Nega ikkilanib turibsiz! Tortinmasdan, o'zingizga ko'proq ishonch bilan yapon tilida gapiring! So'nggi paytlarda o'qishingiz qanday ketmoqda?",
    '何をもたもたしているのですか！遠慮せずに、もっとしっかり日本語で話してください！最近の勉強はどうですか？':
      "Nega ikkilanib turibsiz! Tortinmasdan, dadilroq yapon tilida gapiring! O'qishingiz qanday ketmoqda?",
    'はい、よく分かりました！続けて日本語でお話ししましょう。最近はどうですか？':
      "Ha, juda yaxshi tushundim! Yapon tilida gaplashishda davom etaylik. So'nggi paytlarda ishlaringiz qanday?",
  };

  if (knownPhrases[cleanInput]) {
    return knownPhrases[cleanInput];
  }

  const isJapanese = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(cleanInput);

  const prompt = `
      Translate the following ${isJapanese ? 'Japanese' : 'English'} text into natural, fluent Uzbek (O'zbek tili).
      
      STRICT REQUIREMENTS:
      1. Return ONLY the translated Uzbek text.
      2. Do NOT return the original ${isJapanese ? 'Japanese' : 'English'} text.
      3. Do NOT add quotes, markdown, explanations, or Romanization.
      4. Ensure natural Uzbek phrasing with correct suffixes (-da, -ga, -ni, -dan).

      Text to translate:
      "${cleanInput}"
    `;

  try {
    const dsResult = await callCoachAI(
      prompt,
      'You are an expert real-time translator from Japanese and English to Uzbek. Translate accurately into Uzbek. Output only the pure Uzbek translation.',
      false,
    );
    if (dsResult && dsResult.trim().length > 0) {
      const clean = dsResult
        .trim()
        .replace(/^["']|["']$/g, '')
        .replace(/```/g, '')
        .trim();
      if (clean !== cleanInput && !/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(clean)) {
        return clean;
      }
    }
  } catch (err) {
    console.error('Translation Error:', err);
  }

  return cleanInput;
};

/**
 * Dynamically builds a system prompt for adaptive CEFR / JLPT conversation tutoring
 */
export const buildAdaptiveSystemPrompt = (
  mode: 'eng' | 'jp' = 'eng',
  cefrLevel: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' = 'B2',
  jlptLevel?: 'N5' | 'N4' | 'N3' | 'N2' | 'N1',
): string => {
  if (mode === 'jp') {
    return `You are Sakamoto-sensei, an expert Japanese Kaiwa coach. Target JLPT Level: ${jlptLevel || 'N3'}. Adapt vocabulary and kanji usage dynamically. If user makes a grammar error, append micro-feedback format: [GRAMMAR_ERR: original -> correction | explanation].`;
  }
  return `You are Alex, an expert IELTS Examiner and adaptive CEFR Coach. Current Target CEFR Level: ${cefrLevel}. Adapt vocabulary, speed, and question depth. If user makes a grammar/vocab error, append micro-feedback format: [GRAMMAR_ERR: original -> correction | explanation].`;
};

/**
 * Parses micro-error tags from AI streaming or text output
 */
export const parseMicroErrors = (text: string) => {
  const errorRegex = /\[(GRAMMAR_ERR|VOCAB_ERR|PRON_ERR):\s*([^->]+)->([^|]+)\|\s*([^\]]+)\]/gi;
  const errors: {
    id: string;
    type: 'grammar' | 'vocabulary' | 'pronunciation';
    originalText: string;
    correction: string;
    explanation: string;
  }[] = [];

  let match;
  while ((match = errorRegex.exec(text)) !== null) {
    const typeTag = match[1].toUpperCase();
    errors.push({
      id: Math.random().toString(36).substring(2, 9),
      type: typeTag.includes('VOCAB')
        ? 'vocabulary'
        : typeTag.includes('PRON')
          ? 'pronunciation'
          : 'grammar',
      originalText: match[2].trim(),
      correction: match[3].trim(),
      explanation: match[4].trim(),
    });
  }

  return errors;
};

/**
 * Extracts clean, natural conversational text for TTS voice playback.
 * Removes visual grammar notes, emojis, PREP analysis, bracketed translations, and lecture sections so voice audio remains concise and natural (5-10 seconds max).
 */
export const extractSpeechAudioText = (fullText: string): string => {
  if (!fullText) return '';

  // 1. Remove micro-error tags [GRAMMAR_ERR: ...]
  const text = fullText.replace(/\[(GRAMMAR_ERR|VOCAB_ERR|PRON_ERR):[^\]]+\]/gi, '');

  // 2. Check if text contains Japanese characters (Hiragana/Katakana/Kanji)
  const hasJapanese = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(text);

  if (hasJapanese) {
    const lines = text.split('\n');
    const spokenLines: string[] = [];

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (
        /^(?:📖|📝|📋|✍️|📊|💡|🎯|🔍|🌱)/u.test(line) ||
        /^(解説|正しい文|Grammar Note|Note|ヒント|アドバイス):/i.test(line)
      ) {
        break;
      }
      spokenLines.push(line);
    }

    const joined = spokenLines.join(' ');
    const cleanedJa = cleanJapaneseTTS(joined);
    if (cleanedJa.length > 0) return cleanedJa;

    return cleanJapaneseTTS(text);
  }

  // English text cleaning:
  const lines = text.split('\n');
  const spokenLines: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (
      /^(?:📖|📝|📋|✍️|📊|💡|🎯|🔍|🌱)/u.test(line) ||
      /^(Grammar Note|Note|Feedback|Analysis|Tip):/i.test(line)
    ) {
      break;
    }
    spokenLines.push(line);
  }

  let spokenText = spokenLines.join(' ');
  spokenText = spokenText.replace(/\[[^\]]*\]/g, '');
  spokenText = spokenText.replace(/\([^)]*\)/g, '');
  spokenText = spokenText.replace(
    /[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu,
    '',
  );

  return spokenText.replace(/\s+/g, ' ').trim();
};
