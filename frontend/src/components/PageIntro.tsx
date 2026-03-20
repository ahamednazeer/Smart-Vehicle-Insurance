import React, { ReactNode } from 'react';

interface PageIntroProps {
  eyebrow: string;
  title: string;
  description: string;
  meta?: ReactNode;
}

export function PageIntro({
  eyebrow,
  title,
  description,
  meta,
}: PageIntroProps) {
  return (
    <div className="page-intro">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <p className="page-eyebrow">{eyebrow}</p>
          <div className="space-y-1">
            <h1 className="page-title">{title}</h1>
            <p className="page-description">{description}</p>
          </div>
        </div>
        {meta ? <div className="page-meta">{meta}</div> : null}
      </div>
    </div>
  );
}
