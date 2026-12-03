import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Clock3, Layers, Pencil, ShieldCheck, User } from 'lucide-react';
import api, { errorMessage } from '../api/api';
import { useAuth } from '../context/auth-context';
import CourseLoad from '../components/CourseLoad';
import DisciplineTimeline from '../components/DisciplineTimeline';
import Modal from '../components/Modal';
import { ErrorNotice, LoadingState } from '../components/Notice';
import PortalLayout from '../components/PortalLayout';
import ReportCardTable from '../components/ReportCardTable';
import Tabs from '../components/Tabs';
import { inputClass, labelClass, panelClass, primaryButton, sectionTitle } from '../components/ui';

const TABS = [
  { id: 'report-cards', label: 'Report Cards', icon: BookOpen },
  { id: 'behavior', label: 'Behavior', icon: ShieldCheck },
  { id: 'courses', label: 'Course Load', icon: Layers },
  { id: 'profile', label: 'My Profile', icon: User },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const StudentDashboard = () => {
  const { user, logout } = useAuth();

  const [profile, setProfile] = useState(null);
  const [activeTab, setActiveTab] = useState('report-cards');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      try {
        const response = await api.get('/api/student/me');
        if (active) setProfile(response.data);
      } catch (err) {
        if (active) setLoadError(errorMessage(err, 'Failed to load your records. Please try again later.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const renderRecords = () => {
    if (loading) return <LoadingState label="Loading your records..." />;
    if (loadError) return <ErrorNotice>{loadError}</ErrorNotice>;

    if (activeTab === 'report-cards') {
      return (
        <div className="space-y-6">
          <div>
            <h3 className={sectionTitle}>Report Cards</h3>
            <p className="text-xs text-school-muted">Grades approved by the principal</p>
          </div>
          <ReportCardTable cards={profile.report_cards} emptyText="No approved report cards yet." />
        </div>
      );
    }

    if (activeTab === 'behavior') {
      return (
        <div className="space-y-6">
          <div>
            <h3 className={sectionTitle}>Behavior Notes</h3>
            <p className="text-xs text-school-muted">Teacher notes the principal has published</p>
          </div>
          <DisciplineTimeline
            logs={profile.discipline_reviews}
            emptyText="No published behavior notes. Keep it up!"
          />
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className={sectionTitle}>My Profile</h3>
            <p className="text-xs text-school-muted">Your personal details on file with the school</p>
          </div>
          <button type="button" onClick={() => setIsModalOpen(true)} className={primaryButton}>
            <Pencil size={14} />
            <span>Edit Details</span>
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {[
            ['Full Name', profile.student.full_name],
            ['Email', profile.student.email],
            ['Grade Level', profile.student.grade_level],
            ['Username', user?.username],
          ].map(([label, value]) => (
            <div key={label} className="p-4 bg-school-soft border border-school-line">
              <p className="text-[10px] uppercase tracking-[0.18em] text-school-red font-extrabold">{label}</p>
              <p className="text-sm text-school-ink mt-1 break-words">{value}</p>
            </div>
          ))}
        </div>

        {profile.student.pending_bio_changes && (
          <div className="p-4 bg-amber-50 border border-amber-200 flex items-start gap-3">
            <Clock3 size={18} className="text-amber-600 mt-0.5 flex-shrink-0" />
            <div className="text-xs text-amber-800">
              <p className="font-semibold mb-1">Waiting for the principal to approve</p>
              <p>Name: {profile.student.pending_bio_changes.full_name}</p>
              <p>Email: {profile.student.pending_bio_changes.email}</p>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <PortalLayout
      eyebrow="Student portal"
      title={profile?.student?.full_name || user?.full_name || 'Student Portal'}
      subtitle={
        profile?.student?.grade_level
          ? `Student Portal • ${profile.student.grade_level}`
          : 'Student Portal'
      }
      user={user}
      onLogout={logout}
    >
      <Tabs tabs={TABS} active={activeTab} onChange={setActiveTab} />

      <div className={panelClass}>
        {activeTab === 'courses' ? <CourseLoad apiUrl="/api/student/courses" /> : renderRecords()}
      </div>

      {isModalOpen && profile?.student && (
        <EditDetailsModal
          initialFullName={profile.student.full_name}
          initialEmail={profile.student.email}
          onClose={() => setIsModalOpen(false)}
          onSaved={(updatedProfile) => {
            setProfile(updatedProfile);
            setIsModalOpen(false);
          }}
        />
      )}
    </PortalLayout>
  );
};

const EditDetailsModal = ({ initialFullName, initialEmail, onClose, onSaved }) => {
  const [fullName, setFullName] = useState(initialFullName || '');
  const [email, setEmail] = useState(initialEmail || '');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const errors = {};
    if (fullName.trim().length < 2) errors.fullName = 'Full name must be at least 2 characters.';
    if (fullName.trim().length > 120) errors.fullName = 'Full name must be 120 characters or fewer.';
    if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Please enter a valid email address.';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await api.patch('/api/student/bio-change', {
        full_name: fullName.trim(),
        email: email.trim(),
      });
      const response = await api.get('/api/student/me');
      onSaved(response.data);
    } catch (err) {
      setSubmitError(errorMessage(err, 'Failed to submit your changes. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title="Edit Details" onClose={onClose}>
      <p className="text-xs text-school-muted">
        Changes are sent to the principal and appear on your profile once approved.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label className={labelClass} htmlFor="bio-full-name">Full Name</label>
          <input
            id="bio-full-name"
            type="text"
            maxLength={120}
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            className={inputClass(fieldErrors.fullName)}
          />
          {fieldErrors.fullName && <p className="text-xs text-school-red mt-1">{fieldErrors.fullName}</p>}
        </div>

        <div>
          <label className={labelClass} htmlFor="bio-email">Email</label>
          <input
            id="bio-email"
            type="email"
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClass(fieldErrors.email)}
          />
          {fieldErrors.email && <p className="text-xs text-school-red mt-1">{fieldErrors.email}</p>}
        </div>

        <ErrorNotice>{submitError}</ErrorNotice>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-school-muted hover:text-school-ink transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button type="submit" disabled={submitting} className={primaryButton}>
            <CheckCircle2 size={14} />
            <span>{submitting ? 'Submitting...' : 'Submit for Approval'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default StudentDashboard;
