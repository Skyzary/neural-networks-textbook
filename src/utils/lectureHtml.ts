import katex from 'katex';
import { ContentBlock } from '../types/textbook';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderMathNodeHtml(latex: string, display: boolean): string {
  let rendered = escapeHtml(latex);
  try {
    rendered = katex.renderToString(latex, {
      displayMode: display,
      throwOnError: false,
      strict: false,
    });
  } catch {
    // fallback to raw latex
  }
  const encoded = encodeURIComponent(latex);
  if (display) {
    return `<div class="rt-math-block" contenteditable="false" data-latex="${encoded}" data-display="block">${rendered}</div>`;
  }
  return `<span class="rt-math-inline" contenteditable="false" data-latex="${encoded}" data-display="inline">${rendered}</span>`;
}

function richTextToHtml(text: string): string {
  const regex = /(\$[^$]+\$|\*\*[^*]+\*\*)/g;
  let out = '';
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) {
      out += escapeHtml(text.slice(last, m.index));
    }
    const raw = m[0];
    if (raw.startsWith('$')) {
      out += renderMathNodeHtml(raw.slice(1, -1), false);
    } else if (raw.startsWith('**')) {
      out += `<strong>${escapeHtml(raw.slice(2, -2))}</strong>`;
    }
    last = m.index + raw.length;
  }
  if (last < text.length) {
    out += escapeHtml(text.slice(last));
  }
  return out;
}

/** Converts structured ContentBlock[] into editable rich HTML with rendered KaTeX nodes */
export function lectureBlocksToHtml(blocks: ContentBlock[]): string {
  const parts: string[] = [];

  for (const block of blocks) {
    parts.push(`<h2>${escapeHtml(block.heading)}</h2>`);

    for (const p of block.paragraphs) {
      parts.push(`<p>${richTextToHtml(p)}</p>`);
    }

    if (block.formulas) {
      for (const f of block.formulas) {
        parts.push(`<p><em>${escapeHtml(f.label)}</em></p>`);
        parts.push(renderMathNodeHtml(f.latex, true));
        if (f.explanation) {
          parts.push(`<p>${escapeHtml(f.explanation)}</p>`);
        }
      }
    }

    if (block.bullets && block.bullets.length > 0) {
      const items = block.bullets.map((b) => `<li>${richTextToHtml(b)}</li>`).join('');
      parts.push(`<ul>${items}</ul>`);
    }

    if (block.table) {
      const ths = block.table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
      const trs = block.table.rows
        .map(
          (row) =>
            `<tr>${row.map((cell) => `<td>${richTextToHtml(cell)}</td>`).join('')}</tr>`
        )
        .join('');
      parts.push(`<table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`);
    }

    if (block.callout) {
      parts.push(
        `<blockquote><p><strong>${escapeHtml(block.callout.title)}:</strong> ${richTextToHtml(
          block.callout.text
        )}</p></blockquote>`
      );
    }
  }

  return parts.join('\n');
}

/** Strips dangerous tags/attributes and re-hydrates KaTeX math nodes for safe rendering */
export function sanitizeAndHydrateRichHtml(html: string): string {
  if (typeof document === 'undefined') return html;
  const tpl = document.createElement('template');
  tpl.innerHTML = html;

  // Remove script/iframe/object/style/event handlers
  tpl.content.querySelectorAll('script, iframe, object, embed, style, link').forEach((el) => el.remove());
  tpl.content.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
      } else if ((name === 'href' || name === 'src') && attr.value.trim().toLowerCase().startsWith('javascript:')) {
        el.removeAttribute(attr.name);
      }
    }
  });

  // Re-render KaTeX nodes cleanly from data-latex
  tpl.content.querySelectorAll('[data-latex]').forEach((el) => {
    const encoded = el.getAttribute('data-latex') || '';
    const display = el.getAttribute('data-display') === 'block';
    try {
      const latex = decodeURIComponent(encoded);
      el.innerHTML = katex.renderToString(latex, {
        displayMode: display,
        throwOnError: false,
        strict: false,
      });
    } catch {
      // keep existing
    }
  });

  return tpl.innerHTML;
}
