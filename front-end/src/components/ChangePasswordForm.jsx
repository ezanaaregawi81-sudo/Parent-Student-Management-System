import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import api, { errorMessage } from '../api/api';
import { useAuth } from '../context/auth-context';
import { ErrorNotice, SuccessNotice } from './Notice';
import { inputClass, labelClass, primaryButton } from './ui';

const MIN_PASSWORD_LENGTH = 10;

const ChangePasswordForm = ({ submitLabel = 'Change password' }) => {
  const { completePasswordChange } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSaved(false);

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`Your new password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (newPassword !== confirmation) {
      setError('The new passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await api.post('/api/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmation('');
      setSaved(true);
      completePasswordChange(response.data);
    } catch (err) {
      setError(errorMessage(err, 'Could not change your password. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <label className={labelClass} htmlFor="current-password">Current password</label>
        <input
          id="current-password"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          className={inputClass()}
        />
      </div>
      <div>
        <label className={labelClass} htmlFor="new-password">New password</label>
        <input
          id="new-password"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          className={inputClass()}
        />
        <p className="text-[11px] text-slate-400 mt-1">At least {MIN_PASSWORD_LENGTH} characters.</p>
      </div>
      <div>
        <label className={labelClass} htmlFor="confirm-password">Confirm new password</label>
        <input
          id="confirm-password"
          type="password"
          autoComplete="new-password"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          className={inputClass()}
        />
      </div>

      <ErrorNotice>{error}</ErrorNotice>
      <SuccessNotice>{saved ? 'Your password has been changed.' : ''}</SuccessNotice>

      <button
        type="submit"
        disabled={submitting || !currentPassword || !newPassword}
        className={primaryButton}
      >
        <KeyRound size={14} />
        <span>{submitting ? 'Saving...' : submitLabel}</span>
      </button>
    </form>
  );
};

export default ChangePasswordForm;
