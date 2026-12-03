import { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, GraduationCap, Layers, ShieldCheck } from 'lucide-react';
import api, { errorMessage } from '../api/api';
import { useAuth } from '../context/auth-context';
import CourseLoad from '../components/CourseLoad';
import DisciplineTimeline from '../components/DisciplineTimeline';
import { ErrorNotice, LoadingState } from '../components/Notice';
import PortalLayout from '../components/PortalLayout';
import ReportCardTable from '../components/ReportCardTable';
import Tabs from '../components/Tabs';
import { panelClass, sectionTitle } from '../components/ui';

const TABS = [
  { id: 'academic', label: 'Academic Progress', icon: BookOpen },
  { id: 'discipline', label: 'Discipline & Behavior', icon: ShieldCheck },
  { id: 'courses', label: 'Course Load', icon: Layers },
];

const ParentDashboard = () => {
  const { user, logout } = useAuth();

  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState(null);
  const [childDetails, setChildDetails] = useState(null);
  const [activeTab, setActiveTab] = useState('academic');
  const [loadingChildren, setLoadingChildren] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    const fetchChildren = async () => {
      try {
        const response = await api.get('/api/parent/children');
        if (!active) return;
        setChildren(response.data);
        if (response.data.length > 0) {
          setSelectedChildId(response.data[0].student_id);
        }
      } catch (err) {
        if (active) setLoadError(errorMessage(err, 'Could not load your linked students.'));
      } finally {
        if (active) setLoadingChildren(false);
      }
    };
    fetchChildren();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedChildId) return undefined;
    let active = true;

    const fetchChildDetails = async () => {
      setLoadingDetails(true);
      setLoadError('');
      try {
        const response = await api.get(`/api/parent/child/${selectedChildId}`);
        if (active) setChildDetails(response.data);
      } catch (err) {
        if (active) setLoadError(errorMessage(err, 'Could not load this student’s records.'));
      } finally {
        if (active) setLoadingDetails(false);
      }
    };

    fetchChildDetails();
    return () => {
      active = false;
    };
  }, [selectedChildId]);

  const currentChild = children.find((child) => child.student_id === Number(selectedChildId));

  return (
    <PortalLayout
      eyebrow="Family portal"
      title="Parent Portal"
      subtitle={`Welcome, ${user?.full_name || ''}`}
      user={user}
      onLogout={logout}
    >
      <ErrorNotice>{loadError}</ErrorNotice>

      {loadingChildren ? (
        <div className="p-8 bg-white border border-school-line text-center text-school-muted shadow-sm">
          Loading student profiles...
        </div>
      ) : children.length === 0 ? (
        <div className="p-8 bg-white border border-school-line text-center text-school-muted shadow-sm">
          No students are linked to this account yet. Please contact the school office.
        </div>
      ) : (
        <>
          <div className="p-6 bg-white border border-school-line border-t-[3px] border-t-school-red shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <div className="w-14 h-14 bg-school-blue text-white flex items-center justify-center shadow-md">
                <GraduationCap size={32} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-2xl font-bold text-school-ink tracking-tight">
                    {childDetails?.student?.full_name || currentChild?.full_name}
                  </h2>
                  <span className="px-3 py-1 bg-school-blue-soft text-school-blue border border-school-blue/25 text-[11px] font-extrabold uppercase tracking-[0.08em]">
                    {childDetails?.student?.grade_level || currentChild?.grade_level}
                  </span>
                </div>
                <p className="text-xs text-school-muted mt-1">
                  {childDetails?.student?.email || currentChild?.email}
                </p>
              </div>
            </div>

            {children.length > 1 && (
              <div>
                <label
                  htmlFor="child-select"
                  className="block text-[10px] uppercase tracking-[0.18em] text-school-red font-extrabold mb-1"
                >
                  Select Student
                </label>
                <div className="relative">
                  <select
                    id="child-select"
                    value={selectedChildId ?? ''}
                    onChange={(event) => setSelectedChildId(Number(event.target.value))}
                    className="appearance-none bg-white border border-school-input text-school-ink text-sm min-h-12 pl-3.5 pr-10 py-3 focus:outline-none focus:border-school-blue focus:ring-[3px] focus:ring-school-blue/15 cursor-pointer"
                  >
                    {children.map((child) => (
                      <option key={child.student_id} value={child.student_id}>
                        {child.full_name} ({child.grade_level})
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} className="absolute right-3 top-4 text-slate-400 pointer-events-none" />
                </div>
              </div>
            )}
          </div>

          <Tabs tabs={TABS} active={activeTab} onChange={setActiveTab} />

          <div className={panelClass}>
            {activeTab === 'courses' ? (
              selectedChildId && <CourseLoad apiUrl={`/api/parent/child/${selectedChildId}/courses`} />
            ) : loadingDetails ? (
              <LoadingState label="Fetching student records..." />
            ) : activeTab === 'academic' ? (
              <div className="space-y-6">
                <div>
                  <h3 className={sectionTitle}>Academic Report Cards</h3>
                  <p className="text-xs text-school-muted">Grades approved by the principal</p>
                </div>
                <ReportCardTable
                  cards={childDetails?.report_cards}
                  emptyText="No approved report cards for this student yet."
                />
              </div>
            ) : (
              <div className="space-y-6">
                <div>
                  <h3 className={sectionTitle}>Discipline & Behavior</h3>
                  <p className="text-xs text-school-muted">
                    Notes from teachers that the principal has reviewed and published
                  </p>
                </div>
                <DisciplineTimeline
                  logs={childDetails?.discipline_reviews}
                  emptyText="No published discipline or behavior notes for this student."
                />
              </div>
            )}
          </div>
        </>
      )}
    </PortalLayout>
  );
};

export default ParentDashboard;
