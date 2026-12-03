import { useEffect, useState } from 'react';
import { Calendar, Check, CheckCircle2, Clock, CornerUpLeft, Send, UserCog, X } from 'lucide-react';
import api, { errorMessage } from '../../api/api';
import Avatar from '../../components/Avatar';
import { EmptyState, ErrorNotice, LoadingState, SuccessNotice } from '../../components/Notice';
import { dangerButton, inputClass, primaryButton } from '../../components/ui';

const cardClass = 'bg-white border border-school-line border-t-[3px] border-t-school-red p-6 shadow-card space-y-6';

const QueueHeader = ({ icon: Icon, title, description, count }) => (
  <div className="flex items-center justify-between gap-4 border-b border-school-line pb-4">
    <div>
      <h2 className="text-xl font-extrabold tracking-[-0.04em] text-school-ink flex items-center gap-2">
        {Icon && <Icon className="text-school-blue" size={20} />}
        <span>{title}</span>
      </h2>
      <p className="text-xs text-school-muted mt-0.5">{description}</p>
    </div>
    <span className="px-3 py-1 bg-school-blue-soft text-school-blue border border-school-blue/25 text-[11px] font-extrabold uppercase tracking-[0.08em] whitespace-nowrap">
      {count} Pending
    </span>
  </div>
);

const ApprovalQueues = ({ onCountChange }) => {
  const [discipline, setDiscipline] = useState([]);
  const [bioRequests, setBioRequests] = useState([]);
  const [reportCards, setReportCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [toast, setToast] = useState('');
  const [busyKey, setBusyKey] = useState(null);
  const [returningId, setReturningId] = useState(null);
  const [returnNote, setReturnNote] = useState('');

  useEffect(() => {
    let active = true;
    const loadQueues = async () => {
      const [disciplineResult, bioResult, reportCardResult] = await Promise.allSettled([
        api.get('/api/admin/discipline-queue'),
        api.get('/api/admin/bio-change-requests'),
        api.get('/api/admin/report-card-queue'),
      ]);
      if (!active) return;
      if (disciplineResult.status === 'fulfilled') setDiscipline(disciplineResult.value.data);
      if (bioResult.status === 'fulfilled') setBioRequests(bioResult.value.data);
      if (reportCardResult.status === 'fulfilled') setReportCards(reportCardResult.value.data);
      if ([disciplineResult, bioResult, reportCardResult].some((result) => result.status === 'rejected')) {
        setLoadError('Some approval queues could not be loaded. Refresh the page to retry.');
      }
      setLoading(false);
    };
    loadQueues();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    onCountChange(discipline.length + bioRequests.length + reportCards.length);
  }, [discipline.length, bioRequests.length, reportCards.length, onCountChange]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const run = async (key, request, onSuccess, successMessage) => {
    setBusyKey(key);
    setActionError('');
    try {
      await request();
      onSuccess();
      setToast(successMessage);
    } catch (err) {
      setActionError(errorMessage(err, 'That action could not be completed. Please try again.'));
    } finally {
      setBusyKey(null);
    }
  };

  const approveDiscipline = (item) =>
    run(
      `discipline-${item.id}`,
      () => api.patch(`/api/admin/discipline/${item.id}/approve`),
      () => setDiscipline((previous) => previous.filter((entry) => entry.id !== item.id)),
      `Note for ${item.student_name} published to the student and family.`
    );

  const returnDiscipline = (item) =>
    run(
      `discipline-${item.id}`,
      () => api.patch(`/api/admin/discipline/${item.id}/reject`, { note: returnNote.trim() || null }),
      () => {
        setDiscipline((previous) => previous.filter((entry) => entry.id !== item.id));
        setReturningId(null);
        setReturnNote('');
      },
      `Note returned to ${item.teacher_name}.`
    );

  const reportCardAction = (card, action) =>
    run(
      `card-${card.id}`,
      () => api.patch(`/api/admin/report-card/${card.id}/${action}`),
      () => setReportCards((previous) => previous.filter((entry) => entry.id !== card.id)),
      action === 'approve'
        ? 'Report card approved and published to the student and family.'
        : 'Report card returned to the teacher for revision.'
    );

  const bioAction = (request, action) =>
    run(
      `bio-${request.student_id}`,
      () => api.patch(`/api/admin/bio-change/${request.student_id}/${action}`),
      () => setBioRequests((previous) => previous.filter((entry) => entry.student_id !== request.student_id)),
      action === 'approve'
        ? `Profile update for ${request.current_full_name} applied.`
        : `Profile update request for ${request.current_full_name} rejected.`
    );

  if (loading) return <LoadingState label="Loading approval queues..." />;

  return (
    <div className="space-y-6">
      <SuccessNotice>{toast}</SuccessNotice>
      <ErrorNotice>{loadError}</ErrorNotice>
      <ErrorNotice>{actionError}</ErrorNotice>

      <div className={cardClass}>
        <QueueHeader
          icon={Clock}
          title="Discipline Notes"
          description="Teacher notes waiting for review before families can see them"
          count={discipline.length}
        />
        {discipline.length === 0 ? (
          <EmptyState>All submitted discipline notes have been reviewed.</EmptyState>
        ) : (
          <div className="space-y-4">
            {discipline.map((item) => (
              <div key={item.id} className="p-5 border border-school-line space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold">
                    {item.category}
                  </span>
                  <span className="text-xs text-school-muted flex items-center gap-1">
                    <Calendar size={13} className="text-slate-400" />
                    <span>{item.incident_date}</span>
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Avatar name={item.student_name} size="sm" />
                  <div>
                    <p className="text-base font-bold text-school-ink">
                      {item.student_name}{' '}
                      <span className="text-xs text-school-blue font-normal">{item.grade_level}</span>
                    </p>
                    <p className="text-xs text-school-muted">Logged by {item.teacher_name}</p>
                  </div>
                </div>
                <p className="bg-school-soft p-3.5 border border-school-line text-sm text-slate-700 whitespace-pre-line">
                  {item.description}
                </p>

                {returningId === item.id ? (
                  <div className="space-y-3">
                    <textarea
                      value={returnNote}
                      onChange={(event) => setReturnNote(event.target.value)}
                      rows={3}
                      maxLength={4000}
                      placeholder="Tell the teacher what to change (optional)"
                      className={inputClass()}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyKey === `discipline-${item.id}`}
                        onClick={() => returnDiscipline(item)}
                        className={dangerButton}
                      >
                        <CornerUpLeft size={14} />
                        <span>Return to Teacher</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setReturningId(null); setReturnNote(''); }}
                        className="px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-school-muted hover:text-school-ink cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyKey === `discipline-${item.id}`}
                      onClick={() => approveDiscipline(item)}
                      className={primaryButton}
                    >
                      <Send size={14} />
                      <span>Approve & Publish</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setReturningId(item.id); setReturnNote(''); }}
                      className={dangerButton}
                    >
                      <CornerUpLeft size={14} />
                      <span>Return to Teacher</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={cardClass}>
        <QueueHeader
          title="Report Cards"
          description="Teacher-submitted grades waiting for approval"
          count={reportCards.length}
        />
        {reportCards.length === 0 ? (
          <EmptyState>No report cards awaiting review.</EmptyState>
        ) : (
          <div className="space-y-3">
            {reportCards.map((card) => (
              <div key={card.id} className="flex flex-col gap-3 border border-school-line p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-school-ink">{card.student_name} · {card.grade_level}</p>
                  <p className="text-sm text-slate-600">{card.term} · {card.subject} · Grade {card.grade}</p>
                  {card.teacher_comments && <p className="mt-1 text-sm text-school-muted">{card.teacher_comments}</p>}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busyKey === `card-${card.id}`}
                    onClick={() => reportCardAction(card, 'approve')}
                    className={primaryButton}
                  >
                    <Check size={14} />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `card-${card.id}`}
                    onClick={() => reportCardAction(card, 'reject')}
                    className={dangerButton}
                  >
                    <CornerUpLeft size={14} />
                    <span>Return</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={cardClass}>
        <QueueHeader
          icon={UserCog}
          title="Student Profile Changes"
          description="Students asking to update the name or email on file"
          count={bioRequests.length}
        />
        {bioRequests.length === 0 ? (
          <EmptyState>
            <CheckCircle2 size={24} className="mx-auto mb-2 text-emerald-500 opacity-70" />
            No pending profile change requests.
          </EmptyState>
        ) : (
          <div className="space-y-4">
            {bioRequests.map((request) => (
              <div
                key={request.student_id}
                className="p-5 border border-school-line flex flex-col md:flex-row md:items-center justify-between gap-5"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={request.current_full_name} size="sm" />
                    <p className="text-base font-bold text-school-ink">{request.current_full_name}</p>
                    <span className="text-xs text-school-muted">{request.grade_level}</span>
                  </div>
                  <div className="bg-school-soft p-3.5 border border-school-line text-xs text-slate-700 space-y-1">
                    <div>
                      <span className="text-slate-400">Name: </span>
                      <span className="line-through text-slate-400">{request.current_full_name}</span>
                      {' → '}
                      <span className="text-school-blue font-semibold">
                        {request.requested_changes?.full_name || '(unchanged)'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Email: </span>
                      <span className="line-through text-slate-400">{request.current_email}</span>
                      {' → '}
                      <span className="text-school-blue font-semibold">
                        {request.requested_changes?.email || '(unchanged)'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex md:flex-col gap-2">
                  <button
                    type="button"
                    disabled={busyKey === `bio-${request.student_id}`}
                    onClick={() => bioAction(request, 'approve')}
                    className={primaryButton}
                  >
                    <Check size={14} />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `bio-${request.student_id}`}
                    onClick={() => bioAction(request, 'reject')}
                    className={dangerButton}
                  >
                    <X size={14} />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ApprovalQueues;
