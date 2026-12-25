import grammarData from './grammar/jlptGrammarDatabase.json';
import type { JlptGrammarItem } from './jlptGrammarKanji';

// The planner imports grammar without also resolving the full Kanji re-export.
export const JLPT_GRAMMAR_DATABASE: JlptGrammarItem[] = grammarData as JlptGrammarItem[];
