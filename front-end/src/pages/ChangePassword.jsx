import { LogOut } from 'lucide-react';
import ChangePasswordForm from '../components/ChangePasswordForm';
import { useAuth } from '../context/auth-context';
import schoolLogo from '../assets/Alene.jpg';

const ChangePassword = () => {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-school-canvas flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-school-line border-t-[3px] border-t-school-red shadow-card p-8 space-y-6">
        <div className="flex items-center gap-3">
          <img
            src={schoolLogo}
            alt=""
            className="h-12 w-12 rounded-full border border-school-line object-cover"
          />
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-school-red">
              Alene High School
            </p>
            <h1 className="text-xl font-extrabold tracking-[-0.04em] text-school-ink">
              Choose a new password
            </h1>
          </div>
        </div>

        <p className="text-sm text-school-muted">
          Welcome{user?.full_name ? `, ${user.full_name}` : ''}. Your account was set up with a
          temporary password. Replace it with one only you know before continuing.
        </p>

        <ChangePasswordForm submitLabel="Save and continue" />

        <button
          type="button"
          onClick={logout}
          className="flex items-center gap-2 text-xs font-bold text-school-muted hover:text-school-red cursor-pointer"
        >
          <LogOut size={14} />
          <span>Sign out instead</span>
        </button>
      </div>
    </div>
  );
};

export default ChangePassword;
