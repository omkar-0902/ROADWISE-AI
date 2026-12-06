import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { appConfig } from '../config/appConfig';
import { dataRepository } from '../services';
import type { RequestContext } from '../services/repository/DataRepository';
import type { AuthSession, Organisation, Role, User } from '../types/domain';

const SESSION_KEY = 'roadwise_ai_demo_session_v1';

interface AuthContextValue {
  session: AuthSession | null;
  loading: boolean;
  organisations: Organisation[];
  orgUsers: User[];
  requestContext: RequestContext | null;
  signInAs: (organisationId: string, userId: string) => Promise<void>;
  switchRole: (role: Role) => Promise<void>;
  switchOrganisation: (organisationId: string) => Promise<void>;
  createWorkspace: (input: {
    organisationName: string;
    region: string;
    adminName: string;
    adminEmail: string;
  }) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [orgUsers, setOrgUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrgsAndUsers = useCallback(async (orgId?: string) => {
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

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const savedRaw = window.localStorage.getItem(SESSION_KEY);
        if (savedRaw) {
          const saved = JSON.parse(savedRaw) as { organisationId: string; userId: string };
          const { orgs, users } = await loadOrgsAndUsers(saved.organisationId);
          const org = orgs.find((o) => o.id === saved.organisationId);
          const user = users.find((u) => u.id === saved.userId);
          if (mounted && org && user) {
            setSession({ user, organisation: org, isDemoMode: appConfig.enableDemoAuth });
            setLoading(false);
            return;
          }
        }
        await loadOrgsAndUsers();
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loadOrgsAndUsers]);

  const signInAs = useCallback(
    async (organisationId: string, userId: string) => {
      const { orgs, users } = await loadOrgsAndUsers(organisationId);
      const org = orgs.find((o) => o.id === organisationId);
      const user = users.find((u) => u.id === userId) ?? users[0];
      if (!org || !user) return;
      const next: AuthSession = { user, organisation: org, isDemoMode: appConfig.enableDemoAuth };
      setSession(next);
      window.localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ organisationId: org.id, userId: user.id })
      );
    },
    [loadOrgsAndUsers]
  );

  const switchRole = useCallback(
    async (role: Role) => {
      if (!session) return;
      const users = await dataRepository.listDemoUsers(session.organisation.id);
      const match = users.find((u) => u.role === role);
      if (match) {
        await signInAs(session.organisation.id, match.id);
      }
    },
    [session, signInAs]
  );

  const switchOrganisation = useCallback(
    async (organisationId: string) => {
      const users = await dataRepository.listDemoUsers(organisationId);
      const preferredRole = session?.user.role ?? 'administrator';
      const match = users.find((u) => u.role === preferredRole) ?? users[0];
      if (match) {
        await signInAs(organisationId, match.id);
      }
    },
    [session, signInAs]
  );

  const createWorkspace = useCallback(
    async (input: {
      organisationName: string;
      region: string;
      adminName: string;
      adminEmail: string;
    }) => {
      const { organisation, user } = await dataRepository.createWorkspace(input);
      await loadOrgsAndUsers(organisation.id);
      const next: AuthSession = {
        user,
        organisation,
        isDemoMode: appConfig.enableDemoAuth,
      };
      setSession(next);
      window.localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ organisationId: organisation.id, userId: user.id })
      );
    },
    [loadOrgsAndUsers]
  );

  const signOut = useCallback(() => {
    setSession(null);
    window.localStorage.removeItem(SESSION_KEY);
  }, []);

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
