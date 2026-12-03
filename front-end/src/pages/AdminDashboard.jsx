import { useCallback, useState } from 'react';
import { BookOpen, ClipboardCheck, Users } from 'lucide-react';
import { useAuth } from '../context/auth-context';
import PortalLayout from '../components/PortalLayout';
import Tabs from '../components/Tabs';
import { panelClass } from '../components/ui';
import ApprovalQueues from './admin/ApprovalQueues';
import CourseManager from './admin/CourseManager';
import PeopleManager from './admin/PeopleManager';

const AdminDashboard = () => {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('approvals');
  const [pendingCount, setPendingCount] = useState(0);
  const handleCountChange = useCallback((count) => setPendingCount(count), []);

  const tabs = [
    { id: 'approvals', label: 'Approvals', icon: ClipboardCheck, badge: pendingCount },
    { id: 'people', label: 'People', icon: Users },
    { id: 'courses', label: 'Courses', icon: BookOpen },
  ];

  return (
    <PortalLayout
      eyebrow="Principal portal"
      title="School Administration"
      subtitle={`Signed in as ${user?.full_name || ''} (Principal)`}
      user={user}
      onLogout={logout}
    >
      <Tabs tabs={tabs} active={activeTab} onChange={setActiveTab} />

      <div className={activeTab === 'approvals' ? '' : 'hidden'}>
        <ApprovalQueues onCountChange={handleCountChange} />
      </div>
      {activeTab === 'people' && (
        <div className={panelClass}>
          <PeopleManager currentUserId={user?.id} />
        </div>
      )}
      {activeTab === 'courses' && (
        <div className={panelClass}>
          <CourseManager />
        </div>
      )}
    </PortalLayout>
  );
};

export default AdminDashboard;
