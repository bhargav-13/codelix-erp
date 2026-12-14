import React, { useId, useMemo, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, Pencil, Power, Trash2, UserPlus } from 'lucide-react';
import { getUserRoles, isOwner } from '../../lib/auth';
import {
  PASSWORD_MAX_BYTES, PASSWORD_MIN, currentUserEmail, userAccessRefused, userErrorMessage, usersApi,
  type AppUser, type UserGroup,
} from '../../api/users';
import {
  Badge, Button, Card, Confirm, DataTable, Drawer, ErrorNote, Field, PageHeader, SearchBox, Select, Spinner, cx, toast, useAsync,
  type Tone,
} from '../ui';

/** Roles offered here. The two floor roles exist on the server but several screens do not support them yet. */
const ROLE_CHOICES: UserGroup[] = ['Admin', 'Owner', 'Attendance'];
const ROLE_HINT: Record<string, string> = {
  Admin: 'Full access. Cannot add or change Owner logins.',
  Owner: 'Full access, including Owner logins.',
  Attendance: 'Only the attendance app at the gate. Cannot open the ERP.',
};
const ROLE_TONE: Record<string, Tone> = { Owner: 'accent', Admin: 'blue', Attendance: 'green' };
const OWNER_ONLY = 'Only an Owner can change an Owner’s login';

const EMAIL = /^[^\s@.]+(\.[^\s@.]+)*@[^\s@.]+(\.[^\s@.]+)+$/;

/** Why the server would refuse this password, or '' when it is fine. Mirrors the server's own check. */
const passwordProblem = (pw: string): string => {
  if (pw.length < PASSWORD_MIN) return `Password must be at least ${PASSWORD_MIN} characters`;
  if (pw !== pw.trim()) return 'Password cannot start or end with a space';
  if (new TextEncoder().encode(pw).length > PASSWORD_MAX_BYTES) return `Password is too long (${PASSWORD_MAX_BYTES} characters at most)`;
  return '';
};

/** Password box with a show / hide button and the minimum-length hint. The value is never logged or stored. */
const PasswordField: React.FC<{ label: string; value: string; onChange: (v: string) => void }> = ({ label, value, onChange }) => {
  const id = useId();
  const [show, setShow] = useState(false);
  const ok = value.length >= PASSWORD_MIN;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-ink-2">{label}</label>
      <div className="relative">
        <input
          id={id}
          className="field pr-10"
          type={show ? 'text' : 'password'}
          value={value}
          onChange={e => onChange(e.target.value)}
          autoComplete="new-password"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={PASSWORD_MAX_BYTES}
          aria-describedby={`${id}-hint`}
        />
        <button
          type="button"
          onClick={() => setShow(s => !s)}
          title={show ? 'Hide password' : 'Show password'}
          aria-label={show ? 'Hide password' : 'Show password'}
          aria-pressed={show}
          className="absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-ink-3 transition-colors hover:bg-muted hover:text-ink"
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      <p id={`${id}-hint`} className={cx('mt-1.5 text-[12px]', !value ? 'text-ink-3' : ok ? 'text-emerald-600' : 'text-red-600')}>
        At least {PASSWORD_MIN} characters{value && !ok ? ` — ${PASSWORD_MIN - value.length} more to go` : ''}
      </p>
    </div>
  );
};

type Panel = { kind: 'add' } | { kind: 'role'; user: AppUser } | { kind: 'password'; user: AppUser };

/** Live module — the company's logins on the backend. Only an Admin or Owner can open it. */
const Users: React.FC = () => {
  const roles = getUserRoles();
  const owner = isOwner();
  // A token whose roles cannot be read is left for the server to judge (it answers 403 if not allowed).
  const rolesKnown = roles.length > 0;
  const allowed = !rolesKnown || owner || roles.includes('ROLE_ADMIN');
  /** Signed in as an Admin: Owner logins are read-only. */
  const adminOnly = rolesKnown && !owner;
  const me = useMemo(() => currentUserEmail(), []);

  const list = useAsync<AppUser[]>(() => (allowed ? usersApi.list() : Promise.resolve([])), [allowed]);
  const [search, setSearch] = useState('');
  const [panel, setPanel] = useState<Panel | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserGroup>('Admin');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<AppUser | null>(null);

  const users = useMemo(() => list.data ?? [], [list.data]);
  const isSelf = (u: AppUser) => !!me && u.email.toLowerCase() === me;
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter(u => !q || u.email.toLowerCase().includes(q) || u.userGroup.toLowerCase().includes(q))
      .sort((a, b) => Number(b.email.toLowerCase() === me) - Number(a.email.toLowerCase() === me) || a.email.localeCompare(b.email));
  }, [users, search, me]);
  const enabledOwners = users.filter(u => u.userGroup === 'Owner' && u.enabled).length;
  const off = users.filter(u => !u.enabled).length;

  /** An Admin may look at an Owner's login but not change it. */
  const locked = (u: AppUser) => adminOnly && u.userGroup === 'Owner';
  /** The company must always keep one Owner who can sign in. */
  const lastOwner = (u: AppUser) => u.userGroup === 'Owner' && u.enabled && enabledOwners <= 1;

  const open = (p: Panel) => {
    setEmail('');
    setPassword('');
    setFormError('');
    setRole(p.kind === 'role' ? p.user.userGroup : 'Admin');
    setPanel(p);
  };
  const close = () => {
    setPanel(null);
    setPassword('');
    setFormError('');
  };
  /** Cancel / Esc / click outside. Ignored while a save is on its way, so its result lands in the form it came from. */
  const dismiss = () => { if (!saving) close(); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!panel || saving) return;
    setFormError('');

    let work: () => Promise<unknown>;
    let done: string;
    let failed: string;
    if (panel.kind === 'add') {
      const mail = email.trim().toLowerCase();
      if (!EMAIL.test(mail) || mail.length > 254) { setFormError('Enter a valid email address, like name@company.com'); return; }
      if (users.some(u => u.email.toLowerCase() === mail)) { setFormError(`A user with the email ${mail} already exists`); return; }
      const bad = passwordProblem(password);
      if (bad) { setFormError(bad); return; }
      work = () => usersApi.register({ email: mail, password, userGroup: role });
      done = `Login added for ${mail}`;
      failed = 'Could not add the user. Check the email address and try again.';
    } else if (panel.kind === 'password') {
      const bad = passwordProblem(password);
      if (bad) { setFormError(bad); return; }
      const { id, email: who } = panel.user;
      work = () => usersApi.resetPassword(id, password);
      done = `Password changed for ${who}`;
      failed = 'Could not change the password. Please try again.';
    } else {
      const target = panel.user;
      if (role === target.userGroup) { close(); return; }
      work = () => usersApi.updateGroup(target.id, role);
      done = isSelf(target) ? 'Role changed. Sign out and in again to see it everywhere.' : `${target.email} is now ${role}`;
      failed = 'Could not change the role. Please try again.';
    }

    setSaving(true);
    try {
      await work();
      toast.ok(done);
      close();
      list.reload();
    } catch (err) {
      setFormError(userErrorMessage(err, failed));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (u: AppUser) => {
    setBusyId(u.id);
    try {
      await usersApi.setEnabled(u.id, !u.enabled);
      toast.ok(u.enabled ? `${u.email} can no longer sign in` : `${u.email} can sign in again`);
      list.reload();
    } catch (err) {
      toast.err(userErrorMessage(err, 'Could not change this login. Please try again.'));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await usersApi.remove(deleting.id);
      toast.ok(`Login deleted for ${deleting.email}`);
      setDeleting(null);
      list.reload();
    } catch (err) {
      toast.err(userErrorMessage(err, 'Could not delete this login. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  // A 403 with no reason is an expired sign-in on this server; that one falls through to ErrorNote ("Sign in").
  if (!allowed || userAccessRefused(list.error)) {
    return (
      <>
        <PageHeader title="Users" subtitle="Who can sign in to this workspace" />
        <Card>
          <div className="flex flex-col items-center justify-center gap-2 px-5 py-16 text-center">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-muted text-ink-3"><Lock size={20} /></span>
            <div className="font-medium">Only an Admin or Owner can manage users</div>
            <div className="max-w-sm text-ink-3">Ask an Owner or Admin of your company to add a login or change a password.</div>
          </div>
        </Card>
      </>
    );
  }

  // In the role form, keep a floor role visible for someone who already has one.
  const roleOptions: UserGroup[] = panel?.kind === 'role' && !ROLE_CHOICES.includes(panel.user.userGroup)
    ? [...ROLE_CHOICES, panel.user.userGroup]
    : ROLE_CHOICES;
  const rolePicker = (
    <Field label="Role">
      <Select value={role} onChange={e => { setRole(e.target.value as UserGroup); setFormError(''); }}>
        {roleOptions.map(r => (
          <option key={r} value={r} disabled={r === 'Owner' && adminOnly}
            data-hint={r === 'Owner' && adminOnly ? 'Only an Owner can give this role' : ROLE_HINT[r]}>
            {r}
          </option>
        ))}
      </Select>
    </Field>
  );

  return (
    <>
      <PageHeader
        title="Users"
        subtitle={list.data
          ? `${users.length} ${users.length === 1 ? 'login' : 'logins'}${off ? ` · ${off} turned off` : ''}`
          : 'Who can sign in to this workspace'}
        actions={<Button icon={<UserPlus size={16} />} onClick={() => open({ kind: 'add' })}>Add user</Button>}
      />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <SearchBox value={search} onChange={setSearch} placeholder="Search users" />
          <span className="text-[13px] text-ink-3">Each person signs in with their email and the password you set here.</span>
        </div>
        {list.loading && !list.data ? <Spinner /> : list.error ? <ErrorNote error={list.error} onRetry={list.reload} /> : (
          <DataTable
            rows={rows}
            columns={[
              {
                key: 'email', header: 'Email', sort: u => u.email,
                render: u => (
                  <span className="inline-flex items-center gap-2">
                    <span className={cx('font-medium', !u.enabled && 'text-ink-3')}>{u.email}</span>
                    {isSelf(u) && <Badge>You</Badge>}
                  </span>
                ),
              },
              { key: 'role', header: 'Role', sort: u => u.userGroup, render: u => <Badge tone={ROLE_TONE[u.userGroup] ?? 'gray'}>{u.userGroup || '—'}</Badge> },
              {
                key: 'status', header: 'Sign-in', sort: u => (u.enabled ? 'On' : 'Turned off'),
                render: u => (u.enabled ? <Badge tone="green">On</Badge> : <Badge tone="red">Turned off</Badge>),
              },
              {
                key: 'act', header: '', align: 'right', sort: false, render: u => {
                  const self = isSelf(u);
                  const lock = locked(u);
                  const last = lastOwner(u);
                  return (
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" icon={<KeyRound size={14} />} disabled={lock}
                        title={lock ? OWNER_ONLY : 'Set a new password'} onClick={() => open({ kind: 'password', user: u })} />
                      <Button size="sm" variant="ghost" icon={<Pencil size={14} />} disabled={lock || last}
                        title={lock ? OWNER_ONLY : last ? 'The last Owner must stay an Owner' : 'Change role'}
                        onClick={() => open({ kind: 'role', user: u })} />
                      <Button size="sm" variant="ghost" icon={<Power size={14} />} loading={busyId === u.id}
                        disabled={busyId !== null || (u.enabled && (lock || self || last))}
                        className={u.enabled ? undefined : 'text-emerald-600!'}
                        title={!u.enabled ? 'Turn sign-in back on'
                          : lock ? OWNER_ONLY
                            : self ? 'You cannot turn off your own login'
                              : last ? 'The last Owner’s login cannot be turned off'
                                : 'Turn sign-in off'}
                        onClick={() => toggle(u)} />
                      <Button size="sm" variant="ghost" icon={<Trash2 size={14} />} disabled={lock || self || last}
                        title={lock ? OWNER_ONLY
                          : self ? 'You cannot delete your own login'
                            : last ? 'The last Owner’s login cannot be deleted'
                              : 'Delete login'}
                        onClick={() => setDeleting(u)} />
                    </div>
                  );
                },
              },
            ]}
          />
        )}
      </Card>

      <Drawer
        open={panel !== null}
        title={panel?.kind === 'add' ? 'Add user' : panel?.kind === 'password' ? 'Set a new password' : 'Change role'}
        onClose={dismiss}
        footer={(
          <>
            <Button variant="outline" onClick={dismiss} disabled={saving}>Cancel</Button>
            <Button type="submit" form="user-form" loading={saving}>
              {panel?.kind === 'add' ? 'Add user' : panel?.kind === 'password' ? 'Change password' : 'Save'}
            </Button>
          </>
        )}
      >
        {panel && (
          <form id="user-form" onSubmit={submit} className="space-y-4" noValidate>
            {panel.kind === 'add' ? (
              <Field label="Email">
                <input className="field" type="email" inputMode="email" value={email} onChange={e => { setEmail(e.target.value); setFormError(''); }}
                  placeholder="name@company.com" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={254} />
                <span className="mt-1.5 block text-[12px] text-ink-3">They type this as the username when signing in. It is saved in small letters.</span>
              </Field>
            ) : (
              <div className="rounded-lg bg-muted p-3">
                <div className="text-[12px] text-ink-3">Login</div>
                <div className="mt-0.5 font-medium break-all">{panel.user.email}</div>
              </div>
            )}
            {panel.kind !== 'role' && (
              <PasswordField label={panel.kind === 'add' ? 'Password' : 'New password'} value={password} onChange={v => { setPassword(v); setFormError(''); }} />
            )}
            {panel.kind !== 'password' && rolePicker}
            {formError && <div role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-[13px] text-red-600">{formError}</div>}
            {panel.kind !== 'role' && (
              <p className="text-[12px] text-ink-3">
                {panel.kind === 'add'
                  ? 'Give the email and password to the person yourself. The password is not shown again after you save.'
                  : 'The old password stops working at once. Give the new one to the person yourself.'}
              </p>
            )}
          </form>
        )}
      </Drawer>

      <Confirm
        open={!!deleting}
        title="Delete this login?"
        message={`${deleting?.email} will not be able to sign in any more. This cannot be undone. To stop someone for a while, turn their sign-in off instead.`}
        busy={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />
    </>
  );
};

export default Users;
