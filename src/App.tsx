import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  GraduationCap,
  HelpCircle,
  Home,
  Lightbulb,
  Menu,
  RefreshCw,
  Search,
  Sliders,
  Sparkles,
  AlertTriangle,
  X,
  LogIn,
  LogOut,
  BarChart3,
  Cloud,
  ShieldCheck,
  User as UserIcon,
  Pencil,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { LECTURES as BASE_LECTURES, SECTIONS } from './data';
import { Lecture } from './types/textbook';
import { MathRender, RichText } from './components/MathBlock';
import { SimulationHost } from './simulations/SimulationHost';
import { QuizPanel } from './components/QuizPanel';
import { AuthModal, AuthModalMode } from './components/AuthModal';
import { TeacherDashboard } from './components/TeacherDashboard';
import { ProfilePage } from './components/ProfilePage';
import { LectureEditor } from './components/LectureEditor';
import { RichLectureRenderer } from './components/RichLectureRenderer';
import { supabase, UserProfile, LectureOverrideRecord } from './lib/supabase';

const STORAGE_KEY = 'nn-textbook-quiz-v1';

export default function App() {
  const [view, setView] = useState<'overview' | 'lecture' | 'teacher' | 'profile'>('overview');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editingLecture, setEditingLecture] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, LectureOverrideRecord>>({});
  const [search, setSearch] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');

  // Supabase Auth state
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (SECTIONS[0]) initial[SECTIONS[0].id] = true;
    return initial;
  });

  const fetchOverrides = useCallback(async () => {
    try {
      const { data, error } = await supabase.from('lecture_overrides').select('*');
      if (error) {
        setSyncError('Не вдалося завантажити оновлення лекцій. Відображається базова версія.');
        return;
      }
      if (data) {
        const map: Record<string, LectureOverrideRecord> = {};
        for (const row of data as LectureOverrideRecord[]) {
          map[row.lecture_id] = row;
        }
        setOverrides(map);
      }
    } catch {
      setSyncError('Не вдалося завантажити оновлення лекцій. Перевірте підключення до інтернету.');
    }
  }, []);

  useEffect(() => {
    fetchOverrides();
  }, [fetchOverrides]);

  const LECTURES: Lecture[] = useMemo(() => {
    return BASE_LECTURES.map((lec) => {
      const ov = overrides[lec.id];
      if (!ov) return lec;
      return {
        ...lec,
        title: ov.title || lec.title,
        subtitle: ov.subtitle ?? lec.subtitle,
        quiz: ov.custom_quiz && ov.custom_quiz.length > 0 ? ov.custom_quiz : lec.quiz,
      };
    });
  }, [overrides]);

  const QUESTION_META = useMemo(() => {
    const map: Record<string, { lectureId: string; correctIndex: number }> = {};
    for (const lec of LECTURES) {
      for (const q of lec.quiz) {
        map[q.id] = { lectureId: lec.id, correctIndex: q.correctIndex };
      }
    }
    return map;
  }, [LECTURES]);

  const [answers, setAnswers] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
    } catch {
      // ignore storage quota errors
    }
  }, [answers]);

  const loadUserProfileAndAnswers = useCallback(async (authUser: User) => {
    setSyncStatus('syncing');
    setSyncError(null);
    const meta = authUser.user_metadata || {};
    const fallbackProfile: UserProfile = {
      id: authUser.id,
      email: authUser.email || '',
      full_name: (meta.full_name as string) || authUser.email?.split('@')[0] || 'Користувач',
      student_group: (meta.student_group as string) || '',
      role: 'student', // Teacher role is granted ONLY from public.profiles in DB
    };

    try {
      const { data: profData, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      if (profErr) throw profErr;

      if (profData) {
        setProfile(profData as UserProfile);
      } else {
        setProfile(fallbackProfile);
        const { error: upsertProfErr } = await supabase.from('profiles').upsert(fallbackProfile);
        if (upsertProfErr) throw upsertProfErr;
      }

      // Fetch cloud answers
      const { data: cloudAns, error: ansErr } = await supabase
        .from('quiz_answers')
        .select('question_id, selected_option')
        .eq('user_id', authUser.id);

      if (ansErr) throw ansErr;

      const merged: Record<string, number> = {};
      if (cloudAns) {
        for (const row of cloudAns) {
          merged[row.question_id] = row.selected_option;
        }
      }

      // Merge any local guest answers that aren't in cloud yet
      const localRaw = localStorage.getItem(STORAGE_KEY);
      const localAns: Record<string, number> = localRaw ? JSON.parse(localRaw) : {};
      const toUpload: {
        user_id: string;
        lecture_id: string;
        question_id: string;
        selected_option: number;
        is_correct: boolean;
      }[] = [];

      for (const [qId, optIdx] of Object.entries(localAns)) {
        if (merged[qId] === undefined && QUESTION_META[qId]) {
          merged[qId] = optIdx;
          toUpload.push({
            user_id: authUser.id,
            lecture_id: QUESTION_META[qId].lectureId,
            question_id: qId,
            selected_option: optIdx,
            is_correct: optIdx === QUESTION_META[qId].correctIndex,
          });
        }
      }

      if (toUpload.length > 0) {
        const { error: uploadErr } = await supabase
          .from('quiz_answers')
          .upsert(toUpload, { onConflict: 'user_id,question_id' });
        if (uploadErr) throw uploadErr;
      }

      setAnswers(merged);
      setSyncStatus('synced');
      setSyncError(null);
    } catch {
      setProfile((prev) => prev ?? fallbackProfile);
      setSyncStatus('error');
      setSyncError('Не вдалося синхронізувати прогрес із хмарою. Відповіді збережено локально.');
    }
  }, [QUESTION_META]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user);
        loadUserProfileAndAnswers(session.user);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setAuthModalMode('reset');
        setAuthModalOpen(true);
      }
      if (session?.user) {
        setUser(session.user);
        loadUserProfileAndAnswers(session.user);
      } else {
        setUser(null);
        setProfile(null);
        setSyncStatus('idle');
        if (view === 'teacher' || view === 'profile') setView('overview');
      }
    });

    return () => subscription.unsubscribe();
  }, [loadUserProfileAndAnswers]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setSyncStatus('idle');
    if (view === 'teacher' || view === 'profile') setView('overview');
  };

  const activeLecture: Lecture | null = useMemo(
    () => LECTURES.find((l) => l.id === activeId) ?? null,
    [LECTURES, activeId]
  );

  const activeIndex = activeLecture ? LECTURES.findIndex((l) => l.id === activeLecture.id) : -1;

  const getLectureStats = (lec: Lecture) => {
    const total = lec.quiz.length;
    const answered = lec.quiz.filter((q) => answers[q.id] !== undefined).length;
    const correct = lec.quiz.filter((q) => answers[q.id] === q.correctIndex).length;
    return { total, answered, correct, mastered: correct === total && total > 0 };
  };

  const globalStats = useMemo(() => {
    let totalQ = 0;
    let correctQ = 0;
    let masteredLectures = 0;
    for (const l of LECTURES) {
      const s = getLectureStats(l);
      totalQ += s.total;
      correctQ += s.correct;
      if (s.mastered) masteredLectures++;
    }
    return { totalQ, correctQ, masteredLectures, pct: totalQ ? Math.round((correctQ / totalQ) * 100) : 0 };
  }, [LECTURES, answers]);

  const filteredLectures = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return LECTURES;
    return LECTURES.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.subtitle.toLowerCase().includes(q) ||
        l.keyTerms.some((t) => t.term.toLowerCase().includes(q))
    );
  }, [LECTURES, search]);

  const openOverview = () => {
    setView('overview');
    setActiveId(null);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openTeacher = () => {
    setView('teacher');
    setActiveId(null);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openProfile = () => {
    setView('profile');
    setActiveId(null);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectLecture = (id: string) => {
    const target = LECTURES.find((l) => l.id === id);
    if (target) {
      setExpandedSections((prev) => ({ ...prev, [target.sectionId]: true }));
    }
    setActiveId(id);
    setView('lecture');
    setEditingLecture(false);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }));
  };

  const handleRetrySync = async () => {
    setSyncError(null);
    await fetchOverrides();
    if (user) {
      await loadUserProfileAndAnswers(user);
    }
  };

  const handleAnswer = async (qId: string, optIdx: number) => {
    setAnswers((prev) => ({ ...prev, [qId]: optIdx }));

    if (user && QUESTION_META[qId]) {
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const { error } = await supabase.from('quiz_answers').upsert(
          {
            user_id: user.id,
            lecture_id: QUESTION_META[qId].lectureId,
            question_id: qId,
            selected_option: optIdx,
            is_correct: optIdx === QUESTION_META[qId].correctIndex,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,question_id' }
        );
        if (error) throw error;
        setSyncStatus('synced');
      } catch {
        setSyncStatus('error');
        setSyncError('Не вдалося зберегти відповідь у хмарі. Вона збережена локально — спробуйте повторити синхронізацію.');
      }
    }
  };

  const handleResetLectureQuiz = async (lec: Lecture) => {
    setAnswers((prev) => {
      const next = { ...prev };
      for (const q of lec.quiz) delete next[q.id];
      return next;
    });

    if (user) {
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const { error } = await supabase
          .from('quiz_answers')
          .delete()
          .eq('user_id', user.id)
          .eq('lecture_id', lec.id);
        if (error) throw error;
        setSyncStatus('synced');
      } catch {
        setSyncStatus('error');
        setSyncError('Не вдалося скинути відповіді у хмарі. Спробуйте повторити синхронізацію.');
      }
    }
  };

  const isTeacher = profile?.role === 'teacher';

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen((v) => !v)}
              className="lg:hidden rounded-lg p-2 text-stone-600 hover:bg-stone-100 cursor-pointer"
              aria-label="Меню"
            >
              {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <button
              onClick={openOverview}
              className="flex items-center gap-2.5 text-left cursor-pointer group"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm group-hover:bg-indigo-700 transition">
                <Brain className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold tracking-tight text-stone-900 leading-tight">
                  Нейронні мережі
                </div>
                <div className="text-[11px] text-stone-500">
                  Інтерактивний підручник • 20 лекцій
                </div>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {/* Progress pill */}
            <div className="hidden md:flex items-center gap-2.5 pr-2 border-r border-stone-200">
              <div className="text-right">
                <div
                  className="text-[11px] font-medium text-stone-600 flex items-center justify-end gap-1"
                  aria-live="polite"
                >
                  {user && syncStatus === 'syncing' && (
                    <>
                      <Cloud className="h-3.5 w-3.5 text-amber-600 animate-pulse" aria-hidden="true" />
                      <span className="text-amber-700">Синхронізація...</span>
                    </>
                  )}
                  {user && syncStatus === 'error' && (
                    <button
                      type="button"
                      onClick={handleRetrySync}
                      className="inline-flex items-center gap-1 font-semibold text-rose-700 hover:underline cursor-pointer"
                    >
                      <AlertTriangle className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                      <span>Помилка синхронізації</span>
                    </button>
                  )}
                  {user && syncStatus === 'synced' && (
                    <>
                      <Cloud className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      <span className="text-emerald-700">Збережено</span>
                    </>
                  )}
                  {(!user || syncStatus === 'idle') && <span>Прогрес</span>}
                </div>
                <div className="text-xs font-semibold text-stone-800">
                  {globalStats.correctQ}/{globalStats.totalQ} ({globalStats.pct}%)
                </div>
              </div>
              <div className="w-20 h-2 rounded-full bg-stone-200 overflow-hidden" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                  style={{ width: `${globalStats.pct}%` }}
                />
              </div>
            </div>

            {/* Auth Controls */}
            {user && profile ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={openProfile}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition cursor-pointer ${
                    view === 'profile'
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-900'
                      : 'border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-800'
                  }`}
                  aria-label="Мій профіль"
                >
                  {isTeacher ? (
                    <ShieldCheck className="h-4 w-4 text-indigo-600 shrink-0" aria-hidden="true" />
                  ) : (
                    <UserIcon className="h-4 w-4 text-stone-600 shrink-0" aria-hidden="true" />
                  )}
                  <span className="text-xs font-semibold sm:hidden">Профіль</span>
                  <div className="leading-tight hidden sm:block">
                    <div className="text-xs font-semibold text-stone-900 max-w-[140px] truncate">
                      {profile.full_name}
                    </div>
                    <div className="text-[11px] text-stone-600">
                      {isTeacher ? 'Викладач' : `Студент${profile.student_group ? ` • ${profile.student_group}` : ''}`}
                    </div>
                  </div>
                </button>
                <button
                  onClick={handleSignOut}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100 cursor-pointer"
                  aria-label="Вийти з облікового запису"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Вийти</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 transition cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Увійти
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        {/* Sidebar */}
        <aside
          className={`fixed inset-y-15 left-0 z-20 w-80 shrink-0 border-r border-stone-200/90 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full'
          }`}
        >
          <div className="flex h-full flex-col">
            <div className="p-3.5 border-b border-stone-100 space-y-2">
              <button
                onClick={openOverview}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition cursor-pointer ${
                  view === 'overview'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                Огляд курсу
              </button>

              {isTeacher && (
                <button
                  onClick={openTeacher}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition cursor-pointer ${
                    view === 'teacher'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <BarChart3 className="h-4 w-4" aria-hidden="true" />
                  Панель викладача
                </button>
              )}

              <div className="relative pt-1">
                <Search className="pointer-events-none absolute left-3 top-3.5 h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Пошук теми або терміна..."
                  aria-label="Пошук теми або терміна"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-8.5 pr-8 text-xs text-stone-800 placeholder:text-stone-500 focus:border-indigo-400 focus:bg-white focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Очистити пошук"
                    className="absolute right-2 top-2.5 rounded-md p-1 text-stone-500 hover:bg-stone-200 hover:text-stone-800 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-3" aria-label="Навігація по лекціях">
              {filteredLectures.length === 0 ? (
                <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 text-center space-y-2.5">
                  <p className="text-xs text-stone-600">
                    За запитом «<span className="font-semibold text-stone-800">{search}</span>» нічого не знайдено.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    Скинути пошук
                  </button>
                </div>
              ) : (
                SECTIONS.map((sec) => {
                  const secLecs = filteredLectures.filter((l) => l.sectionId === sec.id);
                  if (secLecs.length === 0) return null;
                  const isSearching = search.trim().length > 0;
                  const isSectionExpanded = isSearching || Boolean(expandedSections[sec.id]);
                  return (
                    <div key={sec.id} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => toggleSection(sec.id)}
                        aria-expanded={isSectionExpanded}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-bold uppercase tracking-wider text-stone-600 hover:bg-stone-100 transition cursor-pointer"
                      >
                        <span className="truncate">
                          Розділ {sec.number} • {sec.shortTitle}
                        </span>
                        {isSectionExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-stone-500" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-stone-500" aria-hidden="true" />
                        )}
                      </button>
                      {isSectionExpanded &&
                        secLecs.map((lec) => {
                          const stats = getLectureStats(lec);
                          const isActive = view === 'lecture' && activeId === lec.id;
                          return (
                            <button
                              key={lec.id}
                              onClick={() => selectLecture(lec.id)}
                              className={`group flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                                isActive
                                  ? 'bg-indigo-600 text-white shadow-sm'
                                  : 'text-stone-700 hover:bg-stone-100'
                              }`}
                            >
                              <span
                                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-bold ${
                                  isActive
                                    ? 'bg-white/20 text-white'
                                    : stats.mastered
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-stone-100 text-stone-600'
                                }`}
                              >
                                {stats.mastered && !isActive ? '✓' : lec.number}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-medium leading-snug line-clamp-2">
                                  {lec.title}
                                </div>
                              </div>
                              {stats.answered > 0 && (
                                <span
                                  className={`shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                    isActive
                                      ? 'bg-white/20 text-white'
                                      : stats.mastered
                                      ? 'bg-emerald-50 text-emerald-800'
                                      : 'bg-stone-100 text-stone-700'
                                  }`}
                                >
                                  {stats.correct}/{stats.total}
                                </span>
                              )}
                            </button>
                          );
                        })}
                    </div>
                  );
                })
              )}
            </nav>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 px-4 py-7 sm:px-8 lg:px-12">
          {syncError && (
            <div
              role="alert"
              className="mx-auto mb-5 flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <span>{syncError}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRetrySync}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 transition cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Повторити
                </button>
                <button
                  type="button"
                  onClick={() => setSyncError(null)}
                  aria-label="Закрити повідомлення про помилку"
                  className="rounded-lg p-1.5 text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
          {view === 'teacher' && isTeacher ? (
            <TeacherDashboard lectures={LECTURES} />
          ) : view === 'profile' && user && profile ? (
            <ProfilePage
              profile={profile}
              globalStats={globalStats}
              onProfileUpdated={(updated) => setProfile(updated)}
              onOpenTeacherDashboard={isTeacher ? openTeacher : undefined}
            />
          ) : view === 'lecture' && activeLecture && editingLecture && isTeacher && user ? (
            <LectureEditor
              lecture={activeLecture}
              existingRichHtml={overrides[activeLecture.id]?.rich_html ?? null}
              hasOverride={Boolean(overrides[activeLecture.id])}
              userId={user.id}
              onSaved={fetchOverrides}
              onClose={() => setEditingLecture(false)}
            />
          ) : view === 'overview' || !activeLecture ? (
            /* ================= COURSE OVERVIEW ================= */
            <div className="mx-auto max-w-4xl space-y-8">
              {!user && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-5 py-3.5">
                  <div className="text-xs text-indigo-950">
                    <strong>Гостьовий режим:</strong> увійдіть як студент, щоб ваші відповіді на тести автоматично зберігалися у хмарі та передавалися викладачу.
                  </div>
                  <button
                    onClick={() => setAuthModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer shrink-0"
                  >
                    <LogIn className="h-3.5 w-3.5" /> Увійти / Реєстрація
                  </button>
                </div>
              )}

              <div className="rounded-3xl border border-stone-200/90 bg-white p-7 sm:p-9 shadow-sm relative overflow-hidden">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200/80 px-3 py-1 text-xs font-semibold text-indigo-700 mb-4">
                  <GraduationCap className="h-3.5 w-3.5" />
                  Курс «Нейронні мережі» (Moodle #19234)
                </div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-stone-900">
                  Інтерактивний підручник з нейронних мереж
                </h1>
                <p className="mt-3 text-sm sm:text-base text-stone-600 leading-relaxed max-w-2xl">
                  Конспект усіх 20 лекцій курсу за матеріалами Moodle. У кожному розділі є теорія з формулами, інтерактивна симуляція в браузері та чотири контрольні питання для самоперевірки.
                </p>

                <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { icon: BookOpen, label: 'Лекцій у курсі', value: '20' },
                    { icon: Sliders, label: 'Симуляцій', value: '20' },
                    { icon: HelpCircle, label: 'Тестових питань', value: String(globalStats.totalQ) },
                    { icon: CheckCircle2, label: 'Опановано лекцій', value: `${globalStats.masteredLectures}/20` },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-2xl border border-stone-200/80 bg-stone-50/70 p-3.5">
                      <stat.icon className="h-4 w-4 text-indigo-600 mb-1.5" />
                      <div className="font-mono text-xl font-bold text-stone-900">{stat.value}</div>
                      <div className="text-[11px] text-stone-500">{stat.label}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    onClick={() => selectLecture(LECTURES[0].id)}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    Почати з Лекції 1
                  </button>
                </div>
              </div>

              <div className="space-y-6">
                {SECTIONS.map((sec) => {
                  const secLecs = LECTURES.filter((l) => l.sectionId === sec.id);
                  return (
                    <section key={sec.id} className="space-y-3">
                      <h2 className="text-lg font-bold text-stone-900">{sec.title}</h2>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {secLecs.map((lec) => {
                          const stats = getLectureStats(lec);
                          return (
                            <button
                              key={lec.id}
                              onClick={() => selectLecture(lec.id)}
                              className="group flex flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-4 text-left shadow-xs hover:border-indigo-300 hover:shadow-md transition cursor-pointer"
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                  <span className="font-mono text-[11px] font-bold text-indigo-600">
                                    ЛЕКЦІЯ {lec.number}
                                  </span>
                                  {stats.mastered ? (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                                      <CheckCircle2 className="h-3 w-3" /> Пройдено
                                    </span>
                                  ) : (
                                    <span className="text-[11px] text-stone-600">
                                      {lec.readingMinutes} хв
                                    </span>
                                  )}
                                </div>
                                <div className="text-sm font-semibold text-stone-900 group-hover:text-indigo-700 transition">
                                  {lec.title}
                                </div>
                                <p className="mt-1 text-xs text-stone-600 line-clamp-2">
                                  {lec.subtitle}
                                </p>
                              </div>
                              <div className="mt-3 pt-2.5 border-t border-stone-100 flex items-center justify-between text-[11px] text-stone-600">
                                <span className="inline-flex items-center gap-1 text-indigo-600 font-medium">
                                  <Sliders className="h-3 w-3" aria-hidden="true" /> Симуляція + {lec.quiz.length} тести
                                </span>
                                <ChevronRight className="h-3.5 w-3.5 text-stone-500 group-hover:translate-x-0.5 transition" aria-hidden="true" />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          ) : (
            /* ================= LECTURE VIEW ================= */
            <article className="mx-auto max-w-4xl space-y-8 pb-16">
              {/* Header */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                  <span className="rounded-full bg-indigo-50 border border-indigo-200/80 px-2.5 py-0.5 font-mono font-semibold text-indigo-700">
                    Лекція {activeLecture.number} / {LECTURES.length}
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5" />
                    {activeLecture.sourceFile}
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />~{activeLecture.readingMinutes} хв
                  </span>
                </div>

                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-stone-900 leading-tight">
                  {activeLecture.title}
                </h1>
                <p className="text-base text-stone-600 leading-relaxed">
                  {activeLecture.subtitle}
                </p>

                {/* Quick Jump + Teacher Edit button */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-2">
                    <a href="#theory" className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 transition">
                      1. Теорія та формули
                    </a>
                    <a href="#simulation" className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition">
                      2. Інтерактивна симуляція
                    </a>
                    <a href="#quiz" className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 transition">
                      3. Самоперевірка ({activeLecture.quiz.length})
                    </a>
                  </div>
                  {isTeacher && (
                    <button
                      onClick={() => setEditingLecture(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 shadow-xs transition cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Редагувати лекцію
                    </button>
                  )}
                </div>
              </div>

              {/* Learning Objectives & Key Terms */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                    Що ви опануєте
                  </div>
                  <ul className="space-y-1.5 text-xs text-stone-700 leading-relaxed">
                    {activeLecture.objectives.map((obj, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 mt-0.5" />
                        <span>{obj}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    Ключові терміни
                  </div>
                  <dl className="space-y-2 text-xs">
                    {activeLecture.keyTerms.map((kt, i) => (
                      <div key={i}>
                        <dt className="font-semibold text-stone-900">{kt.term}</dt>
                        <dd className="text-stone-600 leading-relaxed">{kt.def}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>

              {/* Theory Content Blocks (or Teacher's Rich HTML Override) */}
              <div id="theory" className="scroll-mt-20 space-y-6">
                {overrides[activeLecture.id]?.rich_html ? (
                  <RichLectureRenderer html={overrides[activeLecture.id].rich_html} />
                ) : (
                  activeLecture.blocks.map((block, bIdx) => (
                  <section
                    key={bIdx}
                    className="rounded-2xl border border-stone-200/90 bg-white p-6 sm:p-7 shadow-xs space-y-4"
                  >
                    <h2 className="text-xl font-bold text-stone-900">{block.heading}</h2>

                    {block.paragraphs.map((p, pIdx) => (
                      <p key={pIdx} className="text-sm text-stone-700 leading-7">
                        <RichText text={p} />
                      </p>
                    ))}

                    {block.formulas && (
                      <div className="space-y-3 pt-1">
                        {block.formulas.map((f, fIdx) => (
                          <div
                            key={fIdx}
                            className="rounded-xl border border-stone-200/80 bg-stone-50/80 px-5 py-3.5"
                          >
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 mb-1">
                              {f.label}
                            </div>
                            <MathRender latex={f.latex} display />
                            {f.explanation && (
                              <div className="mt-1 text-xs text-stone-500">{f.explanation}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {block.bullets && (
                      <ul className="space-y-2 pl-1 text-sm text-stone-700">
                        {block.bullets.map((b, i) => (
                          <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                            <span><RichText text={b} /></span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {block.table && (
                      <div className="overflow-x-auto rounded-xl border border-stone-200">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-stone-50 text-stone-700 border-b border-stone-200">
                            <tr>
                              {block.table.headers.map((h, i) => (
                                <th key={i} className="px-4 py-2.5 font-semibold">{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100">
                            {block.table.rows.map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-stone-50/60">
                                {row.map((cell, cIdx) => (
                                  <td key={cIdx} className={`px-4 py-2.5 ${cIdx === 0 ? 'font-medium text-stone-900' : 'text-stone-600'}`}>
                                    <RichText text={cell} />
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {block.callout && (
                      <div
                        className={`rounded-xl border p-4 flex items-start gap-3 text-xs leading-relaxed ${
                          block.callout.type === 'warning'
                            ? 'bg-amber-50/80 border-amber-200 text-amber-950'
                            : block.callout.type === 'example'
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                            : 'bg-indigo-50/70 border-indigo-200 text-indigo-950'
                        }`}
                      >
                        {block.callout.type === 'warning' ? (
                          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                        ) : (
                          <Lightbulb className="h-4 w-4 shrink-0 mt-0.5 text-indigo-600" />
                        )}
                        <div>
                          <div className="font-semibold mb-0.5">{block.callout.title}</div>
                          <div><RichText text={block.callout.text} /></div>
                        </div>
                      </div>
                    )}
                  </section>
                )))}
              </div>

              {/* Interactive Simulation */}
              <div id="simulation" className="scroll-mt-20">
                <SimulationHost
                  id={activeLecture.simulationId}
                  title={activeLecture.simulationTitle}
                  hint={activeLecture.simulationHint}
                />
              </div>

              {/* Self-Check Quiz */}
              <div id="quiz" className="scroll-mt-20 space-y-2">
                {!user && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-4 py-2.5 text-xs text-indigo-900">
                    <span>Увійдіть як студент, щоб результати цього тесту збереглися для викладача.</span>
                    <button
                      onClick={() => setAuthModalOpen(true)}
                      className="font-semibold text-indigo-700 underline cursor-pointer shrink-0"
                    >
                      Увійти
                    </button>
                  </div>
                )}
                <QuizPanel
                  lectureId={activeLecture.id}
                  questions={activeLecture.quiz}
                  savedAnswers={answers}
                  onAnswer={handleAnswer}
                  onReset={() => handleResetLectureQuiz(activeLecture)}
                />
              </div>

              {/* Prev / Next Navigation */}
              <div className="flex items-center justify-between gap-4 pt-4 border-t border-stone-200">
                {activeIndex > 0 ? (
                  <button
                    onClick={() => selectLecture(LECTURES[activeIndex - 1].id)}
                    className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-left hover:border-indigo-300 transition cursor-pointer max-w-[46%]"
                  >
                    <ChevronLeft className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold uppercase text-stone-600">Попередня</div>
                      <div className="text-xs font-semibold text-stone-800 truncate">
                        {LECTURES[activeIndex - 1].number}. {LECTURES[activeIndex - 1].title}
                      </div>
                    </div>
                  </button>
                ) : (
                  <div />
                )}

                {activeIndex < LECTURES.length - 1 ? (
                  <button
                    onClick={() => selectLecture(LECTURES[activeIndex + 1].id)}
                    className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-right text-white hover:bg-indigo-700 transition cursor-pointer max-w-[46%]"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase text-indigo-200">Наступна</div>
                      <div className="text-xs font-semibold truncate">
                        {LECTURES[activeIndex + 1].number}. {LECTURES[activeIndex + 1].title}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0" />
                  </button>
                ) : (
                  <button
                    onClick={openOverview}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-xs font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
                  >
                    <GraduationCap className="h-4 w-4" /> До огляду курсу
                  </button>
                )}
              </div>
            </article>
          )}
        </main>
      </div>

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthModalMode('login');
        }}
        onAuthenticated={() => {
          supabase.auth.getUser().then(({ data: { user: u } }) => {
            if (u) {
              setUser(u);
              loadUserProfileAndAnswers(u);
            }
          });
        }}
      />
    </div>
  );
}
