import React, { useState } from 'react';
import { Lock, LogOut, RefreshCw, Truck } from 'lucide-react';
import { useAuth } from '../../store/useAuth';

export const AuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    status,
    roleError,
    signIn,
    signOut,
    retryMembership,
    enterOfflineDemo,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (status === 'signedIn' || status === 'offlineDemo') {
    return <>{children}</>;
  }

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="liquid-glass rounded-3xl px-8 py-6 flex items-center gap-3">
          <RefreshCw className="w-5 h-5 animate-spin" style={{ color: 'var(--accent)' }} />
          <span className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
            Connecting to AxlePulse Supabase…
          </span>
        </div>
      </div>
    );
  }

  if (status === 'roleError') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="liquid-glass-elevated rounded-3xl max-w-md w-full p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--half-soft)', color: 'var(--half)' }}
            >
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold" style={{ color: 'var(--ink)' }}>
                Fleet Organization Not Linked
              </h1>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                {roleError ?? 'Missing row in public.org_members'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => void retryMembership()}
              className="flex-1 py-2.5 px-4 rounded-2xl text-xs font-bold cursor-pointer flex items-center justify-center gap-2"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry Check
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="py-2.5 px-4 rounded-2xl text-xs font-semibold border cursor-pointer flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--surface-muted)',
                borderColor: 'var(--line)',
                color: 'var(--ink)',
              }}
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    const res = await signIn(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setFormError(res.error ?? 'Sign-in failed.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-5">
      <div className="liquid-glass-elevated rounded-3xl max-w-md w-full p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
          >
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight" style={{ color: 'var(--ink)' }}>
              AxlePulse Fleet
            </h1>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              Owner Sign-In · Supabase Cloud Sync
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              Owner / Staff Email
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@example.com"
              className="w-full px-3.5 py-2.5 rounded-2xl text-sm border outline-none"
              style={{
                backgroundColor: 'var(--surface-muted)',
                borderColor: 'var(--line)',
                color: 'var(--ink)',
              }}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              Password
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-2xl text-sm border outline-none"
              style={{
                backgroundColor: 'var(--surface-muted)',
                borderColor: 'var(--line)',
                color: 'var(--ink)',
              }}
            />
          </div>

          {formError && (
            <div
              className="px-3 py-2 rounded-xl text-xs font-semibold"
              style={{ backgroundColor: 'var(--absent-soft)', color: 'var(--absent)' }}
            >
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-2xl text-sm font-bold cursor-pointer transition-opacity disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
          >
            {submitting ? 'Signing In…' : 'Sign In'}
          </button>
        </form>

        <div className="pt-2 border-t text-center" style={{ borderColor: 'var(--line)' }}>
          <button
            type="button"
            onClick={enterOfflineDemo}
            className="text-xs font-semibold cursor-pointer underline-offset-4 hover:underline"
            style={{ color: 'var(--ink-muted)' }}
          >
            Continue in Offline Demo Mode
          </button>
        </div>
      </div>
    </div>
  );
};
