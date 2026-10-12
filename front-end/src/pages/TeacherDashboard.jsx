import { useEffect, useState } from 'react';
import { useAuth } from '../context/auth-context';
import api from '../api/api';
import PortalLayout from '../components/PortalLayout';
import Avatar from '../components/Avatar';
import {
  Users,
  ClipboardList,
  FileText,
  Mail,
  AlertCircle,
  CheckCircle2,
  Send,
  UserCircle,
} from 'lucide-react';

const DISCIPLINE_CATEGORIES = [
  'Commendation',
  'Tardiness',
  'Classroom Disruption',
  'Incident',
  'Bullying',
];

/**
 * TeacherDashboard Component:
 * 1. Class Roster tab - lists students with their parent's contact info.
 * 2. Log Discipline Note tab - form to draft a daily discipline/behavior note for a student.
 * 3. Report Card tab - form to submit/update a term grade for a student.
 * 4. My Profile tab - the teacher's public contact profile.
 */
const TeacherDashboard = () => {
  const { user, logout } = useAuth();

  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [rosterError, setRosterError] = useState('');
  const [activeTab, setActiveTab] = useState('roster'); // 'roster' | 'discipline' | 'report-card'

  useEffect(() => {
    let active = true;
    const loadStudents = async () => {
      try {
        const response = await api.get('/api/teacher/my-students');
        if (active) setStudents(response.data);
      } catch (err) {
        console.error('Error fetching students:', err);
        if (active) {
          setRosterError(
            err.response?.data?.detail || 'Failed to load class roster. Please try again later.'
          );
        }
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

        {/* TAB NAVIGATION BAR */}
        <div className="flex border-b border-school-line gap-1 sm:gap-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab('roster')}
            className={`flex items-center space-x-2 px-5 py-3.5 text-[11px] font-extrabold uppercase tracking-[0.12em] transition-colors border-b-[3px] cursor-pointer whitespace-nowrap ${
              activeTab === 'roster'
                ? 'bg-white text-school-red border-school-red'
                : 'text-school-muted hover:text-school-ink border-transparent hover:bg-white/70'
            }`}
          >
            <Users size={18} />
            <span>Class Roster</span>
          </button>

          <button
            onClick={() => setActiveTab('discipline')}
            className={`flex items-center space-x-2 px-5 py-3.5 text-[11px] font-extrabold uppercase tracking-[0.12em] transition-colors border-b-[3px] cursor-pointer whitespace-nowrap ${
              activeTab === 'discipline'
                ? 'bg-white text-school-red border-school-red'
                : 'text-school-muted hover:text-school-ink border-transparent hover:bg-white/70'
            }`}
          >
            <ClipboardList size={18} />
            <span>Log Discipline Note</span>
          </button>

          <button
            onClick={() => setActiveTab('report-card')}
            className={`flex items-center space-x-2 px-5 py-3.5 text-[11px] font-extrabold uppercase tracking-[0.12em] transition-colors border-b-[3px] cursor-pointer whitespace-nowrap ${
              activeTab === 'report-card'
                ? 'bg-white text-school-red border-school-red'
                : 'text-school-muted hover:text-school-ink border-transparent hover:bg-white/70'
            }`}
          >
            <FileText size={18} />
            <span>Report Card</span>
          </button>

          <button
            onClick={() => setActiveTab('my-profile')}
            className={`flex items-center space-x-2 px-5 py-3.5 text-[11px] font-extrabold uppercase tracking-[0.12em] transition-colors border-b-[3px] cursor-pointer whitespace-nowrap ${
              activeTab === 'my-profile'
                ? 'bg-white text-school-red border-school-red'
                : 'text-school-muted hover:text-school-ink border-transparent hover:bg-white/70'
            }`}
          >
            <UserCircle size={18} />
            <span>My Profile</span>
          </button>
        </div>

        {/* TAB CONTENT AREA */}
        <div className="bg-white border border-school-line border-t-[3px] border-t-school-red p-6 min-h-[350px] shadow-card">

          {/* CLASS ROSTER */}
          {activeTab === 'roster' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-extrabold tracking-[-0.04em] text-school-ink">Class Roster</h3>
                <p className="text-xs text-school-muted">Students and their parent/guardian contact info</p>
              </div>

              {loadingStudents ? (
                <div className="py-12 text-center text-school-muted flex flex-col items-center space-y-3">
                  <div className="w-8 h-8 border-2 border-school-blue border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-sm">Loading roster...</p>
                </div>
              ) : rosterError ? (
                <div className="py-8 px-5 text-center text-school-red bg-school-red-soft border border-school-red/20 border-l-[3px] border-l-school-red flex flex-col items-center gap-2">
                  <AlertCircle size={22} />
                  <p className="text-sm">{rosterError}</p>
                </div>
              ) : students.length === 0 ? (
                <div className="py-12 text-center text-school-muted bg-school-soft border border-school-line">
                  No students found.
                </div>
              ) : (
                <div className="overflow-x-auto border border-school-line">
                  <table className="w-full text-left text-sm text-slate-700">
                    <thead className="bg-school-soft text-school-muted uppercase text-[10px] font-extrabold tracking-[0.16em] border-b border-school-line">
                      <tr>
                        <th className="px-5 py-3.5">Student</th>
                        <th className="px-5 py-3.5">Grade</th>
                        <th className="px-5 py-3.5">Parent / Guardian</th>
                        <th className="px-5 py-3.5">Parent Contact</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-school-line bg-white">
                      {students.map((st) => (
                        <tr key={st.student_id} className="hover:bg-school-soft transition-colors">
                          <td className="px-5 py-4 font-semibold text-school-ink">
                            <div className="flex items-center gap-2.5">
                              <Avatar src={st.profile_picture_url} name={st.full_name} size="xs" />
                              <span>{st.full_name}</span>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span className="px-2.5 py-1 bg-school-blue-soft text-school-blue border border-school-blue/25 text-xs font-bold">
                              {st.grade_level}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-slate-700">{st.parent_name}</td>
                          <td className="px-5 py-4 text-school-muted text-xs">
                            {st.parent_email ? (
                              <span className="flex items-center gap-1.5">
                                <Mail size={13} className="text-slate-400" />
                                {st.parent_email}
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

          {/* LOG DISCIPLINE NOTE */}
          {activeTab === 'discipline' && (
            <DisciplineForm students={students} />
          )}

          {/* REPORT CARD */}
          {activeTab === 'report-card' && (
            <ReportCardForm students={students} />
          )}

          {/* MY PROFILE */}
          {activeTab === 'my-profile' && <MyProfileForm user={user} />}
        </div>
    </PortalLayout>
  );
};

/**
 * DisciplineForm:
 * Lets a teacher draft a daily discipline/behavior note for a student.
 * Submits as DRAFT status via POST /api/teacher/discipline.
 */
const DisciplineForm = ({ students }) => {
  const [studentId, setStudentId] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [incidentDate, setIncidentDate] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const errors = {};
    if (!studentId) errors.studentId = 'Please select a student.';
    if (!category) errors.category = 'Please select a category.';
    if (!description.trim()) {
      errors.description = 'Description is required.';
    } else if (description.trim().length < 10) {
      errors.description = 'Description must be at least 10 characters.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setSuccessMessage('');

    if (!validate()) return;

    setSubmitting(true);
    try {
      await api.post('/api/teacher/discipline', {
        student_id: Number(studentId),
        category,
        description: description.trim(),
        incident_date: incidentDate || undefined,
        status: 'DRAFT',
      });

      setSuccessMessage('Discipline note saved as draft. Submit it for admin review when ready.');
      setStudentId('');
      setCategory('');
      setDescription('');
      setIncidentDate('');
      setFieldErrors({});
    } catch (err) {
      console.error('Error submitting discipline note:', err);
      setSubmitError(
        err.response?.data?.detail || 'Failed to save discipline note. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-xl">
      <div>
        <h3 className="text-xl font-extrabold tracking-[-0.04em] text-school-ink">Log Discipline / Behavior Note</h3>
        <p className="text-xs text-school-muted">
          Saved as a draft. It will need to be submitted and approved by the principal before parents can see it.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label className="block text-xs font-bold text-school-ink mb-2">Student</label>
          <select
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            className={`w-full bg-white border min-h-12 px-3.5 py-3 text-sm text-school-ink focus:outline-none focus:border-school-blue focus:ring-[3px] focus:ring-school-blue/15 ${
              fieldErrors.studentId ? 'border-school-red' : 'border-school-input'
            }`}
          >
            <option value="">Select a student...</option>
            {students.map((st) => (
              <option key={st.student_id} value={st.student_id}>
                {st.full_name} ({st.grade_level})
              </option>
            ))}
          </select>
          {fieldErrors.studentId && <p className="text-xs text-school-red mt-1">{fieldErrors.studentId}</p>}
        </div>

        <div>
          <label className="block text-xs font-bold text-school-ink mb-2">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={`w-full bg-white border min-h-12 px-3.5 py-3 text-sm text-school-ink focus:outline-none focus:border-school-blue focus:ring-[3px] focus:ring-school-blue/15 ${
              fieldErrors.category ? 'border-school-red' : 'border-school-input'
            }`}
          >
            <option value="">Select a category...</option>
            {DISCIPLINE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          {fieldErrors.category && <p className="text-xs text-school-red mt-1">{fieldErrors.category}</p>}
        </div>

        <div>
          <label className="block text-xs font-bold text-school-ink mb-2">Incident Date</label>
          <input
            type="date"
            value={incidentDate}
            onChange={(e) => setIncidentDate(e.target.value)}
            className="w-full bg-white border border-school-input min-h-12 px-3.5 py-3 text-sm text-school-ink focus:outline-none focus:border-school-blue focus:ring-[3px] focus:ring-school-blue/15"
          />
          <p className="text-[11px] text-slate-400 mt-1">Leave blank to use today's date.</p>
        </div>

        <div>
          <label className="block text-xs font-bold text-school-ink mb-2">Description / Notes</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            className={`w-full bg-white border min-h-12 px-3.5 py-3 text-sm text-school-ink focus:outline-none focus:border-school-blue focus:ring-[3px] focus:ring-school-blue/15 ${
              fieldErrors.description ? 'border-school-red' : 'border-school-input'
            }`}
            placeholder="Describe what happened..."
          />
          {fieldErrors.description && <p className="text-xs text-school-red mt-1">{fieldErrors.description}</p>}
        </div>

        {submitError && (
          <div className="p-3 bg-school-red-soft border border-school-red/20 border-l-[3px] border-l-school-red flex items-center gap-2 text-xs text-school-red-dark">
            <AlertCircle size={14} className="flex-shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {successMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 border-l-[3px] border-l-emerald-600 flex items-center gap-2 text-xs text-emerald-700">
            <CheckCircle2 size={14} className="flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex items-center gap-2 px-5 py-2.5 bg-school-blue hover:bg-school-blue-dark text-white text-[11px] font-extrabold uppercase tracking-[0.12em] transition-all hover:-translate-y-0.5 cursor-pointer disabled:opacity-50"
        >
          {submitting ? <span>Saving...</span> : (
            <>
              <Send size={14} />
              <span>Save Discipline Note</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};

/**
 * ReportCardForm:
 * Lets a teacher submit or update a term grade for a student/subject via POST /api/teacher/report-card.
 */
const ReportCardForm = ({ students }) => {
  const [studentId, setStudentId] = useState('');
  const [term, setTerm] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [comments, setComments] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const errors = {};
    if (!studentId) errors.studentId = 'Please select a student.';
    if (!term.trim()) errors.term = 'Term is required (e.g. "Fall 2026").';
    if (!subject.trim()) errors.subject = 'Subject is required.';
    if (!grade.trim()) {
      errors.grade = 'Grade is required.';
    } else if (grade.trim().length > 3) {
      errors.grade = 'Grade should be short (e.g. "A", "B+", "92").';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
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
        teacher_comments: comments.trim() || undefined,
      });

      setSuccessMessage('Report card submitted successfully.');
      setTerm('');
      setSubject('');
      setGrade('');
      setComments('');
      setFieldErrors({});
    } catch (err) {
      console.error('Error submitting report card:', err);
      setSubmitError(
        err.response?.data?.detail || 'Failed to submit report card. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-xl">
      <div>
        <h3 className="text-xl font-extrabold tracking-[-0.04em] text-school-ink">Submit / Update Report Card Grade</h3>
        <p className="text-xs text-school-muted">
          Submitting a grade for a student/term/subject that already exists will update it.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label className="block text-xs font-bold text-school-ink mb-2">Student</label>
          <select
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            className={`w-full bg-white border min-h-12 px-3.5 py-3 text-sm text-school-ink focus:outline-none focus:border-school-blue focus:ring-[3px] focus:ring-school-blue/15 ${
              fieldErrors.studentId ? 'border-school-red' : 'border-school-input'
            }`}
          >
            <option value="">Select a student...</option>
            {students.map((st) => (
              <option key={st.student_id} value={st.student_id}>
                {st.full_name} ({st.grade_level})
              </option>
            ))}
          </select>
          {fieldErrors.studentId && <p className="text-xs text-school-red mt-1">{fieldErrors.studentId}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-school-ink mb-2">Term</label>
            <input
              type="text"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Fall 2026"
              className={`w-full bg-white border min-h-12 px-3.5 py-3 text-sm text-school-ink focus:outline-none focus:border-school-blue focus:ring-[3px] focus:ring-school-blue/15 ${
                fieldErrors.term ? 'border-school-red' : 'border-school-input'
              }`}
            />
            {fieldErrors.term && <p className="text-xs text-school-red mt-1">{fieldErrors.term}</p>}
          </div>

          <div>
            <label className="block text-xs font-bold text-school-ink mb-2">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Mathematics"
              className={`w-full bg-white border min-h-12 px-3.5 py-3 text-sm text-school-ink focus:outline-none focus:border-school-blue focus:ring-[3px] focus:ring-school-blue/15 ${
                fieldErrors.subject ? 'border-school-red' : 'border-school-input'
              }`}
            />
            {fieldErrors.subject && <p className="text-xs text-school-red mt-1">{fieldErrors.subject}</p>}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-school-ink mb-2">Grade</label>
          <input
            type="text"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            placeholder="A-"
            className={`w-full bg-white border min-h-12 px-3.5 py-3 text-sm text-school-ink focus:outline-none focus:border-school-blue focus:ring-[3px] focus:ring-school-blue/15 ${
              fieldErrors.grade ? 'border-school-red' : 'border-school-input'
            }`}
          />
          {fieldErrors.grade && <p className="text-xs text-school-red mt-1">{fieldErrors.grade}</p>}
        </div>

        <div>
          <label className="block text-xs font-bold text-school-ink mb-2">Teacher Comments (optional)</label>
          <textarea
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            rows={3}
            className="w-full bg-white border border-school-input min-h-12 px-3.5 py-3 text-sm text-school-ink focus:outline-none focus:border-school-blue focus:ring-[3px] focus:ring-school-blue/15"
            placeholder="Optional comments for the parent..."
          />
        </div>

        {submitError && (
          <div className="p-3 bg-school-red-soft border border-school-red/20 border-l-[3px] border-l-school-red flex items-center gap-2 text-xs text-school-red-dark">
            <AlertCircle size={14} className="flex-shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {successMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 border-l-[3px] border-l-emerald-600 flex items-center gap-2 text-xs text-emerald-700">
            <CheckCircle2 size={14} className="flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex items-center gap-2 px-5 py-2.5 bg-school-blue hover:bg-school-blue-dark text-white text-[11px] font-extrabold uppercase tracking-[0.12em] transition-all hover:-translate-y-0.5 cursor-pointer disabled:opacity-50"
        >
          {submitting ? <span>Submitting...</span> : (
            <>
              <Send size={14} />
              <span>Submit Report Card</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};

/**
 * MyProfileForm:
 * Lets a teacher set the public contact profile (phone, optional email, bio) that
 * parents and students see when they click into the teacher's name on the Course Load page.
 */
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
    const fetchProfile = async () => {
      setLoading(true);
      setLoadError('');
      try {
        const res = await api.get('/api/teacher/my-profile');
        setPhone(res.data.phone || '');
        setContactEmail(res.data.contact_email || '');
        setBio(res.data.bio || '');
      } catch (err) {
        console.error('Error fetching teacher profile:', err);
        setLoadError(err.response?.data?.detail || 'Failed to load your profile.');
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const validate = () => {
    const errors = {};
    if (!phone.trim()) {
      errors.phone = 'Phone number is required.';
    }
    if (contactEmail.trim()) {
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailPattern.test(contactEmail.trim())) {
        errors.contactEmail = 'Please enter a valid email address, or leave it blank.';
      }
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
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
      console.error('Error updating teacher profile:', err);
      setSubmitError(err.response?.data?.detail || 'Failed to update your profile. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-school-muted flex flex-col items-center space-y-3">
        <div className="w-8 h-8 border-2 border-school-blue border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm">Loading your profile...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-xl">
      <div className="flex items-center gap-4">
        <Avatar src={user?.profile_picture_url} name={user?.full_name} size="lg" />
        <div>
          <h3 className="text-xl font-extrabold tracking-[-0.04em] text-school-ink">My Public Profile</h3>
          <p className="text-xs text-school-muted">
            Shown to parents and students when they view a course you teach and click your name.
          </p>
        </div>
      </div>

      {loadError && (
        <div className="p-3 bg-school-red-soft border border-school-red/20 border-l-[3px] border-l-school-red flex items-center gap-2 text-xs text-school-red-dark">
          <AlertCircle size={14} className="flex-shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label className="block text-xs font-bold text-school-ink mb-2">Phone Number</label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="555-0142"
            className={`w-full bg-white border min-h-12 px-3.5 py-3 text-sm text-school-ink focus:outline-none focus:border-school-blue focus:ring-[3px] focus:ring-school-blue/15 ${
              fieldErrors.phone ? 'border-school-red' : 'border-school-input'
            }`}
          />
          {fieldErrors.phone && <p className="text-xs text-school-red mt-1">{fieldErrors.phone}</p>}
        </div>

        <div>
          <label className="block text-xs font-bold text-school-ink mb-2">Contact Email (optional)</label>
          <input
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="you@school.edu"
            className={`w-full bg-white border min-h-12 px-3.5 py-3 text-sm text-school-ink focus:outline-none focus:border-school-blue focus:ring-[3px] focus:ring-school-blue/15 ${
              fieldErrors.contactEmail ? 'border-school-red' : 'border-school-input'
            }`}
          />
          {fieldErrors.contactEmail && <p className="text-xs text-school-red mt-1">{fieldErrors.contactEmail}</p>}
          <p className="text-[11px] text-slate-400 mt-1">Leave blank to hide email and show only your phone number.</p>
        </div>

        <div>
          <label className="block text-xs font-bold text-school-ink mb-2">About / Description</label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={4}
            className="w-full bg-white border border-school-input min-h-12 px-3.5 py-3 text-sm text-school-ink focus:outline-none focus:border-school-blue focus:ring-[3px] focus:ring-school-blue/15"
            placeholder="A short bio parents and students will see on your course cards..."
          />
        </div>

        {submitError && (
          <div className="p-3 bg-school-red-soft border border-school-red/20 border-l-[3px] border-l-school-red flex items-center gap-2 text-xs text-school-red-dark">
            <AlertCircle size={14} className="flex-shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {successMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 border-l-[3px] border-l-emerald-600 flex items-center gap-2 text-xs text-emerald-700">
            <CheckCircle2 size={14} className="flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex items-center gap-2 px-5 py-2.5 bg-school-blue hover:bg-school-blue-dark text-white text-[11px] font-extrabold uppercase tracking-[0.12em] transition-all hover:-translate-y-0.5 cursor-pointer disabled:opacity-50"
        >
          {submitting ? <span>Saving...</span> : (
            <>
              <Send size={14} />
              <span>Save Profile</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};

export default TeacherDashboard;
