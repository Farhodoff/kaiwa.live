import { MINNA_N5_LESSONS } from '../../../data/curriculum/minnaN5Lessons';
import { MINNA_N4_LESSONS } from '../../../data/curriculum/minnaN4Lessons';
import { JAPANESE_N3_LESSONS } from '../../../data/curriculum/japaneseN3';
import { JAPANESE_N2_LESSONS } from '../../../data/curriculum/japaneseN2';
import { JAPANESE_N1_LESSONS } from '../../../data/curriculum/japaneseN1';
import type { Lesson } from '../../../types/lesson';
import { completedLessonSteps, lessonHasListeningStep } from '../../../utils/lessonProgression';
import type { LessonService } from '../../../services/LessonService';

export type JlptLevel = 'n5' | 'n4' | 'n3' | 'n2' | 'n1';
export type LessonCatalogStatusFilter = 'all' | 'not-started' | 'in-progress' | 'completed';
export type LessonCatalogItemStatus = 'not-started' | 'in-progress' | 'completed' | 'unavailable';

export interface UnitTabConfig {
  id: string;
  title: string;
  titleJa: string;
  isListening?: boolean;
}

export interface LevelConfig {
  key: JlptLevel;
  name: string;
  tabLabel: string;
  subLabelKey: string;
  totalLessons: number;
}

export interface LessonCatalogProgress {
  status: LessonCatalogItemStatus;
  completed: boolean;
  score?: number;
  completedSteps: number;
  totalSteps: number;
  hasStarted: boolean;
}

export const JLPT_LEVELS: readonly JlptLevel[] = ['n5', 'n4', 'n3', 'n2', 'n1'];

export const UNIT_TABS_BY_LEVEL: Record<JlptLevel, readonly UnitTabConfig[]> = {
  n5: [
    { id: 'mondai_listening', title: 'Tinglash', titleJa: '聴解', isListening: true },
    { id: 'ja-minna-u1', title: '1–5-darslar', titleJa: '第1課〜第5課' },
    { id: 'ja-minna-u2', title: '6–10-darslar', titleJa: '第6課〜第10課' },
    { id: 'ja-minna-u3', title: '11–15-darslar', titleJa: '第11課〜第15課' },
    { id: 'ja-minna-u4', title: '16–20-darslar', titleJa: '第16課〜第20課' },
    { id: 'ja-minna-u5', title: '21–25-darslar', titleJa: '第21課〜第25課' },
  ],
  n4: [
    { id: 'mondai_listening', title: 'Tinglash', titleJa: '聴解', isListening: true },
    { id: 'ja-minna-u6', title: '26–30-darslar', titleJa: '第26課〜第30課' },
    { id: 'ja-minna-u7', title: '31–35-darslar', titleJa: '第31課〜第35課' },
    { id: 'ja-minna-u8', title: '36–40-darslar', titleJa: '第36課〜第40課' },
    { id: 'ja-minna-u9', title: '41–45-darslar', titleJa: '第41課〜第45課' },
    { id: 'ja-minna-u10', title: '46–50-darslar', titleJa: '第46課〜第50課' },
  ],
  n3: [
    { id: 'ja-n3-u1', title: '1-bo‘lim', titleJa: '第1章' },
    { id: 'ja-n3-u2', title: '2-bo‘lim', titleJa: '第2章' },
    { id: 'ja-n3-u3', title: '3-bo‘lim', titleJa: '第3章' },
    { id: 'ja-n3-u4', title: '4-bo‘lim', titleJa: '第4章' },
    { id: 'ja-n3-u5', title: '5-bo‘lim', titleJa: '第5章' },
    { id: 'ja-n3-u6', title: '6-bo‘lim', titleJa: '第6章' },
  ],
  n2: [
    { id: 'ja-n2-u1', title: '1-bo‘lim', titleJa: '第1章' },
    { id: 'ja-n2-u2', title: '2-bo‘lim', titleJa: '第2章' },
    { id: 'ja-n2-u3', title: '3-bo‘lim', titleJa: '第3章' },
    { id: 'ja-n2-u4', title: '4-bo‘lim', titleJa: '第4章' },
    { id: 'ja-n2-u5', title: '5-bo‘lim', titleJa: '第5章' },
    { id: 'ja-n2-u6', title: '6-bo‘lim', titleJa: '第6章' },
  ],
  n1: [
    { id: 'ja-n1-u1', title: '1-bo‘lim', titleJa: '第1章' },
    { id: 'ja-n1-u2', title: '2-bo‘lim', titleJa: '第2章' },
    { id: 'ja-n1-u3', title: '3-bo‘lim', titleJa: '第3章' },
    { id: 'ja-n1-u4', title: '4-bo‘lim', titleJa: '第4章' },
    { id: 'ja-n1-u5', title: '5-bo‘lim', titleJa: '第5章' },
    { id: 'ja-n1-u6', title: '6-bo‘lim', titleJa: '第6章' },
  ],
};

export const LEVEL_CONFIGS: Record<JlptLevel, LevelConfig> = {
  n5: {
    key: 'n5',
    name: 'JLPT N5',
    tabLabel: '初級1 (N5)',
    subLabelKey: 'lessons.catalog.levelSubLabelN5',
    totalLessons: 25,
  },
  n4: {
    key: 'n4',
    name: 'JLPT N4',
    tabLabel: '初級2 (N4)',
    subLabelKey: 'lessons.catalog.levelSubLabelN4',
    totalLessons: 25,
  },
  n3: {
    key: 'n3',
    name: 'JLPT N3',
    tabLabel: '中級 (N3)',
    subLabelKey: 'lessons.catalog.levelSubLabelDefault',
    totalLessons: 30,
  },
  n2: {
    key: 'n2',
    name: 'JLPT N2',
    tabLabel: '上級 (N2)',
    subLabelKey: 'lessons.catalog.levelSubLabelDefault',
    totalLessons: 30,
  },
  n1: {
    key: 'n1',
    name: 'JLPT N1',
    tabLabel: '最上級 (N1)',
    subLabelKey: 'lessons.catalog.levelSubLabelDefault',
    totalLessons: 30,
  },
};

const SCENARIO_MAP_BY_LESSON_NUMBER: Record<number, string> = {
  1: 'minna_l1_hajimemashite',
  2: 'minna_l2_honno_kimochi',
  3: 'minna_l3_kore_wo_kudasai',
  4: 'minna_l4_nanji_kara',
  5: 'minna_l5_koushien',
  6: 'minna_l6_isshoni_ikimasenka',
  7: 'minna_l7_gomenkudasai',
  8: 'minna_l8_sorosoro',
  9: 'minna_l9_zannendesu',
  10: 'minna_l10_chiri_so_su',
  11: 'minna_l11_kore_onegai',
  12: 'minna_l12_omatsuri',
  13: 'minna_l13_betsubetsu',
  14: 'minna_l14_umeda_made',
  15: 'minna_l15_kazoku',
  16: 'minna_l16_tsukaikata',
  17: 'minna_l17_doushimashita',
  18: 'minna_l18_shumi',
  19: 'minna_l19_daietto',
  20: 'minna_l20_natsuyasumi',
  21: 'minna_l21_watashimo',
  22: 'minna_l22_apato',
  23: 'minna_l23_douyatte',
  24: 'minna_l24_tetsudatte',
  25: 'minna_l25_osewa',
  26: 'minna_l26_advice',
  27: 'minna_l27_ability',
  28: 'minna_l28_nagara',
  29: 'minna_l29_shimatta',
  30: 'minna_l30_junbi',
  31: 'minna_l31_ikoukei',
  32: 'minna_l32_byoki',
  33: 'minna_l33_kinshi_meirei',
  34: 'minna_l34_toorini',
  35: 'minna_l35_jokenkei',
  36: 'minna_l36_youni',
  37: 'minna_l37_ukemi',
  38: 'minna_l38_nowa',
  39: 'minna_l39_node_temo',
  40: 'minna_l40_kadouka',
  41: 'minna_l41_itadakimasu',
  42: 'minna_l42_tameni',
  43: 'minna_l43_soudesu',
  44: 'minna_l44_sugimasu',
  45: 'minna_l45_baai',
  46: 'minna_l46_tokoro',
  47: 'minna_l47_denbun',
  48: 'minna_l48_shiekikei',
  49: 'minna_l49_sonkeigo',
  50: 'minna_l50_kenjougo',
};

const SCENARIO_MAP_BY_UNIT: Record<string, string> = {
  'ja-n3-u1': 'byouin',
  'ja-n3-u2': 'tomodachi_soudan',
  'ja-n3-u3': 'fudousan_apartment_rental',
  'ja-n3-u4': 'gakko_soudan',
  'ja-n3-u5': 'ryokou_toukou',
  'ja-n3-u6': 'restaurant_kinenbi',
  'ja-n2-u1': 'presentation_kekka',
  'ja-n2-u2': 'torihikisaki_denwa_keigo',
  'ja-n2-u3': 'shakai_mondai_iken',
  'ja-n2-u4': 'shokuba_email_followup',
  'ja-n2-u5': 'shokuba_shinki_teian',
  'ja-n2-u6': 'mensetsu_it',
  'ja-n1-u1': 'debate_shakai',
  'ja-n1-u2': 'mendan_keigo',
  'ja-n1-u3': 'business_koushou',
  'ja-n1-u4': 'executive_board_briefing',
  'ja-n1-u5': 'm_and_a_due_diligence',
  'ja-n1-u6': 'cross_cultural_conflict_resolution',
};

const SCENARIO_MAP_BY_LESSON_ID: Record<string, string> = {
  'ja-n3-u1-l1': 'n3_l1_ukemi',
  'ja-n3-u1-l2': 'n3_l2_shieki',
  'ja-n3-u1-l3': 'n3_l3_shieki_ukemi',
  'ja-n3-u1-l4': 'n3_l4_teoku_tearu',
  'ja-n3-u1-l5': 'n3_l5_teshimau',
  'ja-n3-u2-l1': 'n3_l6_kotoni_suru',
  'ja-n3-u2-l2': 'n3_l7_youni_suru',
  'ja-n3-u2-l3': 'n3_l8_souda',
  'ja-n3-u2-l4': 'n3_l9_warini_kuseni',
  'ja-n3-u2-l5': 'n3_l10_work_culture',
  'ja-n3-u3-l1': 'n3_l11_sonkeigo',
  'ja-n3-u3-l2': 'n3_l12_kenjougo',
  'ja-n3-u3-l3': 'n3_l13_economy_kanji',
  'ja-n3-u3-l4': 'n3_l14_disaster_safety',
  'ja-n3-u3-l5': 'n3_l15_quick_response',
  'ja-n3-u4-l1': 'n3_l16_taishite_hanmen',
  'ja-n3-u4-l2': 'n3_l17_niyotte_seide',
  'ja-n3-u4-l3': 'n3_l18_bakari_dake',
  'ja-n3-u4-l4': 'n3_l19_reading_logic',
  'ja-n3-u4-l5': 'n3_l20_hazuda_wakeda_bekida',
  'ja-n3-u5-l1': 'n3_l21_technology_science',
  'ja-n3-u5-l2': 'n3_l22_stress_feelings',
  'ja-n3-u5-l3': 'n3_l23_conditionals_mastery',
  'ja-n3-u5-l4': 'n3_l24_academic_style',
  'ja-n3-u5-l5': 'n3_l25_comparative_reading',
  'ja-n3-u6-l1': 'n3_l26_gist_summary',
  'ja-n3-u6-l2': 'n3_l27_scrambled_logic',
  'ja-n3-u6-l3': 'n3_l28_phone_appointment',
  'ja-n3-u6-l4': 'n3_l29_exam_review',
  'ja-n3-u6-l5': 'n3_l30_capstone',
  'ja-n2-u1-l1': 'n2_l1_proportional_change',
  'ja-n2-u1-l2': 'n2_l2_compliance_basis',
  'ja-n2-u1-l3': 'n2_l3_inability_risk',
  'ja-n2-u1-l4': 'n2_l4_impossibility_guess',
  'ja-n2-u1-l5': 'n2_l5_ai_ethics',
  'ja-n2-u2-l1': 'n2_l6_business_keigo',
  'ja-n2-u2-l2': 'n2_l7_commerce_law_kanji',
  'ja-n2-u2-l3': 'n2_l8_formal_concession',
  'ja-n2-u2-l4': 'n2_l9_integrated_listening',
  'ja-n2-u2-l5': 'n2_l10_professional_checkpoint',
  'ja-n2-u3-l1': 'n2_l11_ni_suginai',
  'ja-n2-u3-l2': 'n2_l12_o_megutte',
  'ja-n2-u3-l3': 'n2_l13_ni_saishite',
  'ja-n2-u3-l4': 'n2_l14_monono',
  'ja-n2-u3-l5': 'n2_l15_ni_hokanaranai',
  'ja-n2-u4-l1': 'n2_l16_environmental_tech',
  'ja-n2-u4-l2': 'n2_l17_ni_sakidatte',
  'ja-n2-u4-l3': 'n2_l18_o_keikini',
  'ja-n2-u4-l4': 'n2_l19_o_komete',
  'ja-n2-u4-l5': 'n2_l20_choukai_sokuji',
  'ja-n2-u5-l1': 'n2_l21_business_org_kanji',
  'ja-n2-u5-l2': 'n2_l22_legal_kanji',
  'ja-n2-u5-l3': 'n2_l23_compound_verbs',
  'ja-n2-u5-l4': 'n2_l24_onomatopoeia',
  'ja-n2-u5-l5': 'n2_l25_synonyms_synthesis',
  'ja-n2-u6-l1': 'n2_l26_keigo_mastery',
  'ja-n2-u6-l2': 'n2_l27_grammar_integration',
  'ja-n2-u6-l3': 'n2_l28_information_retrieval',
  'ja-n2-u6-l4': 'n2_l29_mock_evaluation',
  'ja-n2-u6-l5': 'n2_l30_capstone',
  'ja-n1-u1-l1': 'n1_l1_concession',
  'ja-n1-u1-l2': 'n1_l2_leader_duty',
  'ja-n1-u1-l3': 'n1_l3_supreme_exclusivity',
  'ja-n1-u1-l4': 'n1_l4_extreme_completeness',
  'ja-n1-u1-l5': 'n1_l5_epistemology',
  'ja-n1-u2-l1': 'n1_l6_cognitive_discrepancy',
  'ja-n1-u2-l2': 'n1_l7_statecraft_security',
  'ja-n1-u2-l3': 'n1_l8_academic_lecture',
  'ja-n1-u2-l4': 'n1_l9_mock_checkpoint',
  'ja-n1-u2-l5': 'n1_l10_academic_register',
  'ja-n1-u3-l1': 'n1_l11_taru_mono',
  'ja-n1-u3-l2': 'n1_l12_ni_itaru',
  'ja-n1-u3-l3': 'n1_l13_yoginaku_sareru',
  'ja-n1-u3-l4': 'n1_l14_gahayakaka',
  'ja-n1-u3-l5': 'n1_l15_majiki',
  'ja-n1-u4-l1': 'n1_l16_critical_philosophy',
  'ja-n1-u4-l2': 'n1_l17_ngatame',
  'ja-n1-u4-l3': 'n1_l18_o_oite',
  'ja-n1-u4-l4': 'n1_l19_kiwamaru',
  'ja-n1-u4-l5': 'n1_l20_choukai_gist_deep',
  'ja-n1-u5-l1': 'n1_l21_kanji_mastery',
  'ja-n1-u5-l2': 'n1_l22_yojijukugo',
  'ja-n1-u5-l3': 'n1_l23_grammar_exceptions',
  'ja-n1-u5-l4': 'n1_l24_comprehensive_mock',
  'ja-n1-u5-l5': 'n1_l25_consolidation',
  'ja-n1-u6-l1': 'n1_l26_media_ethics',
  'ja-n1-u6-l2': 'n1_l27_kawakirini',
  'ja-n1-u6-l3': 'n1_l28_te_yamanai',
  'ja-n1-u6-l4': 'n1_l29_fast_scan',
  'ja-n1-u6-l5': 'n1_l30_grand_master',
};

export function isValidJlptLevel(value?: string | null): value is JlptLevel {
  return value === 'n5' || value === 'n4' || value === 'n3' || value === 'n2' || value === 'n1';
}

export function getLessonsForJlptLevel(level: JlptLevel): Lesson[] {
  switch (level) {
    case 'n5':
      return MINNA_N5_LESSONS;
    case 'n4':
      return MINNA_N4_LESSONS;
    case 'n3':
      return JAPANESE_N3_LESSONS;
    case 'n2':
      return JAPANESE_N2_LESSONS;
    case 'n1':
      return JAPANESE_N1_LESSONS;
    default:
      return MINNA_N5_LESSONS;
  }
}

export function resolveScenarioId(level: JlptLevel, lesson: Lesson): string {
  if (level === 'n5' || level === 'n4') {
    return SCENARIO_MAP_BY_LESSON_NUMBER[lesson.lessonNumber] || '';
  }
  return SCENARIO_MAP_BY_LESSON_ID[lesson.id] || SCENARIO_MAP_BY_UNIT[lesson.unitId] || '';
}

export function hasListeningPractice(lesson: Lesson): boolean {
  return lessonHasListeningStep(lesson);
}

export function buildLessonProgressMap(
  lessons: readonly Lesson[],
  userId: string,
  lessonService: Pick<typeof LessonService, 'getLessonProgress'>,
): Record<string, LessonCatalogProgress> {
  const map: Record<string, LessonCatalogProgress> = {};
  for (const lesson of lessons) {
    const totalSteps = lesson.steps?.length || 0;
    if (totalSteps === 0) {
      map[lesson.id] = {
        status: 'unavailable',
        completed: false,
        completedSteps: 0,
        totalSteps: 0,
        hasStarted: false,
      };
      continue;
    }

    const prog = lessonService.getLessonProgress(userId, lesson.id);
    const completedSteps = prog ? completedLessonSteps(lesson, prog).length : 0;
    const completed = Boolean(prog?.isCompleted);
    const hasStarted = Boolean(!completed && (completedSteps > 0 || prog?.lastAttemptedAt));
    const status: LessonCatalogItemStatus = completed
      ? 'completed'
      : completedSteps > 0 || hasStarted
        ? 'in-progress'
        : 'not-started';

    map[lesson.id] = {
      status,
      completed,
      score: prog?.quizScore?.percentage,
      completedSteps,
      totalSteps,
      hasStarted,
    };
  }
  return map;
}

export function selectContinueLesson(
  lessons: readonly Lesson[],
  progressMap: Record<string, LessonCatalogProgress>,
): Lesson | null {
  const inProgress = lessons.find((lesson) => {
    const prog = progressMap[lesson.id];
    return prog && prog.status === 'in-progress' && prog.completedSteps > 0;
  });
  if (inProgress) return inProgress;

  return (
    lessons.find((lesson) => {
      const status = progressMap[lesson.id]?.status;
      return status !== 'completed' && status !== 'unavailable';
    }) ?? null
  );
}
