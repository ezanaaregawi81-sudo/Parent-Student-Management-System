import { EmptyState } from './Notice';
import { tableHead } from './ui';

const gradeBadgeStyle = (grade) => {
  if (grade.startsWith('A')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (grade.startsWith('B')) return 'bg-school-blue-soft text-school-blue border-school-blue/25';
  if (grade.startsWith('C')) return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-school-soft text-slate-600 border-school-line';
};

const ReportCardTable = ({ cards, emptyText }) => {
  if (!cards || cards.length === 0) {
    return <EmptyState>{emptyText}</EmptyState>;
  }

  return (
    <div className="overflow-x-auto border border-school-line">
      <table className="w-full text-left text-sm text-slate-700">
        <thead className={tableHead}>
          <tr>
            <th className="px-5 py-3.5">Subject</th>
            <th className="px-5 py-3.5">Term</th>
            <th className="px-5 py-3.5">Grade</th>
            <th className="px-5 py-3.5">Teacher Comments</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-school-line bg-white">
          {cards.map((card) => (
            <tr key={card.id} className="hover:bg-school-soft transition-colors">
              <td className="px-5 py-4 font-semibold text-school-ink">{card.subject}</td>
              <td className="px-5 py-4 text-school-muted text-xs">{card.term}</td>
              <td className="px-5 py-4">
                <span className={`inline-block px-3 py-1 text-xs font-bold border ${gradeBadgeStyle(card.grade)}`}>
                  {card.grade}
                </span>
              </td>
              <td className="px-5 py-4 text-slate-600 text-xs max-w-xs leading-relaxed">
                {card.teacher_comments || 'No comments added.'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default ReportCardTable;
