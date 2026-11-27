import React, { useEffect, useState } from 'react';
import {
  User,
  KeyRound,
  Send,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Clock,
  ShieldCheck,
  GraduationCap,
  Save,
  BarChart3,
} from 'lucide-react';
import { supabase, UserProfile, TeacherMessageRecord } from '../lib/supabase';
import { LECTURES } from '../data';

interface ProfilePageProps {
  profile: UserProfile;
  globalStats: { totalQ: number; correctQ: number; masteredLectures: number; pct: number };
  onProfileUpdated: (updated: UserProfile) => void;
  onOpenTeacherDashboard?: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  profile,
  globalStats,
  onProfileUpdated,
  onOpenTeacherDashboard,
}) => {
  const isTeacher = profile.role === 'teacher';

  // Profile edit state
  const [fullName, setFullName] = useState(profile.full_name);
  const [studentGroup, setStudentGroup] = useState(profile.student_group);
  const [availableGroups, setAvailableGroups] = useState<string[]>(['КС-31', 'КС-32']);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Password change state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPass, setSavingPass] = useState(false);
  const [passMsg, setPassMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Message teacher state (for students)
  const [lectureId, setLectureId] = useState<string>('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [myMessages, setMyMessages] = useState<TeacherMessageRecord[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [msgsError, setMsgsError] = useState<string | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const markTouched = (field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const fullNameError = touched.fullName && !fullName.trim() ? 'ПІБ не може бути порожнім.' : null;
  const newPasswordError =
    touched.newPassword && newPassword.length < 6
      ? 'Новий пароль має містити щонайменше 6 символів.'
      : null;
  const confirmPasswordError =
    touched.confirmPassword && confirmPassword !== newPassword
      ? 'Паролі не збігаються.'
      : null;
  const subjectError = touched.subject && !subject.trim() ? 'Вкажіть тему повідомлення.' : null;
  const bodyError = touched.body && !body.trim() ? 'Введіть текст повідомлення.' : null;

  useEffect(() => {
    setFullName(profile.full_name);
    setStudentGroup(profile.student_group);
    supabase
      .from('student_groups')
      .select('name')
      .order('name', { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) {
          const names = data.map((g: { name: string }) => g.name);
          if (profile.student_group && !names.includes(profile.student_group)) {
            names.push(profile.student_group);
          }
          setAvailableGroups(names);
        }
      });
  }, [profile]);

  const loadMyMessages = async () => {
    if (isTeacher) return;
    setLoadingMsgs(true);
    setMsgsError(null);
    try {
      const { data, error } = await supabase
        .from('teacher_messages')
        .select('*')
        .eq('student_id', profile.id)
        .order('created_at', { ascending: false });
      if (error) {
        setMsgsError('Не вдалося завантажити історію повідомлень.');
        return;
      }
      if (data) {
        setMyMessages(data as TeacherMessageRecord[]);
      }
    } catch {
      setMsgsError('Не вдалося завантажити історію повідомлень. Перевірте підключення.');
    } finally {
      setLoadingMsgs(false);
    }
  };

  useEffect(() => {
    loadMyMessages();
  }, [profile.id, isTeacher]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    if (!fullName.trim()) {
      setProfileMsg({ type: 'err', text: 'ПІБ не може бути порожнім.' });
      return;
    }
    setSavingProfile(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          student_group: isTeacher ? 'Викладач' : studentGroup.trim(),
        })
        .eq('id', profile.id);
      if (error) throw error;
      onProfileUpdated({
        ...profile,
        full_name: fullName.trim(),
        student_group: isTeacher ? 'Викладач' : studentGroup.trim(),
      });
      setProfileMsg({ type: 'ok', text: 'Дані профілю оновлено.' });
    } catch (err: unknown) {
      setProfileMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не вдалося оновити профіль.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    if (newPassword.length < 6) {
      setPassMsg({ type: 'err', text: 'Новий пароль має містити щонайменше 6 символів.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassMsg({ type: 'err', text: 'Паролі не збігаються.' });
      return;
    }
    setSavingPass(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      setPassMsg({ type: 'ok', text: 'Пароль успішно змінено!' });
    } catch (err: unknown) {
      setPassMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Помилка зміни пароля.',
      });
    } finally {
      setSavingPass(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendFeedback(null);
    if (!subject.trim() || !body.trim()) {
      setSendFeedback({ type: 'err', text: 'Заповніть тему та текст повідомлення.' });
      return;
    }
    setSendingMsg(true);
    try {
      const { error } = await supabase.from('teacher_messages').insert({
        student_id: profile.id,
        lecture_id: lectureId || null,
        subject: subject.trim(),
        body: body.trim(),
      });
      if (error) throw error;
      setSubject('');
      setBody('');
      setLectureId('');
      setSendFeedback({ type: 'ok', text: 'Повідомлення надіслано викладачу!' });
      await loadMyMessages();
    } catch (err: unknown) {
      setSendFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Не вдалося надіслати повідомлення. Перевірте, чи оновлена SQL-схема (teacher_messages).',
      });
    } finally {
      setSendingMsg(false);
    }
  };

  const getLectureLabel = (id: string | null) => {
    if (!id) return 'Загальне питання';
    const lec = LECTURES.find((l) => l.id === id);
    return lec ? `Лекція ${lec.number}: ${lec.title}` : id;
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      {/* Header Card */}
      <div className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-7 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            {isTeacher ? <ShieldCheck className="h-7 w-7" /> : <GraduationCap className="h-7 w-7" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-stone-900">{profile.full_name}</h1>
              <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                {isTeacher ? 'Викладач' : `Студент${profile.student_group ? ` • ${profile.student_group}` : ''}`}
              </span>
            </div>
            <div className="text-xs text-stone-500 mt-0.5">{profile.email}</div>
          </div>
        </div>

        {!isTeacher ? (
          <div className="flex items-center gap-4 rounded-2xl bg-stone-50 border border-stone-200/80 px-4 py-2.5 text-xs">
            <div>
              <div className="text-[11px] font-medium text-stone-600 uppercase">Правильних</div>
              <div className="font-mono font-bold text-indigo-700 text-base">
                {globalStats.correctQ} / {globalStats.totalQ}
              </div>
            </div>
            <div className="h-7 w-px bg-stone-200" />
            <div>
              <div className="text-[11px] font-medium text-stone-600 uppercase">Опановано лекцій</div>
              <div className="font-mono font-bold text-emerald-700 text-base">
                {globalStats.masteredLectures} / 20
              </div>
            </div>
          </div>
        ) : (
          onOpenTeacherDashboard && (
            <button
              onClick={onOpenTeacherDashboard}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 transition cursor-pointer"
            >
              <BarChart3 className="h-4 w-4" aria-hidden="true" /> Панель викладача
            </button>
          )
        )}
      </div>

      {/* Grid: Edit Profile + Change Password */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Edit Profile */}
        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
              <User className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Особисті дані</h2>
              <p className="text-xs text-stone-500">Редагування імені та групи</p>
            </div>
          </div>

          {profileMsg && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                profileMsg.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              {profileMsg.type === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
              )}
              <span>{profileMsg.text}</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-3" noValidate>
            <div className="space-y-1">
              <label htmlFor="profile-email" className="text-xs font-semibold text-stone-700">
                Email
              </label>
              <input
                id="profile-email"
                type="email"
                value={profile.email}
                disabled
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-sm text-stone-600 cursor-not-allowed"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="profile-full-name" className="text-xs font-semibold text-stone-700">
                ПІБ
              </label>
              <input
                id="profile-full-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                onBlur={() => markTouched('fullName')}
                aria-invalid={Boolean(fullNameError)}
                aria-describedby={fullNameError ? 'profile-full-name-error' : undefined}
                className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                  fullNameError
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-stone-200 focus:border-indigo-500'
                }`}
                required
              />
              {fullNameError && (
                <p id="profile-full-name-error" className="text-xs text-rose-700">
                  {fullNameError}
                </p>
              )}
            </div>
            {!isTeacher && (
              <div className="space-y-1">
                <label htmlFor="profile-student-group" className="text-xs font-semibold text-stone-700">
                  Академічна група
                </label>
                <select
                  id="profile-student-group"
                  value={studentGroup}
                  onChange={(e) => setStudentGroup(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  {availableGroups.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              {savingProfile ? 'Збереження...' : 'Зберегти зміни'}
            </button>
          </form>
        </section>

        {/* Change Password */}
        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Зміна пароля</h2>
              <p className="text-xs text-stone-500">Встановіть новий пароль для входу</p>
            </div>
          </div>

          {passMsg && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                passMsg.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              {passMsg.type === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
              )}
              <span>{passMsg.text}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-3" noValidate>
            <div className="space-y-1">
              <label htmlFor="profile-new-password" className="text-xs font-semibold text-stone-700">
                Новий пароль
              </label>
              <input
                id="profile-new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                onBlur={() => markTouched('newPassword')}
                aria-invalid={Boolean(newPasswordError)}
                aria-describedby={newPasswordError ? 'profile-new-password-error' : undefined}
                placeholder="Мінімум 6 символів"
                className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                  newPasswordError
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-stone-200 focus:border-indigo-500'
                }`}
                required
              />
              {newPasswordError && (
                <p id="profile-new-password-error" className="text-xs text-rose-700">
                  {newPasswordError}
                </p>
              )}
            </div>
            <div className="space-y-1">
              <label htmlFor="profile-confirm-password" className="text-xs font-semibold text-stone-700">
                Підтвердіть новий пароль
              </label>
              <input
                id="profile-confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onBlur={() => markTouched('confirmPassword')}
                aria-invalid={Boolean(confirmPasswordError)}
                aria-describedby={confirmPasswordError ? 'profile-confirm-password-error' : undefined}
                placeholder="Повторіть пароль"
                className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                  confirmPasswordError
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-stone-200 focus:border-indigo-500'
                }`}
                required
              />
              {confirmPasswordError && (
                <p id="profile-confirm-password-error" className="text-xs text-rose-700">
                  {confirmPasswordError}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={savingPass}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              {savingPass ? 'Оновлення...' : 'Змінити пароль'}
            </button>
          </form>
        </section>
      </div>

      {/* Send Message to Teacher (for students) */}
      {!isTeacher && (
        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <MessageSquare className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Надіслати повідомлення викладачу</h2>
              <p className="text-xs text-stone-500">
                Поставте запитання щодо лекції, симуляції або тестового завдання
              </p>
            </div>
          </div>

          {sendFeedback && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                sendFeedback.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              {sendFeedback.type === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
              )}
              <span>{sendFeedback.text}</span>
            </div>
          )}

          <form onSubmit={handleSendMessage} className="space-y-3.5" noValidate>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="profile-msg-lecture" className="text-xs font-semibold text-stone-700">
                  Лекція (необов’язково)
                </label>
                <select
                  id="profile-msg-lecture"
                  value={lectureId}
                  onChange={(e) => setLectureId(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-800 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">Загальне питання по курсу</option>
                  {LECTURES.map((l) => (
                    <option key={l.id} value={l.id}>
                      Лекція {l.number}: {l.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="profile-msg-subject" className="text-xs font-semibold text-stone-700">
                  Тема
                </label>
                <input
                  id="profile-msg-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  onBlur={() => markTouched('subject')}
                  aria-invalid={Boolean(subjectError)}
                  aria-describedby={subjectError ? 'profile-msg-subject-error' : undefined}
                  placeholder="Напр., Питання щодо формули MAXNET"
                  className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                    subjectError
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-stone-200 focus:border-indigo-500'
                  }`}
                  required
                />
                {subjectError && (
                  <p id="profile-msg-subject-error" className="text-xs text-rose-700">
                    {subjectError}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="profile-msg-body" className="text-xs font-semibold text-stone-700">
                Повідомлення
              </label>
              <textarea
                id="profile-msg-body"
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                onBlur={() => markTouched('body')}
                aria-invalid={Boolean(bodyError)}
                aria-describedby={bodyError ? 'profile-msg-body-error' : undefined}
                placeholder="Опишіть ваше запитання викладачу..."
                className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                  bodyError
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-stone-200 focus:border-indigo-500'
                }`}
                required
              />
              {bodyError && (
                <p id="profile-msg-body-error" className="text-xs text-rose-700">
                  {bodyError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={sendingMsg}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {sendingMsg ? 'Надсилання...' : 'Надіслати викладачу'}
            </button>
          </form>

          {/* Student's message history */}
          <div className="pt-4 border-t border-stone-100 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-stone-600">
              Мої звернення ({myMessages.length})
            </div>
            {msgsError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" aria-hidden="true" />
                  <span>{msgsError}</span>
                </div>
                <button
                  type="button"
                  onClick={loadMyMessages}
                  className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                >
                  Повторити
                </button>
              </div>
            )}
            {loadingMsgs ? (
              <div className="text-xs text-stone-600">Завантаження повідомлень...</div>
            ) : myMessages.length === 0 ? (
              <div className="text-xs text-stone-600">Ви ще не надсилали повідомлень викладачу.</div>
            ) : (
              <div className="space-y-3">
                {myMessages.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-stone-200 bg-stone-50/60 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-stone-900">{m.subject}</div>
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="rounded-md bg-white border border-stone-200 px-2 py-0.5 text-stone-700">
                          {getLectureLabel(m.lecture_id)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-stone-600">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {new Date(m.created_at).toLocaleString('uk-UA', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-stone-700 whitespace-pre-wrap leading-relaxed">
                      {m.body}
                    </p>
                    {m.teacher_reply ? (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950 space-y-1">
                        <div className="font-semibold text-emerald-800">Відповідь викладача:</div>
                        <div className="whitespace-pre-wrap">{m.teacher_reply}</div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-amber-700 font-medium">
                        Очікує відповіді викладача
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
