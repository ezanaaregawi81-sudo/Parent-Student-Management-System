import { AlertTriangle, Calendar, CheckCircle2, Clock } from 'lucide-react';
import { EmptyState } from './Notice';

const categoryBadge = (category) => {
  const value = (category || '').toLowerCase();
  if (value.includes('commendation') || value.includes('praise') || value.includes('positive')) {
    return {
      className: 'bg-emerald-50 border-emerald-200 text-emerald-700',
      icon: <CheckCircle2 size={16} className="text-emerald-600" />,
    };
  }
  if (value.includes('tardiness') || value.includes('note') || value.includes('warning')) {
    return {
      className: 'bg-amber-50 border-amber-200 text-amber-700',
      icon: <Clock size={16} className="text-amber-600" />,
    };
  }
  return {
    className: 'bg-school-red-soft border-school-red/25 text-school-red-dark',
    icon: <AlertTriangle size={16} className="text-school-red" />,
  };
};

const DisciplineTimeline = ({ logs, emptyText }) => {
  if (!logs || logs.length === 0) {
    return <EmptyState>{emptyText}</EmptyState>;
  }

  return (
    <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-school-line">
      {logs.map((log) => {
        const badge = categoryBadge(log.category);
        return (
          <div key={log.id} className="relative group">
            <div className="absolute -left-6 top-1 w-4 h-4 rounded-full bg-white border-2 border-school-blue group-hover:scale-110 transition-transform"></div>

            <div className="p-5 bg-white border border-school-line space-y-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`inline-flex items-center space-x-1.5 px-3 py-1 text-xs font-semibold border ${badge.className}`}>
                  {badge.icon}
                  <span>{log.category}</span>
                </span>
                <span className="text-xs text-school-muted flex items-center space-x-1">
                  <Calendar size={13} className="text-slate-400" />
                  <span>{log.incident_date}</span>
                </span>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed bg-school-soft p-3 border border-school-line whitespace-pre-line">
                {log.description}
              </p>

              <div className="flex items-center justify-between text-xs text-school-muted pt-1">
                <span>Logged by: {log.logged_by_teacher}</span>
                <span className="text-emerald-600 font-medium text-[11px] flex items-center space-x-1">
                  <CheckCircle2 size={12} />
                  <span>Approved by the principal</span>
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default DisciplineTimeline;
