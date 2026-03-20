'use client';

import React, { ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: ReactNode;
    size?: 'sm' | 'md' | 'lg' | 'xl';
}

export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
}: ModalProps) {
  if (!isOpen) return null;

  const sizeClasses = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-4 backdrop-blur-sm sm:p-6">
      <div className="flex min-h-full items-start justify-center">
        <div
          className={`card flex max-h-[calc(100vh-2rem)] w-full flex-col shadow-2xl animate-scale-in sm:max-h-[calc(100vh-3rem)] ${sizeClasses[size]}`}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-6 py-5">
            <h2 className="text-xl font-chivo font-bold uppercase tracking-wider text-slate-100">
              {title}
            </h2>
            <button
              onClick={onClose}
              className="text-slate-400 transition-colors hover:text-slate-200"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto p-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
