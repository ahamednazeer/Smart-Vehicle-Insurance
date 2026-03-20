import React, { ReactNode } from 'react';

interface PanelHeaderProps {
  title: string;
  description?: string;
  meta?: ReactNode;
}

export function PanelHeader({
  title,
  description,
  meta,
}: PanelHeaderProps) {
  return (
    <div className="panel-header">
      <div className="space-y-1">
        <h2 className="panel-title">{title}</h2>
        {description ? <p className="panel-description">{description}</p> : null}
      </div>
      {meta ? <div className="panel-meta">{meta}</div> : null}
    </div>
  );
}
