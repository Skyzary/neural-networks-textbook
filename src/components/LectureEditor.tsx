import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Code,
  Highlighter,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Sigma,
  Table as TableIcon,
  Image as ImageIcon,
  Save,
  RotateCcw,
  X,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FileText,
  HelpCircle,
  Upload,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { Lecture, QuizQuestion } from '../types/textbook';
import { supabase } from '../lib/supabase';
import {
  lectureBlocksToHtml,
  renderMathNodeHtml,
  sanitizeAndHydrateRichHtml,
} from '../utils/lectureHtml';
import { MathRender } from './MathBlock';

interface LectureEditorProps {
  lecture: Lecture;
  existingRichHtml: string | null;
  hasOverride: boolean;
  userId: string;
  onSaved: () => Promise<void>;
  onClose: () => void;
}

const MATH_SNIPPETS = [
  { label: 'Σ', code: '\\sum_{i=1}^{n} ' },
  { label: 'a/b', code: '\\frac{a}{b}' },
  { label: '√', code: '\\sqrt{x}' },
  { label: 'σ(u)', code: '\\sigma(u) = \\frac{1}{1 + e^{-u}}' },
  { label: '∇', code: '\\nabla L(w)' },
  { label: '≤', code: '\\le ' },
  { label: '≥', code: '\\ge ' },
  { label: '⊙', code: '\\odot ' },
  { label: 'wᵢxᵢ', code: 'w_i x_i' },
  { label: 'α', code: '\\alpha' },
];

export const LectureEditor: React.FC<LectureEditorProps> = ({
  lecture,
  existingRichHtml,
  hasOverride,
  userId,
  onSaved,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'content' | 'quiz'>('content');
  const [title, setTitle] = useState(lecture.title);
  const [subtitle, setSubtitle] = useState(lecture.subtitle);
  const [quiz, setQuiz] = useState<QuizQuestion[]>(() =>
    lecture.quiz.map((q) => ({ ...q, options: [...q.options] }))
  );
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(
    lecture.quiz[0]?.id ?? null
  );
  const [quizValidationErrors, setQuizValidationErrors] = useState<Record<string, string>>({});

  // Editor DOM ref
  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);

  // Popovers for Formula, Table, Image
  const [mathModal, setMathModal] = useState<{
    open: boolean;
    latex: string;
    display: boolean;
    editingEl: HTMLElement | null;
  }>({ open: false, latex: 'y = f\\left(\\sum_{i=1}^{n} w_i x_i + b\\right)', display: true, editingEl: null });

  const [tableModal, setTableModal] = useState({ open: false, rows: 3, cols: 3 });
  const [imageModal, setImageModal] = useState({ open: false, url: '', alt: '' });

  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Initialize editor HTML once
  useEffect(() => {
    if (!editorRef.current) return;
    const initial = existingRichHtml
      ? sanitizeAndHydrateRichHtml(existingRichHtml)
      : lectureBlocksToHtml(lecture.blocks);
    editorRef.current.innerHTML = initial;
  }, [lecture.id]);

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSelection = () => {
    editorRef.current?.focus();
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const exec = (cmd: string, value?: string) => {
    restoreSelection();
    document.execCommand(cmd, false, value);
    saveSelection();
  };

  const insertHtmlAtCursor = (html: string) => {
    restoreSelection();
    document.execCommand('insertHTML', false, html);
    saveSelection();
  };

  const handleInsertFormula = () => {
    const cleanLatex = mathModal.latex.trim();
    if (!cleanLatex) return;

    if (mathModal.editingEl && editorRef.current?.contains(mathModal.editingEl)) {
      const wrapper = document.createElement('div');
      wrapper.innerHTML = renderMathNodeHtml(cleanLatex, mathModal.display);
      const newNode = wrapper.firstElementChild;
      if (newNode) {
        mathModal.editingEl.replaceWith(newNode);
      }
    } else {
      const snippet = renderMathNodeHtml(cleanLatex, mathModal.display) + (mathModal.display ? '<p><br></p>' : '&nbsp;');
      insertHtmlAtCursor(snippet);
    }
    setMathModal({ open: false, latex: '', display: true, editingEl: null });
  };

  const handleInsertTable = () => {
    const rCount = Math.max(1, Math.min(12, tableModal.rows));
    const cCount = Math.max(1, Math.min(8, tableModal.cols));
    const headerCells = Array.from({ length: cCount }, (_, i) => `<th>Заголовок ${i + 1}</th>`).join('');
    const bodyRows = Array.from({ length: Math.max(1, rCount - 1) }, () => {
      const tds = Array.from({ length: cCount }, () => '<td>Значення</td>').join('');
      return `<tr>${tds}</tr>`;
    }).join('');
    insertHtmlAtCursor(
      `<table><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table><p><br></p>`
    );
    setTableModal({ open: false, rows: 3, cols: 3 });
  };

  const handleInsertImageUrl = () => {
    const url = imageModal.url.trim();
    if (!url) return;
    const alt = imageModal.alt.trim().replace(/"/g, '&quot;');
    insertHtmlAtCursor(`<img src="${url}" alt="${alt}" /><p><br></p>`);
    setImageModal({ open: false, url: '', alt: '' });
  };

  const handleUploadImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Resize large images to max 960px width to keep DB payload fast
        const maxW = 960;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          setImageModal((prev) => ({ ...prev, url: dataUrl, alt: prev.alt || file.name }));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Click existing formula node inside editor to edit its LaTeX
  const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const mathEl = target.closest('[data-latex]') as HTMLElement | null;
    if (mathEl) {
      e.preventDefault();
      const encoded = mathEl.getAttribute('data-latex') || '';
      const display = mathEl.getAttribute('data-display') === 'block';
      setMathModal({
        open: true,
        latex: decodeURIComponent(encoded),
        display,
        editingEl: mathEl,
      });
    }
  };

  // Quiz editor helpers
  const addQuestion = () => {
    const newQ: QuizQuestion = {
      id: `custom-${lecture.id}-${Date.now()}`,
      question: '',
      formula: '',
      options: ['', '', '', ''],
      correctIndex: 0,
      explanation: '',
    };
    setQuiz((prev) => [...prev, newQ]);
    setExpandedQuestionId(newQ.id);
  };

  const updateQuestion = (idx: number, patch: Partial<QuizQuestion>) => {
    setQuiz((prev) => {
      const target = prev[idx];
      if (target && quizValidationErrors[target.id]) {
        setQuizValidationErrors((errs) => {
          const next = { ...errs };
          delete next[target.id];
          return next;
        });
      }
      return prev.map((q, i) => (i === idx ? { ...q, ...patch } : q));
    });
  };

  const updateOption = (qIdx: number, optIdx: number, val: string) => {
    setQuiz((prev) => {
      const target = prev[qIdx];
      if (target && quizValidationErrors[target.id]) {
        setQuizValidationErrors((errs) => {
          const next = { ...errs };
          delete next[target.id];
          return next;
        });
      }
      return prev.map((q, i) => {
        if (i !== qIdx) return q;
        const opts = [...q.options];
        opts[optIdx] = val;
        return { ...q, options: opts };
      });
    });
  };

  const removeQuestion = (idx: number) => {
    setQuiz((prev) => {
      const removed = prev[idx];
      const next = prev.filter((_, i) => i !== idx);
      if (removed && expandedQuestionId === removed.id) {
        setExpandedQuestionId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleSave = async () => {
    setStatus(null);
    const validationErrors: Record<string, string> = {};
    for (let i = 0; i < quiz.length; i++) {
      const q = quiz[i];
      if (!q.question.trim()) {
        validationErrors[q.id] = `Питання #${i + 1}: введіть текст запитання або видаліть порожнє питання.`;
      } else if (q.options.some((o) => !o.trim())) {
        validationErrors[q.id] = `Питання #${i + 1}: заповніть усі варіанти відповідей.`;
      }
    }

    if (Object.keys(validationErrors).length > 0) {
      setQuizValidationErrors(validationErrors);
      const firstInvalidId = Object.keys(validationErrors)[0];
      setActiveTab('quiz');
      setExpandedQuestionId(firstInvalidId);
      setStatus({
        type: 'err',
        text: 'Виправте порожні поля у питаннях тесту перед збереженням.',
      });
      return;
    }

    setQuizValidationErrors({});
    const cleanHtml = sanitizeAndHydrateRichHtml(editorRef.current?.innerHTML || '');
    const cleanedQuiz: QuizQuestion[] = quiz.map((q) => ({
      id: q.id,
      question: q.question.trim(),
      ...(q.formula?.trim() ? { formula: q.formula.trim() } : {}),
      options: q.options.map((o) => o.trim()),
      correctIndex: q.correctIndex,
      explanation: q.explanation.trim() || 'Правильна відповідь позначена викладачем.',
    }));

    setSaving(true);
    try {
      const { error } = await supabase.from('lecture_overrides').upsert(
        {
          lecture_id: lecture.id,
          title: title.trim() || lecture.title,
          subtitle: subtitle.trim(),
          rich_html: cleanHtml,
          custom_quiz: cleanedQuiz.length > 0 ? cleanedQuiz : null,
          updated_by: userId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'lecture_id' }
      );
      if (error) throw error;
      await onSaved();
      setStatus({ type: 'ok', text: 'Зміни збережено у Supabase. Усі студенти вже бачать оновлену лекцію.' });
    } catch (err: unknown) {
      setStatus({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Не вдалося зберегти. Перевірте, чи створена таблиця lecture_overrides в Supabase.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetToOriginal = async () => {
    setResetting(true);
    setStatus(null);
    try {
      const { error } = await supabase
        .from('lecture_overrides')
        .delete()
        .eq('lecture_id', lecture.id);
      if (error) throw error;
      await onSaved();
      onClose();
    } catch (err: unknown) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Помилка скидання до оригіналу.',
      });
    } finally {
      setResetting(false);
    }
  };

  const ToolbarBtn: React.FC<{
    onClick: () => void;
    title: string;
    children: React.ReactNode;
    accent?: boolean;
  }> = ({ onClick, title, children, accent }) => (
    <button
      type="button"
      onMouseDown={(e) => {
        e.preventDefault();
        saveSelection();
      }}
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition cursor-pointer ${
        accent
          ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100'
          : 'text-stone-700 hover:bg-stone-100'
      }`}
    >
      {children}
    </button>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-16">
      {/* Top Action Bar */}
      <div className="sticky top-15 z-20 rounded-2xl border border-indigo-200 bg-white/95 backdrop-blur-md p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
            Редактор викладача • Лекція {lecture.number}
          </div>
          <div className="text-sm font-bold text-stone-900 truncate max-w-md">{title}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasOverride && (
            <button
              type="button"
              onClick={handleResetToOriginal}
              disabled={resetting}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {resetting ? 'Скидання...' : 'До оригіналу'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" /> Закрити
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 shadow-xs cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Збереження...' : 'Зберегти лекцію'}
          </button>
        </div>
      </div>

      {status && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs ${
            status.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {status.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      {/* Title & Subtitle inputs */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3">
        <div className="space-y-1">
          <label htmlFor="editor-lecture-title" className="text-xs font-semibold text-stone-700">
            Назва лекції
          </label>
          <input
            id="editor-lecture-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-base font-bold text-stone-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="editor-lecture-subtitle" className="text-xs font-semibold text-stone-700">
            Підзаголовок / анотація
          </label>
          <input
            id="editor-lecture-subtitle"
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-xs text-stone-700 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Mode Switcher: Rich Text Content vs Quiz Questions */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('content')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
            activeTab === 'content'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
          }`}
        >
          <FileText className="h-3.5 w-3.5" /> Текст, формули, таблиці, зображення
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('quiz')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
            activeTab === 'quiz'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5" /> Питання для самоперевірки ({quiz.length})
        </button>
      </div>

      {/* ================= RICH TEXT EDITOR TAB ================= */}
      <div className={activeTab === 'content' ? 'block' : 'hidden'}>
        <div className="rounded-2xl border border-stone-200 bg-white shadow-xs overflow-hidden">
          {/* Formatting Toolbar */}
          <div
            role="toolbar"
            aria-label="Панель форматування тексту"
            className="flex flex-wrap items-center gap-1 border-b border-stone-200 bg-stone-50/90 px-3 py-2"
          >
            <ToolbarBtn onClick={() => exec('formatBlock', 'H2')} title="Заголовок H2">
              <Heading2 className="h-4 w-4" aria-hidden="true" />
            </ToolbarBtn>
            <ToolbarBtn onClick={() => exec('formatBlock', 'H3')} title="Підзаголовок H3">
              <Heading3 className="h-4 w-4" aria-hidden="true" />
            </ToolbarBtn>
            <ToolbarBtn onClick={() => exec('formatBlock', 'P')} title="Звичайний абзац">
              <span className="font-mono text-xs px-0.5">P</span>
            </ToolbarBtn>

            <span className="mx-1 h-5 w-px bg-stone-200" aria-hidden="true" />

            <ToolbarBtn onClick={() => exec('bold')} title="Жирний (Ctrl+B)">
              <Bold className="h-4 w-4" aria-hidden="true" />
            </ToolbarBtn>
            <ToolbarBtn onClick={() => exec('italic')} title="Курсив (Ctrl+I)">
              <Italic className="h-4 w-4" aria-hidden="true" />
            </ToolbarBtn>
            <ToolbarBtn onClick={() => exec('underline')} title="Підкреслений">
              <Underline className="h-4 w-4" aria-hidden="true" />
            </ToolbarBtn>
            <ToolbarBtn onClick={() => exec('strikeThrough')} title="Закреслений">
              <Strikethrough className="h-4 w-4" aria-hidden="true" />
            </ToolbarBtn>
            <ToolbarBtn onClick={() => exec('hiliteColor', '#fef08a')} title="Виділити маркером">
              <Highlighter className="h-4 w-4" aria-hidden="true" />
              <span>Маркер</span>
            </ToolbarBtn>
            <ToolbarBtn
              onClick={() => {
                const sel = window.getSelection()?.toString() || 'code';
                insertHtmlAtCursor(`<code>${sel}</code>&nbsp;`);
              }}
              title="Фрагмент коду"
            >
              <Code className="h-4 w-4" aria-hidden="true" />
              <span>Код</span>
            </ToolbarBtn>

            <span className="mx-1 h-5 w-px bg-stone-200" aria-hidden="true" />

            <ToolbarBtn onClick={() => exec('insertUnorderedList')} title="Маркований список">
              <List className="h-4 w-4" aria-hidden="true" />
            </ToolbarBtn>
            <ToolbarBtn onClick={() => exec('insertOrderedList')} title="Нумерований список">
              <ListOrdered className="h-4 w-4" aria-hidden="true" />
            </ToolbarBtn>
            <ToolbarBtn onClick={() => exec('formatBlock', 'BLOCKQUOTE')} title="Виноска / цитата">
              <Quote className="h-4 w-4" aria-hidden="true" />
              <span>Цитата</span>
            </ToolbarBtn>

            <span className="mx-1 h-5 w-px bg-stone-200" aria-hidden="true" />

            <ToolbarBtn onClick={() => exec('justifyLeft')} title="Вирівняти ліворуч">
              <AlignLeft className="h-4 w-4" aria-hidden="true" />
            </ToolbarBtn>
            <ToolbarBtn onClick={() => exec('justifyCenter')} title="По центру">
              <AlignCenter className="h-4 w-4" aria-hidden="true" />
            </ToolbarBtn>
            <ToolbarBtn onClick={() => exec('justifyRight')} title="Праворуч">
              <AlignRight className="h-4 w-4" aria-hidden="true" />
            </ToolbarBtn>

            <span className="mx-1 h-5 w-px bg-stone-200" />

            <ToolbarBtn
              accent
              onClick={() => {
                saveSelection();
                setMathModal({
                  open: true,
                  latex: 'y = f\\left(\\sum_{i=1}^{n} w_i x_i + b\\right)',
                  display: true,
                  editingEl: null,
                });
              }}
              title="Вставити формулу LaTeX (KaTeX)"
            >
              <Sigma className="h-3.5 w-3.5" /> Формула
            </ToolbarBtn>
            <ToolbarBtn
              accent
              onClick={() => {
                saveSelection();
                setTableModal({ open: true, rows: 3, cols: 3 });
              }}
              title="Вставити таблицю"
            >
              <TableIcon className="h-3.5 w-3.5" /> Таблиця
            </ToolbarBtn>
            <ToolbarBtn
              accent
              onClick={() => {
                saveSelection();
                setImageModal({ open: true, url: '', alt: '' });
              }}
              title="Вставити зображення"
            >
              <ImageIcon className="h-3.5 w-3.5" /> Зображення
            </ToolbarBtn>
          </div>

          {/* Inline Insert Modals */}
          {mathModal.open && (
            <div className="border-b border-indigo-200 bg-indigo-50/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-900">
                  {mathModal.editingEl ? 'Редагувати формулу LaTeX' : 'Вставити формулу LaTeX'}
                </span>
                <div className="flex items-center gap-2 text-xs">
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      checked={mathModal.display}
                      onChange={() => setMathModal((m) => ({ ...m, display: true }))}
                    />
                    Окремий блок
                  </label>
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      checked={!mathModal.display}
                      onChange={() => setMathModal((m) => ({ ...m, display: false }))}
                    />
                    У рядку
                  </label>
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {MATH_SNIPPETS.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => setMathModal((m) => ({ ...m, latex: m.latex + s.code }))}
                    className="rounded-md border border-indigo-200 bg-white px-2 py-1 font-mono text-[11px] text-indigo-800 hover:bg-indigo-100 cursor-pointer"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={mathModal.latex}
                onChange={(e) => setMathModal((m) => ({ ...m, latex: e.target.value }))}
                placeholder="Введіть LaTeX, напр. E = -\frac{1}{2}\sum w_{ij} s_i s_j"
                className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
              />
              <div className="rounded-xl border border-indigo-100 bg-white px-4 py-2 min-h-[42px] flex items-center justify-center">
                <MathRender latex={mathModal.latex || '\\dots'} display={mathModal.display} />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMathModal({ open: false, latex: '', display: true, editingEl: null })}
                  className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-600 cursor-pointer"
                >
                  Скасувати
                </button>
                <button
                  type="button"
                  onClick={handleInsertFormula}
                  className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  {mathModal.editingEl ? 'Оновити формулу' : 'Вставити формулу'}
                </button>
              </div>
            </div>
          )}

          {tableModal.open && (
            <div className="border-b border-indigo-200 bg-indigo-50/60 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs">
                <span className="font-bold text-indigo-900">Нова таблиця:</span>
                <label className="flex items-center gap-1.5">
                  Рядків:
                  <input
                    type="number"
                    min={2}
                    max={12}
                    value={tableModal.rows}
                    onChange={(e) => setTableModal((t) => ({ ...t, rows: Number(e.target.value) }))}
                    className="w-16 rounded-lg border border-indigo-200 bg-white px-2 py-1 font-mono"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  Стовпців:
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={tableModal.cols}
                    onChange={(e) => setTableModal((t) => ({ ...t, cols: Number(e.target.value) }))}
                    className="w-16 rounded-lg border border-indigo-200 bg-white px-2 py-1 font-mono"
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTableModal({ open: false, rows: 3, cols: 3 })}
                  className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-600 cursor-pointer"
                >
                  Скасувати
                </button>
                <button
                  type="button"
                  onClick={handleInsertTable}
                  className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  Вставити таблицю
                </button>
              </div>
            </div>
          )}

          {imageModal.open && (
            <div className="border-b border-indigo-200 bg-indigo-50/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-indigo-900">Вставити зображення</span>
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" /> Завантажити файл
                  <input type="file" accept="image/*" onChange={handleUploadImageFile} className="hidden" />
                </label>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={imageModal.url}
                  onChange={(e) => setImageModal((im) => ({ ...im, url: e.target.value }))}
                  placeholder="Або вставте URL зображення (https://...)"
                  className="rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={imageModal.alt}
                  onChange={(e) => setImageModal((im) => ({ ...im, alt: e.target.value }))}
                  placeholder="Підпис зображення (alt)"
                  className="rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setImageModal({ open: false, url: '', alt: '' })}
                  className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-600 cursor-pointer"
                >
                  Скасувати
                </button>
                <button
                  type="button"
                  onClick={handleInsertImageUrl}
                  disabled={!imageModal.url.trim()}
                  className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                >
                  Вставити зображення
                </button>
              </div>
            </div>
          )}

          {/* Editable WYSIWYG Area */}
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onKeyUp={saveSelection}
            onMouseUp={saveSelection}
            onClick={handleEditorClick}
            className="rich-lecture-content rich-editor-surface min-h-[440px] p-6 sm:p-8 focus:outline-none"
          />

          <div className="border-t border-stone-100 bg-stone-50/70 px-5 py-2.5 text-[11px] text-stone-500">
            Підказка: клікніть по будь-якій формулі в тексті, щоб відредагувати її LaTeX-код. Комірки таблиць редагуються безпосередньо кліком.
          </div>
        </div>
      </div>

      {/* ================= CUSTOM QUIZ QUESTIONS TAB ================= */}
      {activeTab === 'quiz' && (
        <div className="space-y-3">
          {quiz.map((q, qIdx) => {
            const isOpen = expandedQuestionId === q.id;
            const qErr = quizValidationErrors[q.id];
            return (
              <div
                key={q.id}
                className={`rounded-2xl border bg-white shadow-xs overflow-hidden ${
                  qErr ? 'border-rose-300 ring-1 ring-rose-100' : 'border-stone-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 px-5 py-3.5 hover:bg-stone-50/70 transition">
                  <button
                    type="button"
                    onClick={() => setExpandedQuestionId(isOpen ? null : q.id)}
                    aria-expanded={isOpen}
                    className="flex flex-1 items-center gap-2.5 text-left min-w-0 cursor-pointer"
                  >
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
                    )}
                    <span className="font-mono text-xs font-bold text-indigo-700 shrink-0">
                      Питання #{qIdx + 1}
                    </span>
                    <span className="text-xs text-stone-700 truncate">
                      {q.question.trim() || 'Нове питання (не заповнено)'}
                    </span>
                    {qErr && (
                      <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                        Помилка
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeQuestion(qIdx)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Видалити
                  </button>
                </div>

                {isOpen && (
                  <div className="border-t border-stone-100 p-5 space-y-3.5">
                    {qErr && (
                      <div
                        role="alert"
                        className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                        <span>{qErr}</span>
                      </div>
                    )}

                    <div className="space-y-1">
                      <label htmlFor={`quiz-q-${q.id}`} className="text-xs font-semibold text-stone-700">
                        Текст питання (підтримує inline LaTeX через $...$)
                      </label>
                      <input
                        id={`quiz-q-${q.id}`}
                        type="text"
                        value={q.question}
                        onChange={(e) => updateQuestion(qIdx, { question: e.target.value })}
                        placeholder="Введіть текст запитання..."
                        className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                          qErr && !q.question.trim()
                            ? 'border-rose-400 focus:border-rose-500'
                            : 'border-stone-200 focus:border-indigo-500'
                        }`}
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor={`quiz-formula-${q.id}`} className="text-xs font-semibold text-stone-700">
                        Окрема формула LaTeX до питання (необов’язково)
                      </label>
                      <input
                        id={`quiz-formula-${q.id}`}
                        type="text"
                        value={q.formula || ''}
                        onChange={(e) => updateQuestion(qIdx, { formula: e.target.value })}
                        placeholder="Напр.: w_{ij} = \frac{v_i^k}{2}"
                        className="w-full rounded-xl border border-stone-200 px-3.5 py-1.5 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      {q.formula?.trim() && (
                        <div className="rounded-lg bg-stone-50 border border-stone-200/70 px-3 py-1.5">
                          <MathRender latex={q.formula} display />
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <span className="block text-xs font-semibold text-stone-700">
                        Варіанти відповідей (позначте правильний)
                      </span>
                      {q.options.map((opt, optIdx) => (
                        <div key={optIdx} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`correct-${q.id}`}
                            checked={q.correctIndex === optIdx}
                            onChange={() => updateQuestion(qIdx, { correctIndex: optIdx })}
                            className="h-4 w-4 accent-emerald-600 cursor-pointer"
                            aria-label={`Позначити варіант ${String.fromCharCode(65 + optIdx)} як правильний`}
                          />
                          <label
                            htmlFor={`quiz-opt-${q.id}-${optIdx}`}
                            className="font-mono text-xs font-semibold text-stone-600 w-4"
                          >
                            {String.fromCharCode(65 + optIdx)}.
                          </label>
                          <input
                            id={`quiz-opt-${q.id}-${optIdx}`}
                            type="text"
                            value={opt}
                            onChange={(e) => updateOption(qIdx, optIdx, e.target.value)}
                            placeholder={`Варіант ${String.fromCharCode(65 + optIdx)}`}
                            className={`flex-1 rounded-xl border px-3 py-1.5 text-xs focus:outline-none ${
                              qErr && !opt.trim()
                                ? 'border-rose-400 focus:border-rose-500'
                                : q.correctIndex === optIdx
                                ? 'border-emerald-300 bg-emerald-50/40 focus:border-indigo-500'
                                : 'border-stone-200 focus:border-indigo-500'
                            }`}
                          />
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1">
                      <label htmlFor={`quiz-exp-${q.id}`} className="text-xs font-semibold text-stone-700">
                        Пояснення правильної відповіді
                      </label>
                      <input
                        id={`quiz-exp-${q.id}`}
                        type="text"
                        value={q.explanation}
                        onChange={(e) => updateQuestion(qIdx, { explanation: e.target.value })}
                        placeholder="Коротке пояснення, яке студент побачить після відповіді..."
                        className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={addQuestion}
            className="w-full flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 py-4 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 hover:border-indigo-300 transition cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Додати власне питання до цієї лекції
          </button>
        </div>
      )}
    </div>
  );
};
