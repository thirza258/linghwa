export type Role = 'student' | 'teacher' | 'admin';

export interface StudentProfile {
  id: number;
  current_level: number;
  target_level: number;
  native_language: string;
  target_script: 'simplified' | 'traditional';
  exam_date: string | null;
  weekly_minutes: number;
  bio: string;
  preferences: Record<string, unknown>;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: Role;
  avatar_color: string;
  xp: number;
  streak_count: number;
  daily_goal_minutes: number;
  created_at: string;
  profile?: StudentProfile | null;
}

export interface Level {
  id: number;
  code: string;
  name: string;
  level_number: number;
  description: string;
  vocabulary_target: number;
  character_target: number;
  accent: string;
  course_count?: number;
  lesson_count?: number;
  completed_lessons?: number;
  progress_percent?: number;
}

export interface LessonSummary {
  id: number;
  slug: string;
  title: string;
  title_zh: string;
  lesson_type: string;
  summary: string;
  duration_minutes: number;
  xp_reward: number;
  sort_order: number;
  is_published: boolean;
  status: 'not_started' | 'in_progress' | 'completed';
  progress_percent: number;
}

export interface Exercise {
  id: number;
  exercise_type: string;
  prompt: string;
  instructions: string;
  payload: any;
  explanation: string;
  difficulty: number;
  xp_reward: number;
  sort_order: number;
}

export interface Lesson extends LessonSummary {
  content: {
    objectives?: string[];
    blocks?: ContentBlock[];
    practice_prompt?: string;
  };
  prerequisite_ids: number[];
  exercises: Exercise[];
}

export interface ContentBlock {
  type: 'text' | 'dialogue' | 'vocabulary' | 'grammar' | 'tip' | string;
  title?: string;
  body?: string;
  formula?: string;
  lines?: { speaker: string; zh: string; pinyin: string; en: string }[];
  items?: { zh: string; pinyin: string; en: string }[];
}

export interface Module {
  id: number;
  title: string;
  description: string;
  sort_order: number;
  is_assessment: boolean;
  lessons: LessonSummary[];
}

export interface Course {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  course_type: string;
  icon: string;
  accent: string;
  duration_hours: number;
  lesson_count: number;
  tags: string[];
  level: Level | null;
  enrolled: boolean;
  progress_percent: number;
  modules?: Module[];
}

export interface Vocabulary {
  id: number;
  simplified: string;
  traditional: string;
  pinyin: string;
  meanings: { en?: string; id?: string; [key: string]: string | undefined };
  hsk_level: number;
  category: string;
  part_of_speech: string;
  measure_word: string;
  synonyms: string[];
  antonyms: string[];
  collocations: string[];
  examples: { zh: string; en: string; pinyin?: string }[];
  audio_url: string;
  frequency_rank: number;
  review_state?: string | null;
  due_at?: string | null;
}

export interface Character {
  id: number;
  character: string;
  traditional: string;
  pinyin: string;
  meaning_en: string;
  meaning_id: string;
  radical: string;
  stroke_count: number;
  decomposition: string;
  etymology: string;
  hsk_level: number;
  examples: { zh: string; pinyin?: string; en: string }[];
  similar: string[];
}

export interface GrammarPoint {
  id: number;
  title: string;
  title_zh: string;
  level: number;
  structure: string;
  explanation: string;
  when_to_use: string;
  when_not_to_use: string;
  examples: { zh: string; en: string }[];
  common_mistakes: { wrong: string; right: string; why: string }[];
  comparison: string;
}

export interface ReadingPassage {
  id: number;
  title: string;
  title_zh: string;
  level: number;
  category: string;
  content_zh: string;
  content_pinyin: string;
  translation: string;
  questions: { prompt: string; options: string[]; answer: string; explanation: string }[];
}

export interface WritingPrompt {
  id: number;
  level: number;
  title: string;
  prompt: string;
  guidance: string;
  min_words: number;
  exam_type: string;
}

export interface ExamSummary {
  id: number;
  slug: string;
  title: string;
  exam_type: string;
  framework: string;
  level: number;
  description: string;
  duration_minutes: number;
  total_points: number;
  pass_score: number;
  sections: { name: string; question_count: number; points: number }[];
  question_count: number;
  latest_attempt?: { score: number; submitted_at: string; attempt_id: number } | null;
}

export interface Question {
  id: number;
  section: string;
  question_type: string;
  prompt: string;
  payload: any;
  points: number;
  sort_order: number;
}

export interface Exam extends ExamSummary {
  questions: Question[];
}

export interface AttemptAnswer {
  question_id: number;
  response: any;
  is_correct: boolean | null;
  points_awarded: number;
  flagged: boolean;
  time_spent_seconds: number;
  correct_answer?: any;
  explanation?: string;
  question_type?: string;
  section?: string;
}

export interface Attempt {
  id: number;
  exam_id: number;
  exam_title: string;
  exam_slug: string;
  status: string;
  started_at: string;
  submitted_at: string | null;
  score: number | null;
  section_scores: Record<string, any>;
  time_spent_seconds: number;
  total_points: number;
  pass_score: number;
  remaining_seconds: number | null;
  answers: AttemptAnswer[];
}

export interface ReviewItem {
  review_id: number | null;
  vocabulary: {
    id: number;
    simplified: string;
    traditional?: string;
    pinyin: string;
    meanings: Record<string, string>;
    examples: { zh: string; en: string }[];
    hsk_level: number;
    category: string;
  };
  state: string;
  stability: number;
  due_at: string;
  is_new: boolean;
}

export interface AiFeedback {
  grammar?: string;
  vocabulary?: string;
  tones?: string;
  next_step?: string;
  corrections?: { original: string; improved: string; reason: string }[];
  [key: string]: any;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  feedback?: AiFeedback | null;
  provider?: string;
  at?: string;
}

export interface Conversation {
  id: number;
  title: string;
  mode: string;
  level: number;
  updated_at: string;
  preview: string;
  message_count: number;
  messages?: ChatMessage[];
}

export interface DashboardData {
  user: User;
  level_name: string;
  stats: {
    xp: number;
    streak: number;
    lessons_completed: number;
    vocabulary_tracked: number;
    vocabulary_mastered: number;
    exams_taken: number;
    average_exam_score: number;
    leaderboard_rank: number;
    exam_readiness: number;
  };
  daily_goal: { target_minutes: number; minutes_today: number; percent: number };
  weekly: { date: string; label: string; minutes: number; xp: number }[];
  continue_learning: {
    course_id: number;
    course_slug: string;
    course_title: string;
    course_progress: number;
    lesson_id: number;
    lesson_title: string;
    lesson_duration: number;
    lesson_progress: number;
    status: string;
  } | null;
  due_reviews: number;
  achievements: Achievement[];
  recent_achievements: Achievement[];
  exam_date: string | null;
  days_to_exam: number | null;
  announcements: { id: number; title: string; body: string; created_at: string }[];
  challenge: {
    date: string;
    title: string;
    description: string;
    xp_reward: number;
    target_reviews: number;
    due_reviews: number;
    focus_word: { id: number; simplified: string; pinyin: string; meaning: string; example: string } | null;
  };
}

export interface Achievement {
  id: number;
  code: string;
  title: string;
  description: string;
  icon: string;
  xp_reward: number;
  criteria: any;
  earned: boolean;
  earned_at: string | null;
}

export interface Analytics {
  weekly: { date: string; label: string; minutes: number; xp: number }[];
  total_minutes_week: number;
  lessons_completed: number;
  lesson_types: { type: string; completed: number; minutes: number }[];
  exam_sections: { section: string; score: number }[];
  exam_timeline: { id: number; title: string; score: number; date: string }[];
  vocabulary: { tracked: number; mastered: number; due: number; retention: number };
}

export interface PronunciationCurriculum {
  initials: { sound: string; example: string; hanzi: string; note: string }[];
  finals: { sound: string; type: string }[];
  tone_pairs: { pair: string; hanzi: string; meaning: string; pattern: string }[];
  minimal_pairs: { a: string; b: string; pinyin_a: string; pinyin_b: string; focus: string }[];
  tones: { tone: number; name: string; mark: string; example: string; meaning: string; hanzi: string }[];
  disclaimer: string;
}

export interface PronunciationScore {
  overall: number;
  character_accuracy: number;
  completeness: number;
  fluency: number;
  tone_accuracy: number | null;
  transcript: string;
  feedback: string[];
  method: string;
  disclaimer?: string;
}