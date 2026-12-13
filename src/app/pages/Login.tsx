import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BarChart3, Boxes, ScanFace } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { CodelixLogo, CodelixMark } from '../brand';
import { Scene } from '../help/scenes';
import { useSettings } from '../settings';
import { Button, Field } from '../ui';

const BRAND: string = (import.meta as any).env?.VITE_COMPANY_NAME?.trim() || 'Codelix ERP';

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
      <div className="login-art relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col">
        {settings.logoDataUrl
          ? (
            <div className="flex items-center gap-3">
              <img src={settings.logoDataUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain p-1" />
              <span className="text-[18px] font-semibold">{BRAND}</span>
            </div>
          )
          : <CodelixLogo white className="h-14 self-start" />}
        <div className="relative z-10 mt-auto max-w-md">
          <h1 className="text-[34px] font-semibold leading-tight tracking-tight">Run your whole factory from one screen.</h1>
          <p className="mt-3 text-[15px] text-white/75">Orders, stock, production, payments and people — always up to date.</p>
          <div className="mt-7 rounded-2xl bg-white/10 p-1.5 ring-1 ring-white/15 backdrop-blur">
            <Scene id="flow" lang="en" className="!border-0" />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-[12.5px]">
            {[
              { icon: BarChart3, t: 'Live sales and dues' },
              { icon: Boxes, t: 'Stock and job work' },
              { icon: ScanFace, t: 'Face attendance' },
            ].map(f => (
              <div key={f.t} className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2.5 ring-1 ring-white/10">
                <f.icon size={16} className="shrink-0" /> <span className="leading-tight">{f.t}</span>
              </div>
            ))}
          </div>
        </div>
        <CodelixMark mono className="pointer-events-none absolute -right-10 -top-14 h-[380px] w-auto text-white opacity-[.06]" />
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm">
          {settings.logoDataUrl
            ? <img src={settings.logoDataUrl} alt="" className="mb-8 h-12 w-12 rounded-lg object-contain" />
            : <CodelixLogo className="mb-9 h-[60px] text-ink" />}
          <h2 className="text-[24px] font-semibold tracking-tight">Sign in to {BRAND}</h2>
          <p className="mt-1 text-ink-2">Demo workspace</p>
          <div className="mt-7 space-y-4">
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
          <p className="mt-8 text-center text-[12px] text-ink-3">A product of Codelix IT Solutions Pvt. Ltd.</p>
        </form>
      </div>
    </div>
  );
};

export default Login;
