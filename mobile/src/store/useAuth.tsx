import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { setActiveSupabaseContext } from '../api/fleetApi';
import { isSupabaseConfigured, supabase } from '../api/supabaseClient';
import {
  fetchOrgMembership,
  type SupabaseOrgContext,
} from '../api/supabaseFleet';

export type AuthStatus =
  | 'loading'
  | 'signedOut'
  | 'signedIn'
  | 'roleError'
  | 'offlineDemo';

interface AuthContextValue {
  status: AuthStatus;
  isConfigured: boolean;
  email: string | null;
  membership: SupabaseOrgContext | null;
  roleError: string | null;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  retryMembership: () => Promise<void>;
  enterOfflineDemo: () => void;
  exitOfflineDemo: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [status, setStatus] = useState<AuthStatus>(() =>
    isSupabaseConfigured ? 'loading' : 'offlineDemo'
  );
  const [email, setEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [membership, setMembership] = useState<SupabaseOrgContext | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);

  const request = React.useRef(0);
  const resolveMembership = useCallback(async (uid: string, userEmail: string | null) => {
    const version = ++request.current;
    setStatus('loading');
    setRoleError(null);
    const res = await fetchOrgMembership(uid);
    if (request.current !== version) return;
    if (res.ok) {
      setMembership(res.membership);
      setEmail(userEmail);
      setActiveSupabaseContext(res.membership);
      setStatus('signedIn');
    } else {
      setMembership(null);
      request.current++;
      setActiveSupabaseContext(null);
      setRoleError(res.error);
      setStatus('roleError');
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      request.current++;
      setActiveSupabaseContext(null);
      return;
    }

    let mounted = true;
    const cancelRequest = () => { request.current++; };
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        const session = data.session;
        if (session?.user) {
          setUserId(session.user.id);
          void resolveMembership(session.user.id, session.user.email ?? null);
        } else {
          setUserId(null);
          setMembership(null);
          request.current++;
          setActiveSupabaseContext(null);
          setStatus('signedOut');
        }
      })
      .catch(() => {
        if (mounted) setStatus('signedOut');
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (session?.user) {
        setUserId(session.user.id);
        void resolveMembership(session.user.id, session.user.email ?? null);
      } else {
        setUserId(null);
        setEmail(null);
        setMembership(null);
        request.current++;
        setActiveSupabaseContext(null);
        setStatus((prev) => (prev === 'offlineDemo' ? 'offlineDemo' : 'signedOut'));
      }
    });

    return () => {
      cancelRequest();
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [resolveMembership]);

  const signIn = useCallback(
    async (rawEmail: string, password: string) => {
      if (!isSupabaseConfigured) {
        return { ok: false, error: 'Supabase keys are not configured in mobile/.env.' };
      }
      const cleanEmail = rawEmail.trim();
      if (!cleanEmail || !password) {
        return { ok: false, error: 'Please enter both email and password.' };
      }
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      if (data.user) {
        setUserId(data.user.id);
        await resolveMembership(data.user.id, data.user.email ?? cleanEmail);
      }
      return { ok: true };
    },
    [resolveMembership]
  );

  const signOut = useCallback(async () => {
    request.current++;
    setActiveSupabaseContext(null);
    setMembership(null);
    setEmail(null);
    setUserId(null);
    setRoleError(null);
    if (isSupabaseConfigured) {
      await supabase.auth.signOut().catch(() => {});
      setStatus('signedOut');
    } else {
      setStatus('offlineDemo');
    }
  }, []);

  const retryMembership = useCallback(async () => {
    if (userId) {
      await resolveMembership(userId, email);
    }
  }, [userId, email, resolveMembership]);

  const enterOfflineDemo = useCallback(() => {
    request.current++;
    setActiveSupabaseContext(null);
    setStatus('offlineDemo');
  }, []);

  const exitOfflineDemo = useCallback(() => {
    if (isSupabaseConfigured) {
      setStatus('signedOut');
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        status,
        isConfigured: isSupabaseConfigured,
        email,
        membership,
        roleError,
        signIn,
        signOut,
        retryMembership,
        enterOfflineDemo,
        exitOfflineDemo,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
