import React from 'react';

interface StatusBadgeProps {
    status: string;
    className?: string;
}

const statusStyles: Record<string, string> = {
    ACTIVE: 'text-green-400 bg-green-950/50 border-green-800',
    INACTIVE: 'text-red-400 bg-red-950/50 border-red-800',
    PENDING: 'text-yellow-400 bg-yellow-950/50 border-yellow-800',
    APPROVED: 'text-green-400 bg-green-950/50 border-green-800',
    REJECTED: 'text-red-400 bg-red-950/50 border-red-800',
    PROCESSING: 'text-blue-400 bg-blue-950/50 border-blue-800',
    CREATED: 'text-slate-300 bg-slate-900/70 border-slate-700',
    AI_PROCESSING: 'text-blue-400 bg-blue-950/50 border-blue-800',
    AI_COMPLETED: 'text-indigo-300 bg-indigo-950/60 border-indigo-700',
    AI_FAILED: 'text-red-300 bg-red-950/50 border-red-800',
    STAFF_REVIEW: 'text-amber-300 bg-amber-950/50 border-amber-700',
    BANK_DETAILS_PENDING: 'text-yellow-300 bg-yellow-950/50 border-yellow-700',
    BANK_DETAILS_SUBMITTED: 'text-cyan-300 bg-cyan-950/50 border-cyan-800',
    SETTLED: 'text-green-400 bg-green-950/50 border-green-800',
    COMPLETED: 'text-green-300 bg-green-950/60 border-green-700',
    ADMIN: 'text-purple-400 bg-purple-950/50 border-purple-800',
    CUSTOMER: 'text-blue-400 bg-blue-950/50 border-blue-800',
    STAFF: 'text-pink-400 bg-pink-950/50 border-pink-800',
    LOW: 'text-green-400 bg-green-950/50 border-green-800',
    MEDIUM: 'text-yellow-400 bg-yellow-950/50 border-yellow-800',
    HIGH: 'text-orange-400 bg-orange-950/50 border-orange-800',
    MINOR: 'text-green-400 bg-green-950/50 border-green-800',
    MODERATE: 'text-yellow-300 bg-yellow-950/50 border-yellow-800',
    SEVERE: 'text-red-400 bg-red-950/50 border-red-800',
    QUEUED: 'text-cyan-300 bg-cyan-950/50 border-cyan-800',
    FAILED: 'text-red-400 bg-red-950/50 border-red-800',
    CRITICAL: 'text-red-400 bg-red-950/50 border-red-800',
};

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
    const style = statusStyles[status] || 'text-slate-400 bg-slate-950/50 border-slate-800';

    return (
        <span
            className={`inline-flex items-center gap-2 px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.18em] border ${style} ${className}`}
        >
            <span className="h-1.5 w-1.5 bg-current" />
            {status.replace(/_/g, ' ')}
        </span>
    );
}
