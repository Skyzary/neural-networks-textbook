import React, { useMemo } from 'react';
import { sanitizeAndHydrateRichHtml } from '../utils/lectureHtml';

interface RichLectureRendererProps {
  html: string;
}

export const RichLectureRenderer: React.FC<RichLectureRendererProps> = ({ html }) => {
  const safeHtml = useMemo(() => sanitizeAndHydrateRichHtml(html), [html]);

  return (
    <div
      className="rich-lecture-content rounded-2xl border border-stone-200/90 bg-white p-6 sm:p-8 shadow-xs"
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
};
