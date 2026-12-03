import { useCallback, useEffect, useState } from 'react';
import {
  ClipboardList,
  FileText,
  Mail,
  MessageSquareWarning,
  Pencil,
  Save,
  Send,
  Trash2,
  UserCircle,
  Users,
} from 'lucide-react';
import api, { errorMessage } from '../api/api';
import { useAuth } from '../context/auth-context';
import Avatar from '../components/Avatar';
import { EmptyState, ErrorNotice, LoadingState, SuccessNotice } from '../components/Notice';
import PortalLayout from '../components/PortalLayout';
import Tabs from '../components/Tabs';
import {
  dangerButton,
  inputClass,
  labelClass,
  panelClass,
  primaryButton,
  secondaryButton,
  sectionTitle,
  tableHead,
} from '../components/ui';

const TABS = [
  { id: 'roster', label: 'Class Roster', icon: Users },
  { id: 'discipline', label: 'Discipline Notes', icon: ClipboardList },
  { id: 'report-card', label: 'Report Cards', icon: FileText },
  { id: 'my-profile', label: 'My Profile', icon: UserCircle },
];

const DISCIPLINE_CATEGORIES = [
  'Commendation',
  'Tardiness',
  'Classroom Disruption',
  'Incident',
  'Bullying',
];

const DISCIPLINE_STATUS = {
  DRAFT: { label: 'Draft', className: 'bg-school-soft text-slate-600 border-school-line' },
  PENDING_ADMIN_REVIEW: { label: 'With principal', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  APPROVED_PUBLISHED: { label: 'Published', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

const REPORT_CARD_STATUS = {
  DRAFT: { label: 'Returned for revision', className: 'bg-school-red-soft text-school-red-dark border-school-red/25' },
  TEACHER_SUBMITTED: { label: 'Awaiting approval', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  ADMIN_APPROVED: { label: 'Approved', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

const localToday = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
};

const StatusBadge = ({ status, map }) => {
  const entry = map[status] || { label: status, className: 'bg-school-soft text-slate-600 border-school-line' };
  return (
    <span className={`inline-flex px-2.5 py-1 text-[11px] font-bold border whitespace-nowrap ${entry.className}`}>
      {entry.label}
    </span>
  );
};

const StudentSelect = ({ students, value, onChange, error, disabled }) => (
  <div>
    <label className={labelClass} htmlFor="student-select">Student</label>
    <select
      id="student-select"
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      className={inputClass(error)}
    >
      <option value="">Select a student...</option>
      {students.map((student) => (
        <option key={student.student_id} value={student.student_id}>
          {student.full_name} ({student.grade_level})
        </option>
      ))}
    </select>
    {error && <p className="text-xs text-school-red mt-1">{error}</p>}
  </div>
);

const TeacherDashboard = () => {
  const { user, logout } = useAuth();

  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [rosterError, setRosterError] = useState('');
  const [activeTab, setActiveTab] = useState('roster');

  useEffect(() => {
    let active = true;
    const loadStudents = async () => {
      try {
        const response = await api.get('/api/teacher/my-students');
        if (active) setStudents(response.data);
      } catch (err) {
        if (active) setRosterError(errorMessage(err, 'Failed to load class roster. Please try again later.'));
      } finally {
        if (active) setLoadingStudents(false);
      }
    };
    loadStudents();
    return () => {
      active = false;
    };
  }, []);

  return (
    <PortalLayout
      eyebrow="Teacher portal"
      title="Teacher Portal"
      subtitle={`Welcome, ${user?.full_name || ''}`}
      user={user}
      onLogout={logout}
    >
      <Tabs tabs={TABS} active={activeTab} onChange={setActiveTab} />

      <div className={panelClass}>
        {activeTab === 'roster' && (
          <div className="space-y-6">
            <div>
              <h3 className={sectionTitle}>Class Roster</h3>
              <p className="text-xs text-school-muted">Students enrolled in your courses and their guardians</p>
            </div>

            {loadingStudents ? (
              <LoadingState label="Loading roster..." />
            ) : rosterError ? (
              <ErrorNotice>{rosterError}</ErrorNotice>
            ) : students.length === 0 ? (
              <EmptyState>No students are enrolled in your courses yet.</EmptyState>
            ) : (
              <div className="overflow-x-auto border border-school-line">
                <table className="w-full text-left text-sm text-slate-700">
                  <thead className={tableHead}>
                    <tr>
                      <th className="px-5 py-3.5">Student</th>
                      <th className="px-5 py-3.5">Grade</th>
                      <th className="px-5 py-3.5">Parent / Guardian</th>
                      <th className="px-5 py-3.5">Parent Contact</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-school-line bg-white">
                    {students.map((student) => (
                      <tr key={student.student_id} className="hover:bg-school-soft transition-colors">
                        <td className="px-5 py-4 font-semibold text-school-ink">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={student.full_name} size="xs" />
                            <span>{student.full_name}</span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className="px-2.5 py-1 bg-school-blue-soft text-school-blue border border-school-blue/25 text-xs font-bold">
                            {student.grade_level}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-slate-700">{student.parent_name}</td>
                        <td className="px-5 py-4 text-school-muted text-xs">
                          {student.parent_email ? (
                            <span className="flex items-center gap-1.5">
                              <Mail size={13} className="text-slate-400" />
                              {student.parent_email}
                            </span>
                          ) : (
                            <span className="text-slate-400">No contact on file</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'discipline' && <DisciplineNotes students={students} />}
        {activeTab === 'report-card' && <ReportCards students={students} />}
        {activeTab === 'my-profile' && <MyProfileForm user={user} />}
      </div>
    </PortalLayout>
  );
};

const emptyNote = () => ({ id: null, studentId: '', category: '', description: '', incidentDate: localToday() });

const DisciplineNotes = ({ students }) => {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState(emptyNote);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const loadNotes = useCallback(async () => {
    try {
      const response = await api.get('/api/teacher/discipline');
      setNotes(response.data);
      setLoadError('');
    } catch (err) {
      setLoadError(errorMessage(err, 'Could not load your discipline notes.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const updateField = (field, value) => setForm((previous) => ({ ...previous, [field]: value }));

  const validate = () => {
    const errors = {};
    if (!form.studentId) errors.studentId = 'Please select a student.';
    if (!form.category) errors.category = 'Please select a category.';
    if (form.incidentDate > localToday()) errors.incidentDate = 'The incident date cannot be in the future.';
    const description = form.description.trim();
    if (description.length < 10) errors.description = 'Description must be at least 10 characters.';
    if (description.length > 4000) errors.description = 'Description must be 4000 characters or fewer.';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const save = async (submitForReview) => {
    setSubmitError('');
    setSuccessMessage('');
    if (!validate()) return;

    setSaving(true);
    try {
      const payload = {
        category: form.category,
        description: form.description.trim(),
        incident_date: form.incidentDate || localToday(),
      };
      if (form.id) {
        await api.put(`/api/teacher/discipline/${form.id}`, payload);
        if (submitForReview) await api.patch(`/api/teacher/discipline/${form.id}/submit`);
      } else {
        await api.post('/api/teacher/discipline', {
          ...payload,
          student_id: Number(form.studentId),
          status: submitForReview ? 'PENDING_ADMIN_REVIEW' : 'DRAFT',
        });
      }
      setSuccessMessage(
        submitForReview
          ? 'Note sent to the principal for review.'
          : 'Draft saved. Submit it for review when it is ready.'
      );
      setForm(emptyNote());
      setFieldErrors({});
      await loadNotes();
    } catch (err) {
      setSubmitError(errorMessage(err, 'Failed to save the discipline note. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (note, action) => {
    setBusyId(note.id);
    setSubmitError('');
    setSuccessMessage('');
    try {
      if (action === 'submit') {
        await api.patch(`/api/teacher/discipline/${note.id}/submit`);
        setSuccessMessage('Note sent to the principal for review.');
      } else if (action === 'delete') {
        if (!window.confirm('Delete this draft? This cannot be undone.')) return;
        await api.delete(`/api/teacher/discipline/${note.id}`);
        setSuccessMessage('Draft deleted.');
        if (form.id === note.id) setForm(emptyNote());
      }
      await loadNotes();
    } catch (err) {
      setSubmitError(errorMessage(err, 'That action could not be completed. Please try again.'));
    } finally {
      setBusyId(null);
    }
  };

  const startEditing = (note) => {
    setForm({
      id: note.id,
      studentId: String(note.student_id),
      category: note.category,
      description: note.description,
      incidentDate: note.incident_date,
    });
    setFieldErrors({});
    setSuccessMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const categoryOptions = DISCIPLINE_CATEGORIES.includes(form.category) || !form.category
    ? DISCIPLINE_CATEGORIES
    : [form.category, ...DISCIPLINE_CATEGORIES];

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-8">
      <div className="space-y-6">
        <div>
          <h3 className={sectionTitle}>{form.id ? 'Edit Draft' : 'New Discipline / Behavior Note'}</h3>
          <p className="text-xs text-school-muted">
            Parents and students only see a note after the principal approves it.
          </p>
        </div>

        <form onSubmit={(event) => { event.preventDefault(); save(false); }} className="space-y-4" noValidate>
          <StudentSelect
            students={students}
            value={form.studentId}
            onChange={(value) => updateField('studentId', value)}
            error={fieldErrors.studentId}
            disabled={Boolean(form.id)}
          />

          <div>
            <label className={labelClass} htmlFor="note-category">Category</label>
            <select
              id="note-category"
              value={form.category}
              onChange={(event) => updateField('category', event.target.value)}
              className={inputClass(fieldErrors.category)}
            >
              <option value="">Select a category...</option>
              {categoryOptions.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
            {fieldErrors.category && <p className="text-xs text-school-red mt-1">{fieldErrors.category}</p>}
          </div>

          <div>
            <label className={labelClass} htmlFor="note-date">Incident Date</label>
            <input
              id="note-date"
              type="date"
              max={localToday()}
              value={form.incidentDate}
              onChange={(event) => updateField('incidentDate', event.target.value)}
              className={inputClass(fieldErrors.incidentDate)}
            />
            {fieldErrors.incidentDate && <p className="text-xs text-school-red mt-1">{fieldErrors.incidentDate}</p>}
          </div>

          <div>
            <label className={labelClass} htmlFor="note-description">Description / Notes</label>
            <textarea
              id="note-description"
              value={form.description}
              onChange={(event) => updateField('description', event.target.value)}
              rows={5}
              maxLength={4000}
              className={inputClass(fieldErrors.description)}
              placeholder="Describe what happened..."
            />
            {fieldErrors.description && <p className="text-xs text-school-red mt-1">{fieldErrors.description}</p>}
          </div>

          <ErrorNotice>{submitError}</ErrorNotice>
          <SuccessNotice>{successMessage}</SuccessNotice>

          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={saving} className={secondaryButton}>
              <Save size={14} />
              <span>Save Draft</span>
            </button>
            <button type="button" disabled={saving} onClick={() => save(true)} className={primaryButton}>
              <Send size={14} />
              <span>{saving ? 'Saving...' : 'Submit for Review'}</span>
            </button>
            {form.id && (
              <button
                type="button"
                onClick={() => { setForm(emptyNote()); setFieldErrors({}); }}
                className="px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-school-muted hover:text-school-ink cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="space-y-4">
        <div>
          <h3 className={sectionTitle}>My Notes</h3>
          <p className="text-xs text-school-muted">Drafts can be edited until you submit them</p>
        </div>

        {loading ? (
          <LoadingState label="Loading your notes..." />
        ) : loadError ? (
          <ErrorNotice>{loadError}</ErrorNotice>
        ) : notes.length === 0 ? (
          <EmptyState>You have not logged any notes yet.</EmptyState>
        ) : (
          <ul className="space-y-3">
            {notes.map((note) => (
              <li key={note.id} className="p-4 border border-school-line bg-white space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-school-ink">{note.student_name}</p>
                    <p className="text-xs text-school-muted">{note.category} · {note.incident_date}</p>
                  </div>
                  <StatusBadge status={note.status} map={DISCIPLINE_STATUS} />
                </div>
                <p className="text-sm text-slate-700 whitespace-pre-line">{note.description}</p>
                {note.status === 'DRAFT' && note.admin_note && (
                  <div className="p-3 bg-amber-50 border border-amber-200 text-xs text-amber-800 flex gap-2">
                    <MessageSquareWarning size={14} className="flex-shrink-0 mt-0.5" />
                    <span><strong>Returned by the principal:</strong> {note.admin_note}</span>
                  </div>
                )}
                {note.status === 'DRAFT' && (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => startEditing(note)} className={secondaryButton}>
                      <Pencil size={13} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === note.id}
                      onClick={() => runAction(note, 'submit')}
                      className={primaryButton}
                    >
                      <Send size={13} />
                      <span>Submit</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === note.id}
                      onClick={() => runAction(note, 'delete')}
                      className={dangerButton}
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

const ReportCards = ({ students }) => {
  const [studentId, setStudentId] = useState('');
  const [term, setTerm] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [comments, setComments] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cards, setCards] = useState([]);
  const [loadingCards, setLoadingCards] = useState(true);
  const [cardsError, setCardsError] = useState('');

  const loadCards = useCallback(async () => {
    try {
      const response = await api.get('/api/teacher/report-cards');
      setCards(response.data);
      setCardsError('');
    } catch (err) {
      setCardsError(errorMessage(err, 'Could not load your submitted grades.'));
    } finally {
      setLoadingCards(false);
    }
  }, []);

  useEffect(() => {
    loadCards();
  }, [loadCards]);

  const validate = () => {
    const errors = {};
    if (!studentId) errors.studentId = 'Please select a student.';
    if (!term.trim()) errors.term = 'Term is required (e.g. "Fall 2024").';
    if (!subject.trim()) errors.subject = 'Subject is required.';
    if (!grade.trim()) errors.grade = 'Grade is required.';
    else if (grade.trim().length > 10) errors.grade = 'Grade should be short (e.g. "A", "B+", "92").';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    setSuccessMessage('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await api.post('/api/teacher/report-card', {
        student_id: Number(studentId),
        term: term.trim(),
        subject: subject.trim(),
        grade: grade.trim(),
        teacher_comments: comments.trim() || null,
      });
      setSuccessMessage('Grade submitted. It will be visible once the principal approves it.');
      setGrade('');
      setComments('');
      setFieldErrors({});
      await loadCards();
    } catch (err) {
      setSubmitError(errorMessage(err, 'Failed to submit report card. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const editCard = (card) => {
    setStudentId(String(card.student_id));
    setTerm(card.term);
    setSubject(card.subject);
    setGrade(card.grade);
    setComments(card.teacher_comments || '');
    setSuccessMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-10">
      <div className="space-y-6 max-w-xl">
        <div>
          <h3 className={sectionTitle}>Submit / Update a Grade</h3>
          <p className="text-xs text-school-muted">
            Submitting a grade for an existing student, term and subject replaces it and sends it back for approval.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <StudentSelect students={students} value={studentId} onChange={setStudentId} error={fieldErrors.studentId} />

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass} htmlFor="card-term">Term</label>
              <input
                id="card-term"
                type="text"
                maxLength={40}
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Fall 2024"
                className={inputClass(fieldErrors.term)}
              />
              {fieldErrors.term && <p className="text-xs text-school-red mt-1">{fieldErrors.term}</p>}
            </div>
            <div>
              <label className={labelClass} htmlFor="card-subject">Subject</label>
              <input
                id="card-subject"
                type="text"
                maxLength={80}
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder="Mathematics"
                className={inputClass(fieldErrors.subject)}
              />
              {fieldErrors.subject && <p className="text-xs text-school-red mt-1">{fieldErrors.subject}</p>}
            </div>
          </div>

          <div>
            <label className={labelClass} htmlFor="card-grade">Grade</label>
            <input
              id="card-grade"
              type="text"
              maxLength={10}
              value={grade}
              onChange={(event) => setGrade(event.target.value)}
              placeholder="A-"
              className={inputClass(fieldErrors.grade)}
            />
            {fieldErrors.grade && <p className="text-xs text-school-red mt-1">{fieldErrors.grade}</p>}
          </div>

          <div>
            <label className={labelClass} htmlFor="card-comments">Teacher Comments (optional)</label>
            <textarea
              id="card-comments"
              value={comments}
              onChange={(event) => setComments(event.target.value)}
              rows={3}
              maxLength={4000}
              className={inputClass()}
              placeholder="Optional comments for the student and family..."
            />
          </div>

          <ErrorNotice>{submitError}</ErrorNotice>
          <SuccessNotice>{successMessage}</SuccessNotice>

          <button type="submit" disabled={submitting} className={primaryButton}>
            <Send size={14} />
            <span>{submitting ? 'Submitting...' : 'Submit Grade'}</span>
          </button>
        </form>
      </div>

      <div className="space-y-4">
        <div>
          <h3 className={sectionTitle}>Grades I Have Submitted</h3>
          <p className="text-xs text-school-muted">Grades the principal returns for revision are marked below</p>
        </div>
        {loadingCards ? (
          <LoadingState label="Loading grades..." />
        ) : cardsError ? (
          <ErrorNotice>{cardsError}</ErrorNotice>
        ) : cards.length === 0 ? (
          <EmptyState>No grades submitted yet.</EmptyState>
        ) : (
          <div className="overflow-x-auto border border-school-line">
            <table className="w-full text-left text-sm text-slate-700">
              <thead className={tableHead}>
                <tr>
                  <th className="px-5 py-3.5">Student</th>
                  <th className="px-5 py-3.5">Term</th>
                  <th className="px-5 py-3.5">Subject</th>
                  <th className="px-5 py-3.5">Grade</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-school-line bg-white">
                {cards.map((card) => (
                  <tr key={card.id}>
                    <td className="px-5 py-3 font-semibold text-school-ink">{card.student_name}</td>
                    <td className="px-5 py-3 text-xs text-school-muted">{card.term}</td>
                    <td className="px-5 py-3">{card.subject}</td>
                    <td className="px-5 py-3 font-bold">{card.grade}</td>
                    <td className="px-5 py-3"><StatusBadge status={card.status} map={REPORT_CARD_STATUS} /></td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => editCard(card)}
                        className="text-xs font-bold text-school-blue hover:text-school-blue-dark cursor-pointer"
                      >
                        Update
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

const MyProfileForm = ({ user }) => {
  const [phone, setPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchProfile = async () => {
      try {
        const response = await api.get('/api/teacher/my-profile');
        if (!active) return;
        setPhone(response.data.phone || '');
        setContactEmail(response.data.contact_email || '');
        setBio(response.data.bio || '');
      } catch (err) {
        if (active) setLoadError(errorMessage(err, 'Failed to load your profile.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchProfile();
    return () => {
      active = false;
    };
  }, []);

  const validate = () => {
    const errors = {};
    if (!phone.trim()) errors.phone = 'Phone number is required.';
    if (contactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      errors.contactEmail = 'Please enter a valid email address, or leave it blank.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    setSuccessMessage('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await api.put('/api/teacher/my-profile', {
        phone: phone.trim(),
        contact_email: contactEmail.trim() || null,
        bio: bio.trim() || null,
      });
      setSuccessMessage('Your profile has been updated. Parents and students will see these details on the Course Load page.');
    } catch (err) {
      setSubmitError(errorMessage(err, 'Failed to update your profile. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading your profile..." />;

  return (
    <div className="space-y-6 max-w-xl">
      <div className="flex items-center gap-4">
        <Avatar name={user?.full_name} size="lg" />
        <div>
          <h3 className={sectionTitle}>My Public Profile</h3>
          <p className="text-xs text-school-muted">
            Shown to parents and students when they view a course you teach.
          </p>
        </div>
      </div>

      <ErrorNotice>{loadError}</ErrorNotice>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label className={labelClass} htmlFor="profile-phone">Phone Number</label>
          <input
            id="profile-phone"
            type="text"
            maxLength={40}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="555-0142"
            className={inputClass(fieldErrors.phone)}
          />
          {fieldErrors.phone && <p className="text-xs text-school-red mt-1">{fieldErrors.phone}</p>}
        </div>

        <div>
          <label className={labelClass} htmlFor="profile-email">Contact Email (optional)</label>
          <input
            id="profile-email"
            type="email"
            maxLength={254}
            value={contactEmail}
            onChange={(event) => setContactEmail(event.target.value)}
            placeholder="you@school.edu"
            className={inputClass(fieldErrors.contactEmail)}
          />
          {fieldErrors.contactEmail && <p className="text-xs text-school-red mt-1">{fieldErrors.contactEmail}</p>}
          <p className="text-[11px] text-slate-400 mt-1">Leave blank to show your school account email instead.</p>
        </div>

        <div>
          <label className={labelClass} htmlFor="profile-bio">About / Description</label>
          <textarea
            id="profile-bio"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            rows={4}
            maxLength={4000}
            className={inputClass()}
            placeholder="A short bio parents and students will see on your course cards..."
          />
        </div>

        <ErrorNotice>{submitError}</ErrorNotice>
        <SuccessNotice>{successMessage}</SuccessNotice>

        <button type="submit" disabled={submitting} className={primaryButton}>
          <Send size={14} />
          <span>{submitting ? 'Saving...' : 'Save Profile'}</span>
        </button>
      </form>
    </div>
  );
};

export default TeacherDashboard;
