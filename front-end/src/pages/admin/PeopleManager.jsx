import { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyRound, Pencil, Power, RefreshCw, Search, UserPlus } from 'lucide-react';
import api, { errorMessage } from '../../api/api';
import Modal from '../../components/Modal';
import { EmptyState, ErrorNotice, LoadingState, SuccessNotice } from '../../components/Notice';
import {
  inputClass,
  labelClass,
  primaryButton,
  secondaryButton,
  sectionTitle,
  tableHead,
} from '../../components/ui';
import { generateTemporaryPassword } from './temporaryPassword';

const ROLE_LABELS = {
  ADMIN_PRINCIPAL: 'Principal',
  TEACHER: 'Teacher',
  PARENT: 'Parent',
  STUDENT: 'Student',
};

const emptyAccount = () => ({
  role: 'STUDENT',
  full_name: '',
  username: '',
  email: '',
  grade_level: '',
  parent_id: '',
  temporary_password: generateTemporaryPassword(),
});

const TemporaryPasswordField = ({ value, onChange }) => (
  <div>
    <label className={labelClass} htmlFor="temporary-password">Temporary password</label>
    <div className="flex gap-2">
      <input
        id="temporary-password"
        type="text"
        value={value}
        maxLength={72}
        onChange={(event) => onChange(event.target.value)}
        className={`${inputClass()} font-mono`}
      />
      <button
        type="button"
        onClick={() => onChange(generateTemporaryPassword())}
        className={secondaryButton}
        aria-label="Generate a new temporary password"
      >
        <RefreshCw size={14} />
      </button>
    </div>
    <p className="text-[11px] text-slate-400 mt-1">
      Share it privately. The person must replace it the first time they sign in.
    </p>
  </div>
);

const GuardianSelect = ({ parents, value, onChange }) => (
  <div>
    <label className={labelClass} htmlFor="guardian-select">Parent / guardian</label>
    <select id="guardian-select" value={value} onChange={(event) => onChange(event.target.value)} className={inputClass()}>
      <option value="">No guardian linked</option>
      {parents.map((parent) => (
        <option key={parent.id} value={parent.id}>
          {parent.full_name} ({parent.username})
        </option>
      ))}
    </select>
  </div>
);

const CreateAccountModal = ({ parents, onClose, onCreated }) => {
  const [form, setForm] = useState(emptyAccount);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const update = (field, value) => setForm((previous) => ({ ...previous, [field]: value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (form.role === 'STUDENT' && !form.grade_level.trim()) {
      setError('Students need a grade level.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        role: form.role,
        full_name: form.full_name.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        temporary_password: form.temporary_password,
      };
      if (form.role === 'STUDENT') {
        payload.grade_level = form.grade_level.trim();
        payload.parent_id = form.parent_id ? Number(form.parent_id) : null;
      }
      const response = await api.post('/api/admin/users', payload);
      onCreated(response.data, form.temporary_password);
    } catch (err) {
      setError(errorMessage(err, 'The account could not be created.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Add account" onClose={onClose} width="max-w-lg">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label className={labelClass} htmlFor="account-role">Role</label>
          <select
            id="account-role"
            value={form.role}
            onChange={(event) => update('role', event.target.value)}
            className={inputClass()}
          >
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="account-name">Full name</label>
          <input id="account-name" maxLength={120} value={form.full_name} onChange={(event) => update('full_name', event.target.value)} className={inputClass()} />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass} htmlFor="account-username">Username</label>
            <input
              id="account-username"
              maxLength={50}
              autoComplete="off"
              value={form.username}
              onChange={(event) => update('username', event.target.value)}
              className={inputClass()}
            />
            <p className="text-[11px] text-slate-400 mt-1">Letters, numbers, dots, dashes and underscores.</p>
          </div>
          <div>
            <label className={labelClass} htmlFor="account-email">Email</label>
            <input id="account-email" type="email" maxLength={254} value={form.email} onChange={(event) => update('email', event.target.value)} className={inputClass()} />
          </div>
        </div>
        {form.role === 'STUDENT' && (
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass} htmlFor="account-grade">Grade level</label>
              <input
                id="account-grade"
                maxLength={40}
                placeholder="10th Grade"
                value={form.grade_level}
                onChange={(event) => update('grade_level', event.target.value)}
                className={inputClass()}
              />
            </div>
            <GuardianSelect parents={parents} value={form.parent_id} onChange={(value) => update('parent_id', value)} />
          </div>
        )}
        <TemporaryPasswordField value={form.temporary_password} onChange={(value) => update('temporary_password', value)} />

        <ErrorNotice>{error}</ErrorNotice>
        <button type="submit" disabled={saving} className={primaryButton}>
          <UserPlus size={14} />
          <span>{saving ? 'Creating...' : 'Create account'}</span>
        </button>
      </form>
    </Modal>
  );
};

const EditAccountModal = ({ account, parents, onClose, onSaved }) => {
  const [fullName, setFullName] = useState(account.full_name);
  const [email, setEmail] = useState(account.email);
  const [gradeLevel, setGradeLevel] = useState(account.student?.grade_level || '');
  const [parentId, setParentId] = useState(account.student?.parent_id ? String(account.student.parent_id) : '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = { full_name: fullName.trim(), email: email.trim() };
      if (account.student) {
        payload.grade_level = gradeLevel.trim();
        payload.parent_id = parentId ? Number(parentId) : null;
      }
      const response = await api.patch(`/api/admin/users/${account.id}`, payload);
      onSaved(response.data);
    } catch (err) {
      setError(errorMessage(err, 'The account could not be updated.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Edit ${account.full_name}`} onClose={onClose} width="max-w-lg">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <p className="text-xs text-school-muted">
          Username: <span className="font-mono text-school-ink">{account.username}</span> · {ROLE_LABELS[account.role]}
        </p>
        <div>
          <label className={labelClass} htmlFor="edit-name">Full name</label>
          <input id="edit-name" maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} className={inputClass()} />
        </div>
        <div>
          <label className={labelClass} htmlFor="edit-email">Email</label>
          <input id="edit-email" type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass()} />
        </div>
        {account.student && (
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass} htmlFor="edit-grade">Grade level</label>
              <input id="edit-grade" maxLength={40} value={gradeLevel} onChange={(event) => setGradeLevel(event.target.value)} className={inputClass()} />
            </div>
            <GuardianSelect parents={parents} value={parentId} onChange={setParentId} />
          </div>
        )}
        <ErrorNotice>{error}</ErrorNotice>
        <button type="submit" disabled={saving} className={primaryButton}>
          <Pencil size={14} />
          <span>{saving ? 'Saving...' : 'Save changes'}</span>
        </button>
      </form>
    </Modal>
  );
};

const ResetPasswordModal = ({ account, onClose, onReset }) => {
  const [password, setPassword] = useState(generateTemporaryPassword);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post(`/api/admin/users/${account.id}/reset-password`, { temporary_password: password });
      onReset(account, password);
    } catch (err) {
      setError(errorMessage(err, 'The password could not be reset.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Reset password for ${account.full_name}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <p className="text-xs text-school-muted">
          This signs {account.full_name} out everywhere. They will choose a new password the next time they sign in.
        </p>
        <TemporaryPasswordField value={password} onChange={setPassword} />
        <ErrorNotice>{error}</ErrorNotice>
        <button type="submit" disabled={saving} className={primaryButton}>
          <KeyRound size={14} />
          <span>{saving ? 'Resetting...' : 'Set temporary password'}</span>
        </button>
      </form>
    </Modal>
  );
};

const PeopleManager = ({ currentUserId }) => {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const loadAccounts = useCallback(async () => {
    try {
      const response = await api.get('/api/admin/users');
      setAccounts(response.data);
      setLoadError('');
    } catch (err) {
      setLoadError(errorMessage(err, 'Could not load accounts.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const parents = useMemo(
    () => accounts.filter((account) => account.role === 'PARENT' && account.is_active),
    [accounts]
  );

  const visibleAccounts = useMemo(() => {
    const term = query.trim().toLowerCase();
    return accounts.filter((account) => {
      if (roleFilter && account.role !== roleFilter) return false;
      if (!term) return true;
      return [account.full_name, account.username, account.email].some((value) =>
        value.toLowerCase().includes(term)
      );
    });
  }, [accounts, roleFilter, query]);

  const replaceAccount = (updated) =>
    setAccounts((previous) => previous.map((account) => (account.id === updated.id ? updated : account)));

  const toggleActive = async (account) => {
    const activate = !account.is_active;
    if (!activate && !window.confirm(`Deactivate ${account.full_name}? They will be signed out and unable to sign in.`)) {
      return;
    }
    setBusyId(account.id);
    setActionError('');
    try {
      const response = await api.patch(`/api/admin/users/${account.id}`, { is_active: activate });
      replaceAccount(response.data);
      setNotice(`${account.full_name} ${activate ? 'reactivated' : 'deactivated'}.`);
    } catch (err) {
      setActionError(errorMessage(err, 'The account could not be updated.'));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <LoadingState label="Loading accounts..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 className={sectionTitle}>People</h3>
          <p className="text-xs text-school-muted">Create accounts, link guardians and manage access</p>
        </div>
        <button type="button" onClick={() => setModal({ type: 'create' })} className={primaryButton}>
          <UserPlus size={14} />
          <span>Add account</span>
        </button>
      </div>

      <SuccessNotice>{notice}</SuccessNotice>
      <ErrorNotice>{loadError}</ErrorNotice>
      <ErrorNotice>{actionError}</ErrorNotice>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, username or email"
            aria-label="Search accounts"
            className={`${inputClass()} pl-10`}
          />
        </div>
        <select
          value={roleFilter}
          onChange={(event) => setRoleFilter(event.target.value)}
          aria-label="Filter by role"
          className={`${inputClass()} sm:w-48`}
        >
          <option value="">All roles</option>
          {Object.entries(ROLE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>

      {visibleAccounts.length === 0 ? (
        <EmptyState>No accounts match.</EmptyState>
      ) : (
        <div className="overflow-x-auto border border-school-line">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className={tableHead}>
              <tr>
                <th className="px-4 py-3.5">Name</th>
                <th className="px-4 py-3.5">Role</th>
                <th className="px-4 py-3.5">Details</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-school-line bg-white">
              {visibleAccounts.map((account) => (
                <tr key={account.id} className={account.is_active ? '' : 'bg-school-soft text-school-muted'}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-school-ink">{account.full_name}</p>
                    <p className="text-xs text-school-muted font-mono">{account.username}</p>
                  </td>
                  <td className="px-4 py-3 text-xs font-bold">{ROLE_LABELS[account.role]}</td>
                  <td className="px-4 py-3 text-xs">
                    <p>{account.email}</p>
                    {account.student && (
                      <p className="text-school-muted">
                        {account.student.grade_level} · Guardian: {account.student.parent_name || 'none'}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {account.is_active ? (
                      <span className="text-emerald-700 font-bold">Active</span>
                    ) : (
                      <span className="text-school-red font-bold">Deactivated</span>
                    )}
                    {account.must_change_password && account.is_active && (
                      <p className="text-amber-700">Temporary password</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setModal({ type: 'edit', account })}
                        className={secondaryButton}
                        aria-label={`Edit ${account.full_name}`}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setModal({ type: 'reset', account })}
                        className={secondaryButton}
                        aria-label={`Reset password for ${account.full_name}`}
                      >
                        <KeyRound size={13} />
                      </button>
                      {account.id !== currentUserId && (
                        <button
                          type="button"
                          disabled={busyId === account.id}
                          onClick={() => toggleActive(account)}
                          className={secondaryButton}
                          aria-label={`${account.is_active ? 'Deactivate' : 'Reactivate'} ${account.full_name}`}
                        >
                          <Power size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal?.type === 'create' && (
        <CreateAccountModal
          parents={parents}
          onClose={() => setModal(null)}
          onCreated={(created, password) => {
            setAccounts((previous) => [...previous, created]);
            setNotice(`Account created for ${created.full_name}. Username: ${created.username} · Temporary password: ${password}`);
            setModal(null);
          }}
        />
      )}
      {modal?.type === 'edit' && (
        <EditAccountModal
          account={modal.account}
          parents={parents}
          onClose={() => setModal(null)}
          onSaved={(updated) => {
            replaceAccount(updated);
            setNotice(`Saved changes for ${updated.full_name}.`);
            setModal(null);
          }}
        />
      )}
      {modal?.type === 'reset' && (
        <ResetPasswordModal
          account={modal.account}
          onClose={() => setModal(null)}
          onReset={(account, password) => {
            replaceAccount({ ...account, must_change_password: true });
            setNotice(`Temporary password for ${account.full_name}: ${password}`);
            setModal(null);
          }}
        />
      )}
    </div>
  );
};

export default PeopleManager;
