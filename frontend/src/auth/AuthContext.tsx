import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { appConfig } from '../config/appConfig';
import { httpRepository } from '../services';
import type { RequestContext } from '../services/repository/DataRepository';
import type { AuthSession, Organisation, Role } from '../types/domain';

const JWT_TOKEN_KEY = 'roadwise_ai_jwt_token_v1';
const LEGACY_DEMO_SESSION_KEY = 'roadwise_ai_demo_session_v1';

export const DEMO_PASSWORD = 'Password123!';

export const DEMO_ORGANISATIONS: Array<{ id: string; name: string; region: string }> = [
  { id: 'org-abc', name: 'ABC Infrastructure Pvt. Ltd.', region: 'Bengaluru Metro Corridor' },
  { id: 'org-metro', name: 'MetroCivil Roadworks Ltd.', region: 'Pune Expressway Sector' },
];

export const DEMO_CREDENTIALS: Record<string, Partial<Record<Role, { email: string; name: string }>>> = {
  'org-abc': {
    owner: { email: 'owner@abcinfra.in', name: 'Ananya Rao' },
    admin: { email: 'admin@abcinfra.in', name: 'Vikram Desai' },
    operations_manager: { email: 'ops@abcinfra.in', name: 'Priya Menon' },
    field_inspector: { email: 'inspector@abcinfra.in', name: 'Rohan Kulkarni' },
  },
  'org-metro': {
    owner: { email: 'owner@metrocivil.in', name: 'Suresh Patil' },
  },
};

interface AuthContextValue {
  session: AuthSession | null;
  loading: boolean;
  organisations: Organisation[];
  requestContext: RequestContext | null;
  login: (email: string, password: string, role?: Role) => Promise<AuthSession>;
  acceptInvite: (input: { token: string; name: string; password: string }) => Promise<AuthSession>;
  switchRole: (role: Role) => Promise<AuthSession | null>;
  switchOrganisation: (organisationId: string) => Promise<AuthSession | null>;
  createWorkspace: (input: {
    organisationName: string;
    region: string;
    adminName: string;
    adminEmail: string;
    password: string;
  }) => Promise<AuthSession>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [organisations] = useState<Organisation[]>(() =>
    appConfig.demoMode
      ? DEMO_ORGANISATIONS.map((o) => ({
          id: o.id,
          name: o.name,
          region: o.region,
          createdAt: '',
          isSample: true,
        }))
      : []
  );
  const [loading, setLoading] = useState(true);

  const signOut = useCallback(() => {
    setSession(null);
    httpRepository.setAccessToken(null);
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(JWT_TOKEN_KEY);
      window.localStorage.removeItem(LEGACY_DEMO_SESSION_KEY);
    }
  }, []);

  useEffect(() => {
    httpRepository.setUnauthorizedHandler(() => {
      signOut();
    });
    return () => {
      httpRepository.setUnauthorizedHandler(null);
    };
  }, [signOut]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(LEGACY_DEMO_SESSION_KEY);
          const storedToken = window.localStorage.getItem(JWT_TOKEN_KEY);
          if (storedToken) {
            try {
              const restored = await httpRepository.restoreSession(storedToken);
              if (mounted) {
                setSession(restored);
              }
            } catch {
              window.localStorage.removeItem(JWT_TOKEN_KEY);
              httpRepository.setAccessToken(null);
            }
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string, role?: Role) => {
    const next = await httpRepository.login(email, password, role);
    setSession(next);
    return next;
  }, []);

  const acceptInvite = useCallback(
    async (input: { token: string; name: string; password: string }) => {
      const next = await httpRepository.acceptInvite(input);
      setSession(next);
      return next;
    },
    []
  );

  const switchRole = useCallback(
    async (role: Role) => {
      if (!appConfig.demoMode || !session) return null;
      const orgCreds = DEMO_CREDENTIALS['org-abc'];
      const cred = orgCreds[role];
      if (!cred) return null;
      return login(cred.email, DEMO_PASSWORD, role);
    },
    [session, login]
  );

  const switchOrganisation = useCallback(
    async (organisationId: string) => {
      if (!appConfig.demoMode) return null;
      const orgCreds = DEMO_CREDENTIALS[organisationId];
      const preferredRole: Role = session?.user.role ?? 'owner';
      const entry =
        orgCreds?.[preferredRole]
          ? ([preferredRole, orgCreds[preferredRole]] as const)
          : orgCreds
          ? (['owner', orgCreds.owner] as const)
          : null;
      if (!entry || !entry[1]) return null;
      return login(entry[1].email, DEMO_PASSWORD, entry[0]);
    },
    [session, login]
  );

  const createWorkspace = useCallback(
    async (input: {
      organisationName: string;
      region: string;
      adminName: string;
      adminEmail: string;
      password: string;
    }) => {
      const next = await httpRepository.registerWorkspace({
        organisationName: input.organisationName,
        region: input.region,
        adminName: input.adminName,
        adminEmail: input.adminEmail,
        password: input.password,
      });
      setSession(next);
      return next;
    },
    []
  );

  const requestContext = useMemo<RequestContext | null>(() => {
    if (!session) return null;
    return {
      userId: session.user.id,
      organisationId: session.organisation.id,
      role: session.user.role,
    };
  }, [session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      loading,
      organisations,
      requestContext,
      login,
      acceptInvite,
      switchRole,
      switchOrganisation,
      createWorkspace,
      signOut,
    }),
    [
      session,
      loading,
      organisations,
      requestContext,
      login,
      acceptInvite,
      switchRole,
      switchOrganisation,
      createWorkspace,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
