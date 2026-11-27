import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL || 'https://lgfmkpxijjikdifebohm.supabase.co';
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_HzAv5jK5Zf0jt4fBA_JhNg_2-cnP14T';

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export type UserRole = 'student' | 'teacher';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  student_group: string;
  role: UserRole;
  created_at?: string;
}

export interface QuizAnswerRecord {
  id?: number;
  user_id: string;
  lecture_id: string;
  question_id: string;
  selected_option: number;
  is_correct: boolean;
  updated_at?: string;
}

export interface TeacherMessageRecord {
  id: number;
  student_id: string;
  lecture_id: string | null;
  subject: string;
  body: string;
  teacher_reply: string | null;
  replied_at: string | null;
  is_read: boolean;
  created_at: string;
}

import type { QuizQuestion } from '../types/textbook';

export interface StudentGroupRecord {
  id: number;
  name: string;
  created_at?: string;
}

export interface LectureOverrideRecord {
  lecture_id: string;
  title: string;
  subtitle: string;
  rich_html: string;
  custom_quiz: QuizQuestion[] | null;
  updated_by?: string | null;
  updated_at?: string;
}
