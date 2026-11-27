import React, { useEffect, useState } from 'react';
import { X, LogIn, UserPlus, AlertCircle, CheckCircle2, KeyRound, ArrowLeft } from 'lucide-react';
import { supabase } from '../lib/supabase';

export type AuthModalMode = 'login' | 'register' | 'forgot' | 'reset';

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthModalMode;
  onClose: () => void;
  onAuthenticated: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode = 'login',
  onClose,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [groups, setGroups] = useState<string[]>(['КС-31', 'КС-32']);
  const [studentGroup, setStudentGroup] = useState('КС-31');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
      setNotice(null);
      setTouched({});
    }
  }, [open, initialMode]);

  const markTouched = (field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const fullNameError =
    touched.fullName && mode === 'register' && !fullName.trim()
      ? 'Введіть ваше ПІБ.'
      : null;

  const emailError =
    touched.email && mode !== 'reset'
      ? !email.trim()
        ? 'Введіть ваш email.'
        : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ? 'Введіть коректну адресу email.'
        : null
      : null;

  const passwordError =
    touched.password && mode !== 'forgot'
      ? !password.trim()
        ? 'Введіть пароль.'
        : (mode === 'register' || mode === 'reset') && password.length < 6
        ? 'Пароль має містити щонайменше 6 символів.'
        : null
      : null;

  const confirmPasswordError =
    touched.confirmPassword && mode === 'reset'
      ? !confirmPassword
        ? 'Повторіть новий пароль.'
        : confirmPassword !== password
        ? 'Паролі не збігаються.'
        : null
      : null;

  useEffect(() => {
    if (!open) return;
    supabase
      .from('student_groups')
      .select('name')
      .order('name', { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) {
          const names = data.map((g: { name: string }) => g.name);
          setGroups(names);
          setStudentGroup((prev) => (names.includes(prev) ? prev : names[0]));
        }
      });
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (mode === 'forgot') {
      if (!email.trim()) {
        setError('Введіть ваш email.');
        return;
      }
      setLoading(true);
      try {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin,
        });
        if (resetErr) throw resetErr;
        setNotice(
          'Посилання для відновлення пароля надіслано на вашу пошту. Перейдіть за ним, щоб задати новий пароль.'
        );
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Не вдалося надіслати лист для відновлення.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'reset') {
      if (password.length < 6) {
        setError('Новий пароль має містити щонайменше 6 символів.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Паролі не збігаються.');
        return;
      }
      setLoading(true);
      try {
        const { error: updErr } = await supabase.auth.updateUser({ password });
        if (updErr) throw updErr;
        setPassword('');
        setConfirmPassword('');
        if (window.location.hash) {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }
        onAuthenticated();
        onClose();
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Не вдалося оновити пароль.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!email.trim() || !password.trim()) {
      setError('Введіть email та пароль.');
      return;
    }

    if (mode === 'register') {
      if (!fullName.trim()) {
        setError('Введіть ваше ПІБ.');
        return;
      }
      if (!studentGroup.trim()) {
        setError('Вкажіть вашу академічну групу.');
        return;
      }
      if (password.length < 6) {
        setError('Пароль має містити щонайменше 6 символів.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        onAuthenticated();
        onClose();
      } else {
        // Self-registration is strictly for students
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              full_name: fullName.trim(),
              student_group: studentGroup.trim(),
            },
          },
        });
        if (signUpErr) throw signUpErr;

        if (data.user && data.session) {
          await supabase.from('profiles').upsert({
            id: data.user.id,
            email: email.trim(),
            full_name: fullName.trim(),
            student_group: studentGroup.trim(),
            role: 'student',
          });
          onAuthenticated();
          onClose();
        } else {
          setNotice(
            'Акаунт студента створено! Перевірте пошту для підтвердження email, після чого увійдіть.'
          );
          setMode('login');
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Помилка авторизації';
      if (msg.toLowerCase().includes('invalid login credentials')) {
        setError('Невірний email або пароль.');
      } else if (msg.toLowerCase().includes('email not confirmed')) {
        setError('Email ще не підтверджено. Перевірте пошту або вимкніть Confirm Email у Supabase.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const title =
    mode === 'login'
      ? 'Вхід до підручника'
      : mode === 'register'
      ? 'Реєстрація студента'
      : mode === 'forgot'
      ? 'Відновлення пароля'
      : 'Встановлення нового пароля';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4">
          <h2 id="auth-modal-title" className="text-lg font-bold text-stone-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити вікно авторизації"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100 hover:text-stone-900 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {(mode === 'login' || mode === 'register') && (
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setNotice(null);
                  setTouched({});
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                  mode === 'login' ? 'bg-white text-indigo-700 shadow-xs' : 'text-stone-700'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" /> Вхід
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setNotice(null);
                  setTouched({});
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                  mode === 'register' ? 'bg-white text-indigo-700 shadow-xs' : 'text-stone-700'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" /> Реєстрація
              </button>
            </div>
          )}

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            {mode === 'register' && (
              <>
                <div className="space-y-1">
                  <label htmlFor="auth-full-name" className="text-xs font-semibold text-stone-700">
                    ПІБ студента
                  </label>
                  <input
                    id="auth-full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    onBlur={() => markTouched('fullName')}
                    aria-invalid={Boolean(fullNameError)}
                    aria-describedby={fullNameError ? 'auth-full-name-error' : undefined}
                    placeholder="Напр., Іваненко Олександр"
                    className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                      fullNameError
                        ? 'border-rose-400 focus:border-rose-500'
                        : 'border-stone-200 focus:border-indigo-500'
                    }`}
                    required
                  />
                  {fullNameError && (
                    <p id="auth-full-name-error" className="text-xs text-rose-700">
                      {fullNameError}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <label htmlFor="auth-student-group" className="text-xs font-semibold text-stone-700">
                    Академічна група
                  </label>
                  <select
                    id="auth-student-group"
                    value={studentGroup}
                    onChange={(e) => setStudentGroup(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    required
                  >
                    {groups.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {mode !== 'reset' && (
              <div className="space-y-1">
                <label htmlFor="auth-email" className="text-xs font-semibold text-stone-700">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => markTouched('email')}
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? 'auth-email-error' : undefined}
                  placeholder="student@karazin.ua"
                  className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                    emailError
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-stone-200 focus:border-indigo-500'
                  }`}
                  required
                />
                {emailError && (
                  <p id="auth-email-error" className="text-xs text-rose-700">
                    {emailError}
                  </p>
                )}
              </div>
            )}

            {mode === 'forgot' && (
              <p className="text-xs text-stone-600 leading-relaxed">
                Вкажіть email, на який зареєстровано акаунт. Ми надішлемо лист із посиланням для встановлення нового пароля.
              </p>
            )}

            {mode !== 'forgot' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label htmlFor="auth-password" className="text-xs font-semibold text-stone-700">
                    {mode === 'reset' ? 'Новий пароль' : 'Пароль'}
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setError(null);
                        setNotice(null);
                        setTouched({});
                      }}
                      className="text-xs font-medium text-indigo-700 hover:text-indigo-800 hover:underline cursor-pointer"
                    >
                      Забули пароль?
                    </button>
                  )}
                </div>
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => markTouched('password')}
                  aria-invalid={Boolean(passwordError)}
                  aria-describedby={passwordError ? 'auth-password-error' : undefined}
                  placeholder="Мінімум 6 символів"
                  className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                    passwordError
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-stone-200 focus:border-indigo-500'
                  }`}
                  required
                />
                {passwordError && (
                  <p id="auth-password-error" className="text-xs text-rose-700">
                    {passwordError}
                  </p>
                )}
              </div>
            )}

            {mode === 'reset' && (
              <div className="space-y-1">
                <label htmlFor="auth-confirm-password" className="text-xs font-semibold text-stone-700">
                  Підтвердіть новий пароль
                </label>
                <input
                  id="auth-confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onBlur={() => markTouched('confirmPassword')}
                  aria-invalid={Boolean(confirmPasswordError)}
                  aria-describedby={confirmPasswordError ? 'auth-confirm-password-error' : undefined}
                  placeholder="Повторіть пароль"
                  className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                    confirmPasswordError
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-stone-200 focus:border-indigo-500'
                  }`}
                  required
                />
                {confirmPasswordError && (
                  <p id="auth-confirm-password-error" className="text-xs text-rose-700">
                    {confirmPasswordError}
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition cursor-pointer mt-2"
            >
              {(mode === 'forgot' || mode === 'reset') && <KeyRound className="h-4 w-4" aria-hidden="true" />}
              {loading
                ? 'Зачекайте...'
                : mode === 'login'
                ? 'Увійти'
                : mode === 'register'
                ? 'Зареєструватися як студент'
                : mode === 'forgot'
                ? 'Надіслати посилання'
                : 'Зберегти новий пароль'}
            </button>

            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setNotice(null);
                  setTouched({});
                }}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 pt-1 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Повернутися до входу
              </button>
            )}

            {mode === 'login' && (
              <p className="text-xs text-center text-stone-600">
                Викладач входить через цю ж форму за своїм обліковим записом.
              </p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
