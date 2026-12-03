import { AlertCircle, CheckCircle2 } from 'lucide-react';

export const ErrorNotice = ({ children }) =>
  children ? (
    <div
      role="alert"
      className="p-3 bg-school-red-soft border border-school-red/20 border-l-[3px] border-l-school-red flex items-center gap-2 text-xs text-school-red-dark"
    >
      <AlertCircle size={14} className="flex-shrink-0" />
      <span>{children}</span>
    </div>
  ) : null;

export const SuccessNotice = ({ children }) =>
  children ? (
    <div
      role="status"
      className="p-3 bg-emerald-50 border border-emerald-200 border-l-[3px] border-l-emerald-600 flex items-center gap-2 text-xs text-emerald-700"
    >
      <CheckCircle2 size={14} className="flex-shrink-0" />
      <span>{children}</span>
    </div>
  ) : null;

export const LoadingState = ({ label }) => (
  <div className="py-12 text-center text-school-muted flex flex-col items-center space-y-3">
    <div className="w-8 h-8 border-2 border-school-blue border-t-transparent rounded-full animate-spin"></div>
    <p className="text-sm">{label}</p>
  </div>
);

export const EmptyState = ({ children }) => (
  <div className="py-12 px-4 text-center text-sm text-school-muted bg-school-soft border border-school-line">
    {children}
  </div>
);
