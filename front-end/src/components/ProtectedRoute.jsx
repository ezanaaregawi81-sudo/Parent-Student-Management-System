import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/auth-context';
import ChangePassword from '../pages/ChangePassword';

const ROLE_HOME = {
  PARENT: '/parent',
  TEACHER: '/teacher',
  ADMIN_PRINCIPAL: '/admin',
  STUDENT: '/student',
};

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { isAuthenticated, role, loading, user } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-school-canvas flex items-center justify-center">
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-school-red">Loading session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to={ROLE_HOME[role] || '/login'} replace />;
  }

  if (user?.must_change_password) {
    return <ChangePassword />;
  }

  return children;
};

export default ProtectedRoute;
