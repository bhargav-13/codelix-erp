import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BarChart3, Boxes, Users } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../settings';
import { Button, Field } from '../ui';

const BRAND: string = (import.meta as any).env?.VITE_COMPANY_NAME?.trim() || 'Codelix ERP';

/** The "C" monogram (same drawing as public/logo.svg), in the current text colour. */
const Mark: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" aria-hidden="true">
    <path d="M43.3 20.7a16 16 0 1 0 0 22.6" />
  </svg>
);

const Login: React.FC = () => {
  const { settings } = useSettings();
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username || !password) { setError('Enter your username and password'); return; }
    setLoading(true);
    try {
      const name = username.trim();
      try {
        await signIn({ username: name, password });
      } catch (first: any) {
        // Logins added on the Users page are saved in small letters, and the server compares exactly.
        const lower = name.toLowerCase();
        if ((first?.status === 401 || first?.response?.status === 401) && lower !== name) await signIn({ username: lower, password });
        else throw first;
      }
      navigate('/dashboard');
    } catch (err: any) {
      if (err?.status === 401 || err?.response?.status === 401) setError('Invalid username or password');
      else if (!err?.response && !err?.status) setError('Cannot reach the server. Check your connection and try again.');
      else setError(err?.response?.body?.message || 'Sign in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-root grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-accent p-12 text-accent-fg lg:flex lg:flex-col">
        <div className="flex items-center gap-3">
          {settings.logoDataUrl
            ? <img src={settings.logoDataUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain p-1" />
            : <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15 p-2"><Mark className="h-full w-full" /></span>}
          <span className="text-[18px] font-semibold">{BRAND}</span>
        </div>
        <div className="relative z-10 mt-auto max-w-md">
          <h1 className="text-[34px] font-semibold leading-tight tracking-tight">Run your whole factory from one screen.</h1>
          <p className="mt-3 text-[15px] opacity-80">Orders, stock, production, payments and people — always up to date.</p>
          <div className="mt-8 grid gap-3">
            {[
              { icon: BarChart3, t: 'Live dashboard of sales and dues' },
              { icon: Boxes, t: 'Stock, job work and production tracking' },
              { icon: Users, t: 'Attendance and one-click payroll' },
            ].map(f => (
              <div key={f.t} className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-3">
                <f.icon size={18} /> <span>{f.t}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10" />
        <Mark className="pointer-events-none absolute -bottom-16 right-10 h-[340px] w-[340px] text-white opacity-[.07]" />
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            {settings.logoDataUrl
              ? <img src={settings.logoDataUrl} alt="" className="h-10 w-10 rounded-lg object-contain" />
              : <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent p-2 text-accent-fg"><Mark className="h-full w-full" /></span>}
          </div>
          <h2 className="text-[24px] font-semibold tracking-tight">{BRAND}</h2>
          <p className="mt-1 text-ink-2">Demo workspace</p>
          <div className="mt-8 space-y-4">
            <Field label="Username">
              <input className="field" value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus />
            </Field>
            <Field label="Password">
              <input className="field" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />
            </Field>
            {error && <div className="rounded-lg bg-red-500/10 px-3 py-2 text-[13px] text-red-600">{error}</div>}
            <Button type="submit" loading={loading} className="w-full" icon={!loading ? <ArrowRight size={16} /> : undefined}>
              Sign in
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Login;
