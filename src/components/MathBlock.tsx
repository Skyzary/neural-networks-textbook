import React, { useMemo } from 'react';
import katex from 'katex';

interface MathProps {
  latex: string;
  display?: boolean;
  className?: string;
}

export const MathRender: React.FC<MathProps> = ({ latex, display = false, className = '' }) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode: display,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return latex;
    }
  }, [latex, display]);

  if (display) {
    return (
      <div
        className={`my-2 overflow-x-auto ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
};

/** Renders prose with inline $...$ LaTeX segments */
export const RichText: React.FC<{ text: string; className?: string }> = ({ text, className = '' }) => {
  const parts = useMemo(() => {
    const tokens: { type: 'text' | 'math' | 'bold'; value: string }[] = [];
    const regex = /(\$[^$]+\$|\*\*[^*]+\*\*)/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      if (m.index > last) {
        tokens.push({ type: 'text', value: text.slice(last, m.index) });
      }
      const raw = m[0];
      if (raw.startsWith('$')) {
        tokens.push({ type: 'math', value: raw.slice(1, -1) });
      } else if (raw.startsWith('**')) {
        tokens.push({ type: 'bold', value: raw.slice(2, -2) });
      }
      last = m.index + raw.length;
    }
    if (last < text.length) {
      tokens.push({ type: 'text', value: text.slice(last) });
    }
    return tokens;
  }, [text]);

  return (
    <span className={className}>
      {parts.map((p, idx) => {
        if (p.type === 'math') return <MathRender key={idx} latex={p.value} />;
        if (p.type === 'bold') return <strong key={idx} className="font-semibold text-stone-900">{p.value}</strong>;
        return <React.Fragment key={idx}>{p.value}</React.Fragment>;
      })}
    </span>
  );
};
