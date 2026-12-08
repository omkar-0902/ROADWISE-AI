import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { appConfig } from '../config/appConfig';
import { dataRepository, httpRepository } from '../services';
import type { RequestContext } from '../services/repository/DataRepository';
import type { AuthSession, Organisation, Role, User } from '../types/domain';

const DEMO_SESSION_KEY = 'roadwise_ai_demo_session_v1';
const JWT_TOKEN_KEY = 'roadwise_ai_jwt_token_v1';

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
    maintenance_crew: { email: 'crew@abcinfra.in', name: 'Karthik Shetty' },
    verification_officer: { email: 'verifier@abcinfra.in', name: 'Meera Nair' },
  },
  'org-metro': {
    owner: { email: 'owner@metrocivil.in', name: 'Siddharth Joshi' },
  },
};

interface AuthContextValue {
  session: AuthSession | null;
  loading: boolean;
  organisations: Organisation[];
  orgUsers: User[];
  requestContext: RequestContext | null;
  login: (email: string, password: string) => Promise<void>;
  acceptInvite: (input: { token: string; name: string; password: string }) => Promise<AuthSession>;
  signInAs: (organisationId: string, userId: string) => Promise<void>;
  switchRole: (role: Role) => Promise<void>;
  switchOrganisation: (organisationId: string) => Promise<void>;
  createWorkspace: (input: {
    organisationName: string;
    region: string;
    adminName: string;
    adminEmail: string;
    password?: string;
  }) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [orgUsers, setOrgUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMockOrgsAndUsers = useCallback(async (orgId?: string) => {
    const orgs = await dataRepository.listDemoOrganisations();
    setOrganisations(orgs);
    const targetOrgId = orgId ?? orgs[0]?.id;
    if (targetOrgId) {
      const users = await dataRepository.listDemoUsers(targetOrgId);
      setOrgUsers(users);
      return { orgs, users };
    }
    return { orgs, users: [] as User[] };
  }, []);

  const signOut = useCallback(() => {
    setSession(null);
    httpRepository.setAccessToken(null);
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(DEMO_SESSION_KEY);
      window.localStorage.removeItem(JWT_TOKEN_KEY);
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
        if (appConfig.useMock) {
          const savedRaw = window.localStorage.getItem(DEMO_SESSION_KEY);
          if (savedRaw) {
            const saved = JSON.parse(savedRaw) as { organisationId: string; userId: string };
            const { orgs, users } = await loadMockOrgsAndUsers(saved.organisationId);
            const org = orgs.find((o) => o.id === saved.organisationId);
            const user = users.find((u) => u.id === saved.userId);
            if (mounted && org && user) {
              setSession({
                user,
                organisation: org,
                accessToken: `mock-token-${user.id}`,
                isDemoMode: true,
              });
              setLoading(false);
              return;
            }
          }
          await loadMockOrgsAndUsers();
        } else {
          setOrganisations(
            DEMO_ORGANISATIONS.map((o) => ({
              id: o.id,
              name: o.name,
              region: o.region,
              createdAt: '',
              isSample: true,
            }))
          );
          const storedToken = window.localStorage.getItem(JWT_TOKEN_KEY);
          if (storedToken) {
            try {
              const restored = await dataRepository.restoreSession(storedToken);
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
  }, [loadMockOrgsAndUsers]);

  const login = useCallback(async (email: string, password: string) => {
    const next = await dataRepository.login(email, password);
    setSession(next);
    if (next.isDemoMode) {
      window.localStorage.setItem(
        DEMO_SESSION_KEY,
        JSON.stringify({ organisationId: next.organisation.id, userId: next.user.id })
      );
    }
  }, []);

  const acceptInvite = useCallback(
    async (input: { token: string; name: string; password: string }): Promise<AuthSession> => {
      const next = await dataRepository.acceptInvite(input);
      setSession(next);
      return next;
    },
    []
  );

  const signInAs = useCallback(
    async (organisationId: string, userId: string) => {
      if (!appConfig.useMock) {
        const orgDemo = DEMO_CREDENTIALS[organisationId];
        const firstEntry = orgDemo ? Object.values(orgDemo)[0] : undefined;
        if (firstEntry) {
          await login(firstEntry.email, DEMO_PASSWORD);
        }
        return;
      }
      const { orgs, users } = await loadMockOrgsAndUsers(organisationId);
      const org = orgs.find((o) => o.id === organisationId);
      const user = users.find((u) => u.id === userId) ?? users[0];
      if (!org || !user) return;
      const next: AuthSession = {
        user,
        organisation: org,
        accessToken: `mock-token-${user.id}`,
        isDemoMode: true,
      };
      setSession(next);
      window.localStorage.setItem(
        DEMO_SESSION_KEY,
        JSON.stringify({ organisationId: org.id, userId: user.id })
      );
    },
    [loadMockOrgsAndUsers, login]
  );

  const switchRole = useCallback(
    async (role: Role) => {
      if (!session) return;
      if (!appConfig.useMock) {
        const cred =
          DEMO_CREDENTIALS[session.organisation.id]?.[role] ??
          DEMO_CREDENTIALS['org-abc'][role];
        if (cred) {
          await login(cred.email, DEMO_PASSWORD);
        }
        return;
      }
      const users = await dataRepository.listDemoUsers(session.organisation.id);
      const match = users.find((u) => u.role === role);
      if (match) {
        await signInAs(session.organisation.id, match.id);
      }
    },
    [session, signInAs, login]
  );

  const switchOrganisation = useCallback(
    async (organisationId: string) => {
      if (!appConfig.useMock) {
        const orgCreds = DEMO_CREDENTIALS[organisationId];
        const preferredRole = session?.user.role ?? 'owner';
        const cred =
          orgCreds?.[preferredRole] ?? (orgCreds ? Object.values(orgCreds)[0] : undefined);
        if (cred) {
          await login(cred.email, DEMO_PASSWORD);
        }
        return;
      }
      const users = await dataRepository.listDemoUsers(organisationId);
      const preferredRole = session?.user.role ?? 'owner';
      const match = users.find((u) => u.role === preferredRole) ?? users[0];
      if (match) {
        await signInAs(organisationId, match.id);
      }
    },
    [session, signInAs, login]
  );

  const createWorkspace = useCallback(
    async (input: {
      organisationName: string;
      region: string;
      adminName: string;
      adminEmail: string;
      password?: string;
    }) => {
      const next = await dataRepository.registerWorkspace({
        organisationName: input.organisationName,
        region: input.region,
        adminName: input.adminName,
        adminEmail: input.adminEmail,
        password: input.password ?? DEMO_PASSWORD,
      });
      if (appConfig.useMock) {
        await loadMockOrgsAndUsers(next.organisation.id);
        window.localStorage.setItem(
          DEMO_SESSION_KEY,
          JSON.stringify({ organisationId: next.organisation.id, userId: next.user.id })
        );
      }
      setSession(next);
    },
    [loadMockOrgsAndUsers]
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
      orgUsers,
      requestContext,
      login,
      acceptInvite,
      signInAs,
      switchRole,
      switchOrganisation,
      createWorkspace,
      signOut,
    }),
    [
      session,
      loading,
      organisations,
      orgUsers,
      requestContext,
      login,
      acceptInvite,
      signInAs,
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
