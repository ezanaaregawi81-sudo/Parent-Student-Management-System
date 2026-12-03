export const inputClass = (hasError = false) =>
  `w-full bg-white border min-h-12 px-3.5 py-3 text-sm text-school-ink focus:outline-none focus:border-school-blue focus:ring-[3px] focus:ring-school-blue/15 disabled:bg-school-soft disabled:text-school-muted ${
    hasError ? 'border-school-red' : 'border-school-input'
  }`;

export const labelClass = 'block text-xs font-bold text-school-ink mb-2';

export const primaryButton =
  'flex items-center justify-center gap-2 px-5 py-2.5 bg-school-blue hover:bg-school-blue-dark text-white text-[11px] font-extrabold uppercase tracking-[0.12em] transition-all hover:-translate-y-0.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0';

export const secondaryButton =
  'flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-school-line text-school-ink hover:border-school-blue hover:text-school-blue text-[11px] font-extrabold uppercase tracking-[0.12em] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const dangerButton =
  'flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-school-line text-school-ink hover:border-school-red hover:text-school-red text-[11px] font-extrabold uppercase tracking-[0.12em] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const panelClass =
  'bg-white border border-school-line border-t-[3px] border-t-school-red p-6 min-h-[350px] shadow-card';

export const sectionTitle = 'text-xl font-extrabold tracking-[-0.04em] text-school-ink';

export const tableHead =
  'bg-school-soft text-school-muted uppercase text-[10px] font-extrabold tracking-[0.16em] border-b border-school-line';
