import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Download,
  Search,
  ChevronDown,
  ChevronRight,
  BarChart3,
  Award,
  AlertTriangle,
  BookOpen,
  MessageSquare,
  Send,
  Clock,
  Trash2,
  FolderPlus,
  X,
} from 'lucide-react';
import {
  supabase,
  UserProfile,
  QuizAnswerRecord,
  TeacherMessageRecord,
  StudentGroupRecord,
} from '../lib/supabase';
import { LECTURES as DEFAULT_LECTURES } from '../data';
import { Lecture } from '../types/textbook';
import { RichText } from './MathBlock';

interface TeacherDashboardProps {
  lectures?: Lecture[];
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  lectures: LECTURES = DEFAULT_LECTURES,
}) => {
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [answers, setAnswers] = useState<QuizAnswerRecord[]>([]);
  const [messages, setMessages] = useState<TeacherMessageRecord[]>([]);
  const [managedGroups, setManagedGroups] = useState<StudentGroupRecord[]>([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [replyErrors, setReplyErrors] = useState<Record<number, string>>({});
  const [sendingReplyId, setSendingReplyId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [tab, setTab] = useState<'students' | 'lectures' | 'messages'>('students');
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [lectureFilter, setLectureFilter] = useState('ALL');
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);

  const fetchAll = async () => {
    setLoading(true);
    setDbError(null);
    try {
      const [pRes, aRes, mRes, gRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('*')
          .eq('role', 'student')
          .order('full_name', { ascending: true }),
        supabase.from('quiz_answers').select('*'),
        supabase
          .from('teacher_messages')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('student_groups')
          .select('*')
          .order('name', { ascending: true }),
      ]);
      if (pRes.error) throw pRes.error;
      if (aRes.error) throw aRes.error;
      setProfiles((pRes.data as UserProfile[]) || []);
      setAnswers((aRes.data as QuizAnswerRecord[]) || []);
      if (!mRes.error && mRes.data) {
        setMessages(mRes.data as TeacherMessageRecord[]);
      }
      if (!gRes.error && gRes.data) {
        setManagedGroups(gRes.data as StudentGroupRecord[]);
      }
    } catch (err: unknown) {
      setDbError(
        err instanceof Error
          ? err.message
          : 'Не вдалося завантажити дані. Переконайтеся, що SQL-схема виконана в Supabase.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const totalQuestions = useMemo(
    () => LECTURES.reduce((s, l) => s + l.quiz.length, 0),
    []
  );

  const groups = useMemo(() => {
    const set = new Set<string>();
    for (const g of managedGroups) if (g.name) set.add(g.name);
    for (const p of profiles) if (p.student_group) set.add(p.student_group);
    return Array.from(set).sort();
  }, [profiles, managedGroups]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newGroupName.trim();
    if (!name) return;
    setActionError(null);
    setCreatingGroup(true);
    try {
      const { data, error } = await supabase
        .from('student_groups')
        .insert({ name })
        .select()
        .single();
      if (error) throw error;
      if (data) {
        setManagedGroups((prev) => [...prev, data as StudentGroupRecord].sort((a, b) => a.name.localeCompare(b.name)));
      }
      setNewGroupName('');
    } catch (err: unknown) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Не вдалося створити групу. Переконайтеся, що таблиця student_groups створена в Supabase.'
      );
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleDeleteGroup = async (groupName: string) => {
    setActionError(null);
    const { error } = await supabase.from('student_groups').delete().eq('name', groupName);
    if (error) {
      setActionError(error.message);
      return;
    }
    setManagedGroups((prev) => prev.filter((g) => g.name !== groupName));
    if (groupFilter === groupName) setGroupFilter('ALL');
  };

  const handleDeleteStudent = async (studentId: string) => {
    setActionError(null);
    setDeletingId(studentId);
    try {
      const { error } = await supabase.rpc('delete_student', { target_user_id: studentId });
      if (error) throw error;
      setProfiles((prev) => prev.filter((p) => p.id !== studentId));
      setAnswers((prev) => prev.filter((a) => a.user_id !== studentId));
      setMessages((prev) => prev.filter((m) => m.student_id !== studentId));
      setConfirmDeleteId(null);
      if (expandedUserId === studentId) setExpandedUserId(null);
    } catch (err: unknown) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Не вдалося видалити студента. Переконайтеся, що функція delete_student додана в Supabase.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const answersByUser = useMemo(() => {
    const map: Record<string, QuizAnswerRecord[]> = {};
    for (const a of answers) {
      if (lectureFilter !== 'ALL' && a.lecture_id !== lectureFilter) continue;
      if (!map[a.user_id]) map[a.user_id] = [];
      map[a.user_id].push(a);
    }
    return map;
  }, [answers, lectureFilter]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles.filter((p) => {
      if (groupFilter !== 'ALL' && p.student_group !== groupFilter) return false;
      if (!q) return true;
      return (
        p.full_name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.student_group.toLowerCase().includes(q)
      );
    });
  }, [profiles, search, groupFilter]);

  const kpis = useMemo(() => {
    const studentIds = new Set(profiles.map((p) => p.id));
    const studentAnswers = answers.filter((a) => studentIds.has(a.user_id));
    const activeStudents = new Set(studentAnswers.map((a) => a.user_id)).size;
    const correctTotal = studentAnswers.filter((a) => a.is_correct).length;
    const avgAccuracy = studentAnswers.length
      ? Math.round((correctTotal / studentAnswers.length) * 100)
      : 0;
    return {
      totalStudents: profiles.length,
      activeStudents,
      totalAnswers: studentAnswers.length,
      avgAccuracy,
    };
  }, [profiles, answers]);

  const lectureStats = useMemo(() => {
    const studentIds = new Set(profiles.map((p) => p.id));
    return LECTURES.map((lec) => {
      const lecAns = answers.filter(
        (a) => a.lecture_id === lec.id && studentIds.has(a.user_id)
      );
      const uniqueStudents = new Set(lecAns.map((a) => a.user_id)).size;
      const correct = lecAns.filter((a) => a.is_correct).length;
      const acc = lecAns.length ? Math.round((correct / lecAns.length) * 100) : null;

      // Find hardest question
      let hardestQ: { text: string; errRate: number } | null = null;
      for (const q of lec.quiz) {
        const qAns = lecAns.filter((a) => a.question_id === q.id);
        if (qAns.length === 0) continue;
        const wrong = qAns.filter((a) => !a.is_correct).length;
        const errRate = Math.round((wrong / qAns.length) * 100);
        if (!hardestQ || errRate > hardestQ.errRate) {
          hardestQ = { text: q.question, errRate };
        }
      }
      return { lec, uniqueStudents, totalAttempts: lecAns.length, acc, hardestQ };
    });
  }, [profiles, answers]);

  const exportCsv = () => {
    const headers = [
      'ПІБ',
      'Група',
      'Email',
      'Відповідей',
      'Правильних',
      'Точність (%)',
      ...LECTURES.map((l) => `Л${l.number}`),
    ];
    const rows = filteredStudents.map((st) => {
      const stAll = answers.filter((a) => a.user_id === st.id);
      const cor = stAll.filter((a) => a.is_correct).length;
      const acc = stAll.length ? Math.round((cor / stAll.length) * 100) : 0;
      const perLec = LECTURES.map((l) => {
        const la = stAll.filter((a) => a.lecture_id === l.id);
        if (la.length === 0) return '';
        return `${la.filter((a) => a.is_correct).length}/${l.quiz.length}`;
      });
      return [st.full_name, st.student_group, st.email, stAll.length, cor, acc, ...perLec]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',');
    });
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neural-networks-grades-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Панель викладача • Supabase Analytics
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 mt-0.5">
            Статистика та відповіді студентів
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Оновити
          </button>
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Експорт CSV
          </button>
        </div>
      </div>

      {dbError && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-950">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold">Потрібно ініціалізувати таблиці в Supabase</div>
            <div>{dbError}</div>
            <div className="text-amber-800">
              Відкрийте <strong>Supabase Dashboard → SQL Editor</strong> та виконайте файл{' '}
              <code className="bg-amber-100 px-1.5 py-0.5 rounded">supabase/schema.sql</code>.
            </div>
          </div>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Users, label: 'Студентів зареєстровано', value: String(kpis.totalStudents) },
          { icon: CheckCircle2, label: 'Активних студентів', value: String(kpis.activeStudents) },
          { icon: Award, label: 'Середня точність', value: `${kpis.avgAccuracy}%` },
          { icon: BarChart3, label: 'Здано відповідей', value: String(kpis.totalAnswers) },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <item.icon className="h-4.5 w-4.5 text-indigo-600 mb-2" />
            <div className="font-mono text-2xl font-bold text-stone-900">{item.value}</div>
            <div className="text-xs text-stone-500 mt-0.5">{item.label}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3">
        <div className="flex gap-2">
          <button
            onClick={() => setTab('students')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
              tab === 'students'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
            }`}
          >
            <Users className="h-3.5 w-3.5" /> Студенти ({filteredStudents.length})
          </button>
          <button
            onClick={() => setTab('lectures')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
              tab === 'lectures'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" /> Статистика по лекціях
          </button>
          <button
            onClick={() => setTab('messages')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
              tab === 'messages'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Повідомлення ({messages.length})
            {messages.filter((m) => !m.is_read).length > 0 && (
              <span className="ml-1 rounded-full bg-rose-500 px-1.5 py-0.2 text-[10px] font-bold text-white">
                {messages.filter((m) => !m.is_read).length}
              </span>
            )}
          </button>
        </div>

        {tab === 'students' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Пошук студента..."
                aria-label="Пошук студента"
                className="rounded-xl border border-stone-200 bg-white py-1.5 pl-8 pr-8 text-xs text-stone-800 placeholder:text-stone-500 focus:border-indigo-400 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Очистити пошук студента"
                  className="absolute right-1.5 top-1 rounded-md p-1 text-stone-500 hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <select
              value={lectureFilter}
              onChange={(e) => setLectureFilter(e.target.value)}
              aria-label="Фільтр по лекції"
              className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-700 max-w-[200px]"
            >
              <option value="ALL">Усі лекції ({totalQuestions} пит.)</option>
              {LECTURES.map((l) => (
                <option key={l.id} value={l.id}>
                  Лекція {l.number}: {l.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {tab === 'students' ? (
        <div className="space-y-4">
          {actionError && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 flex items-center justify-between gap-2">
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError(null)}
                aria-label="Закрити повідомлення про помилку"
                className="rounded-md p-1 text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Group Filter Chips + Create New Group */}
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setGroupFilter('ALL')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  groupFilter === 'ALL'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                Усі групи ({profiles.length})
              </button>
              {groups.map((g) => {
                const count = profiles.filter((p) => p.student_group === g).length;
                const isManaged = managedGroups.some((mg) => mg.name === g);
                return (
                  <div
                    key={g}
                    className={`inline-flex items-center rounded-xl text-xs font-semibold transition ${
                      groupFilter === g
                        ? 'bg-indigo-600 text-white'
                        : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    <button
                      onClick={() => setGroupFilter(g)}
                      className="px-3 py-1.5 cursor-pointer"
                    >
                      {g} ({count})
                    </button>
                    {isManaged && count === 0 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteGroup(g)}
                        title={`Видалити порожню групу ${g}`}
                        aria-label={`Видалити порожню групу ${g}`}
                        className="pr-2 opacity-80 hover:opacity-100 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleCreateGroup} className="flex items-center gap-1.5">
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Нова група (напр. КС-33)"
                aria-label="Назва нової групи"
                className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs text-stone-800 placeholder:text-stone-500 focus:border-indigo-400 focus:bg-white focus:outline-none w-44"
              />
              <button
                type="submit"
                disabled={creatingGroup || !newGroupName.trim()}
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40 transition cursor-pointer"
              >
                <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Додати
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white shadow-xs overflow-hidden">
          {filteredStudents.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <div className="text-sm text-stone-600">
                {loading
                  ? 'Завантаження даних студентів...'
                  : 'Поки що немає зареєстрованих студентів за обраним фільтром.'}
              </div>
              {!loading && (search || groupFilter !== 'ALL' || lectureFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setGroupFilter('ALL');
                    setLectureFilter('ALL');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Скинути фільтри
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {filteredStudents.map((st) => {
                const stAns = answersByUser[st.id] || [];
                const correct = stAns.filter((a) => a.is_correct).length;
                const denom =
                  lectureFilter === 'ALL'
                    ? totalQuestions
                    : LECTURES.find((l) => l.id === lectureFilter)?.quiz.length || 4;
                const acc = stAns.length ? Math.round((correct / stAns.length) * 100) : 0;
                const isExpanded = expandedUserId === st.id;
                const ansMap: Record<string, QuizAnswerRecord> = {};
                for (const a of stAns) ansMap[a.question_id] = a;

                const lecturesToShow =
                  lectureFilter === 'ALL'
                    ? LECTURES.filter((l) => l.quiz.some((q) => ansMap[q.id]))
                    : LECTURES.filter((l) => l.id === lectureFilter);

                return (
                  <div key={st.id}>
                    <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-stone-50/80 transition">
                      <button
                        onClick={() => setExpandedUserId(isExpanded ? null : st.id)}
                        className="flex flex-1 flex-wrap items-center justify-between gap-4 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-[220px]">
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4 text-indigo-600 shrink-0" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-stone-400 shrink-0" />
                          )}
                          <div>
                            <div className="text-sm font-semibold text-stone-900">
                              {st.full_name || 'Без імені'}
                            </div>
                            <div className="text-xs text-stone-500">
                              {st.student_group && (
                                <span className="inline-block rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 mr-2">
                                  {st.student_group}
                                </span>
                              )}
                              {st.email}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-5 text-xs">
                          <div className="text-right">
                            <div className="text-stone-600 text-[11px] uppercase">Пройдено</div>
                            <div className="font-mono font-semibold text-stone-800">
                              {stAns.length} / {denom}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-stone-600 text-[11px] uppercase">Правильно</div>
                            <div className="font-mono font-semibold text-emerald-700">
                              {correct}
                            </div>
                          </div>
                          <div className="w-16 text-right">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                                stAns.length === 0
                                  ? 'bg-stone-100 text-stone-600'
                                  : acc >= 80
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : acc >= 50
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}
                            >
                              {acc}%
                            </span>
                          </div>
                        </div>
                      </button>

                      {/* Delete student control */}
                      <div className="shrink-0">
                        {confirmDeleteId === st.id ? (
                          <div className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs">
                            <span className="text-rose-800 font-medium">Видалити?</span>
                            <button
                              onClick={() => handleDeleteStudent(st.id)}
                              disabled={deletingId === st.id}
                              className="rounded-lg bg-rose-600 px-2 py-1 font-semibold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                            >
                              {deletingId === st.id ? '...' : 'Так'}
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg bg-white border border-stone-200 px-2 py-1 text-stone-700 hover:bg-stone-100 cursor-pointer"
                            >
                              Ні
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(st.id)}
                            aria-label={`Видалити студента ${st.full_name || st.email}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Видалити</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-stone-100 bg-stone-50/70 px-6 py-4 space-y-4">
                        {lecturesToShow.length === 0 ? (
                          <div className="text-xs text-stone-500">
                            Студент ще не дав жодної відповіді на тести.
                          </div>
                        ) : (
                          lecturesToShow.map((lec) => {
                            const lAns = lec.quiz.filter((q) => ansMap[q.id]);
                            const lCor = lAns.filter((q) => ansMap[q.id].is_correct).length;
                            return (
                              <div
                                key={lec.id}
                                className="rounded-xl border border-stone-200 bg-white p-4 space-y-2.5"
                              >
                                <div className="flex items-center justify-between gap-2 border-b border-stone-100 pb-2">
                                  <div className="text-xs font-bold text-stone-900">
                                    Лекція {lec.number}. {lec.title}
                                  </div>
                                  <span className="font-mono text-xs font-semibold text-indigo-700">
                                    {lCor} / {lec.quiz.length}
                                  </span>
                                </div>
                                <div className="space-y-2">
                                  {lec.quiz.map((q, idx) => {
                                    const rec = ansMap[q.id];
                                    if (!rec) {
                                      return (
                                        <div key={q.id} className="text-xs text-stone-600 flex items-center gap-2">
                                          <span className="font-mono">#{idx + 1}</span>
                                          <span>Немає відповіді</span>
                                        </div>
                                      );
                                    }
                                    return (
                                      <div
                                        key={q.id}
                                        className={`rounded-lg border px-3 py-2 text-xs space-y-1 ${
                                          rec.is_correct
                                            ? 'border-emerald-200 bg-emerald-50/50'
                                            : 'border-rose-200 bg-rose-50/50'
                                        }`}
                                      >
                                        <div className="flex items-start gap-2">
                                          {rec.is_correct ? (
                                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                          ) : (
                                            <XCircle className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" />
                                          )}
                                          <div className="font-medium text-stone-900">
                                            <RichText text={q.question} />
                                          </div>
                                        </div>
                                        <div className="pl-5 text-[11px] text-stone-700">
                                          Відповідь студента:{' '}
                                          <strong>
                                            <RichText text={q.options[rec.selected_option] ?? '—'} />
                                          </strong>
                                          {!rec.is_correct && (
                                            <span className="ml-2 text-emerald-800">
                                              (Правильна:{' '}
                                              <RichText text={q.options[q.correctIndex]} />)
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          </div>
        </div>
      ) : tab === 'lectures' ? (
        /* Per-Lecture Analytics */
        <div className="rounded-2xl border border-stone-200 bg-white shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Лекція</th>
                <th className="px-4 py-3 font-semibold">Студентів</th>
                <th className="px-4 py-3 font-semibold">Середня точність</th>
                <th className="px-4 py-3 font-semibold">Найскладніше питання</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {lectureStats.map(({ lec, uniqueStudents, acc, hardestQ }) => (
                <tr key={lec.id} className="hover:bg-stone-50/70">
                  <td className="px-4 py-3 font-medium text-stone-900">
                    <span className="font-mono text-indigo-600 mr-1.5">Л{lec.number}.</span>
                    {lec.title}
                  </td>
                  <td className="px-4 py-3 font-mono">{uniqueStudents}</td>
                  <td className="px-4 py-3">
                    {acc === null ? (
                      <span className="text-stone-600">—</span>
                    ) : (
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 font-mono font-semibold ${
                          acc >= 80
                            ? 'bg-emerald-50 text-emerald-700'
                            : acc >= 50
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {acc}%
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-stone-700 max-w-xs">
                    {hardestQ && hardestQ.errRate > 0 ? (
                      <span>
                        <span className="font-mono text-rose-700 font-semibold mr-1">
                          ({hardestQ.errRate}% помилок)
                        </span>
                        <RichText text={hardestQ.text} />
                      </span>
                    ) : (
                      <span className="text-stone-600">Поки немає помилок</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        /* Student Messages Inbox */
        <div className="space-y-4">
          {messages.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
              Поки що немає повідомлень від студентів.
            </div>
          ) : (
            messages.map((m) => {
              const st = profiles.find((p) => p.id === m.student_id);
              const lec = m.lecture_id ? LECTURES.find((l) => l.id === m.lecture_id) : null;
              const draft = replyDrafts[m.id] ?? m.teacher_reply ?? '';

              const sendReply = async () => {
                if (!draft.trim()) return;
                setSendingReplyId(m.id);
                setReplyErrors((prev) => {
                  const next = { ...prev };
                  delete next[m.id];
                  return next;
                });
                try {
                  const { error } = await supabase
                    .from('teacher_messages')
                    .update({
                      teacher_reply: draft.trim(),
                      replied_at: new Date().toISOString(),
                      is_read: true,
                    })
                    .eq('id', m.id);
                  if (error) throw error;
                  setMessages((prev) =>
                    prev.map((item) =>
                      item.id === m.id
                        ? {
                            ...item,
                            teacher_reply: draft.trim(),
                            replied_at: new Date().toISOString(),
                            is_read: true,
                          }
                        : item
                    )
                  );
                } catch (err: unknown) {
                  setReplyErrors((prev) => ({
                    ...prev,
                    [m.id]:
                      err instanceof Error
                        ? err.message
                        : 'Не вдалося зберегти відповідь. Спробуйте ще раз.',
                  }));
                } finally {
                  setSendingReplyId(null);
                }
              };

              return (
                <div
                  key={m.id}
                  className={`rounded-2xl border bg-white p-5 shadow-xs space-y-3 ${
                    !m.is_read ? 'border-indigo-300 ring-1 ring-indigo-100' : 'border-stone-200'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-stone-900">{m.subject}</span>
                        {!m.is_read && (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                            Нове
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-stone-500 mt-0.5">
                        Від: <strong className="text-stone-800">{st?.full_name || 'Студент'}</strong>
                        {st?.student_group && (
                          <span className="ml-1.5 rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-stone-700">
                            {st.student_group}
                          </span>
                        )}
                        {st?.email && <span className="ml-1.5">({st.email})</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-stone-500">
                      {lec && (
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-indigo-700 font-medium">
                          Лекція {lec.number}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(m.created_at).toLocaleString('uk-UA', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  <p className="rounded-xl bg-stone-50 border border-stone-200/70 p-3.5 text-xs text-stone-800 whitespace-pre-wrap leading-relaxed">
                    {m.body}
                  </p>

                  <div className="space-y-2">
                    <textarea
                      rows={2}
                      value={draft}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))
                      }
                      aria-label={`Відповідь на повідомлення «${m.subject}»`}
                      placeholder="Напишіть відповідь студенту..."
                      className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                    {replyErrors[m.id] && (
                      <div
                        role="alert"
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-800"
                      >
                        {replyErrors[m.id]}
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-emerald-700">
                        {m.teacher_reply ? '✓ Відповідь збережена та видна студенту у профілі' : ''}
                      </span>
                      <button
                        onClick={sendReply}
                        disabled={sendingReplyId === m.id || !draft.trim()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {sendingReplyId === m.id
                          ? 'Збереження...'
                          : m.teacher_reply
                          ? 'Оновити відповідь'
                          : 'Надіслати відповідь'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
