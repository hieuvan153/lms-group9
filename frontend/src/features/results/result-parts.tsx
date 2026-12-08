import React from 'react';

/** A status pill with its dot: `kind` is one of the `.badge-*` classes of `src/index.css`. */
export function Pill({
  label,
  kind,
}: {
  label: string;
  kind: 'active' | 'suspended' | 'closed' | 'withdrawn' | 'info';
}) {
  const className = kind === 'info' ? 'badge bg-[#E3ECF7] text-[#1F4B7A]' : `badge badge-${kind}`;
  return (
    <span className={`${className} whitespace-nowrap`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
      {label}
    </span>
  );
}

/** The pink head card of Sprint 1 with an eyebrow, the title, one line and the actions. */
export function HeadCard({
  eyebrow,
  title,
  badge,
  line,
  actions,
}: {
  eyebrow: React.ReactNode;
  title: string;
  badge?: React.ReactNode;
  line?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 mb-6 shadow-xs flex flex-col md:flex-row md:items-end justify-between gap-4">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-[#79152E] mb-1">{eyebrow}</div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2 break-words">
          {title}
        </h1>
        {badge && <div className="mb-1.5">{badge}</div>}
        {line && <p className="m-0 text-xs sm:text-sm text-gray-600">{line}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap md:justify-end">{actions}</div>}
    </div>
  );
}

export const TABLE_CARD = 'bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden';
export const TH = 'py-3 px-4 text-[11px] font-semibold text-[#4B5563] uppercase tracking-wider';
export const NOTICE_AMBER =
  'bg-[#FEF3E2] border border-[#F6D9A8] text-[#8A4B0B] text-xs font-semibold px-4 py-3 rounded-xl mb-4 shadow-xs';
export const NOTICE_INFO =
  'bg-[#E3ECF7] border border-[#C5D6EC] text-[#1F4B7A] text-xs font-semibold px-4 py-3 rounded-xl mb-4 shadow-xs';
export const NOTICE_GREEN =
  'bg-[#E3F3E8] border border-[#B9DEC5] text-[#1F6B3B] text-xs font-semibold px-4 py-3 rounded-xl mb-4 shadow-xs';
export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-1.5 min-h-11 bg-[#79152E] hover:bg-[#621024] text-white px-4 rounded-[10px] text-xs font-semibold shadow-xs transition-colors cursor-pointer';
export const BTN_OUTLINE =
  'inline-flex items-center justify-center gap-1.5 min-h-11 bg-white border border-[#D4A4B1] text-[#79152E] hover:bg-[#FAEDEF] px-4 rounded-[10px] text-xs font-semibold shadow-xs transition-colors cursor-pointer';
