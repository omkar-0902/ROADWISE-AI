import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Building2, Lock, Mail, ShieldCheck } from 'lucide-react';
import {
  DEMO_CREDENTIALS,
  DEMO_ORGANISATIONS,
  DEMO_PASSWORD,
  useAuth,
} from '../auth/AuthContext';
import { ALL_ROLES, canAccessRoute, getRoleHomePath, ROLE_META } from '../auth/rbac';
import { appConfig } from '../config/appConfig';
import { Logo } from '../components/ui/Logo';
import type { Role } from '../types/domain';

export const SignInPage: React.FC = () => {
  const { login, session } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const legacyInviteToken = searchParams.get('invite') ?? searchParams.get('token');
  const from = (location.state as { from?: string } | null)?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<Role>('owner');
  const [selectedOrgId, setSelectedOrgId] = useState<string>('org-abc');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session) {
      const target =
        from && canAccessRoute(session.user.role, from)
          ? from
          : getRoleHomePath(session.user.role);
      navigate(target, { replace: true });
    }
  }, [session, navigate, from]);

  if (legacyInviteToken) {
    return (
      <Navigate
        to={`/accept-invite?token=${encodeURIComponent(legacyInviteToken)}`}
        replace
      />
    );
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter your work email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const loggedIn = await login(trimmedEmail, password, selectedRole);
      const target =
        from && canAccessRoute(loggedIn.user.role, from)
          ? from
          : getRoleHomePath(loggedIn.user.role);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoQuickSignIn = async (role: Role) => {
    setError(null);
    const cred = DEMO_CREDENTIALS[selectedOrgId]?.[role];
    if (!cred) return;
    setEmail(cred.email);
    setSelectedRole(role);
    setSubmitting(true);
    try {
      const loggedIn = await login(cred.email, DEMO_PASSWORD, role);
      navigate(getRoleHomePath(loggedIn.user.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const availableDemoRoles = ALL_ROLES.filter(
    (r) => Boolean(DEMO_CREDENTIALS[selectedOrgId]?.[r])
  );

  return (
    <div className="min-h-screen bg-surface-soft text-on-surface flex flex-col">
      <header className="h-[64px] bg-surface border-b border-outline px-[20px] sm:px-[32px] flex items-center justify-between">
        <Logo
          variant="lockup"
          size={30}
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
        />
        <Link
          to="/get-started"
          className="text-[14px] font-medium text-primary hover:text-primary-hover"
        >
          Create workspace
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-[16px] sm:p-[24px]">
        <div className="w-full max-w-[520px] bg-surface border border-outline p-[24px] sm:p-[32px] space-y-[22px]">
          <div className="space-y-[8px]">
            <div className="inline-flex items-center gap-[8px] px-[8px] py-[2px] rounded-tag bg-primary-tint border border-primary/30 text-primary font-mono text-[11px] uppercase tracking-[0.06em]">
              JWT Authenticated Workspace
            </div>
            <h1 className="font-display text-[28px] leading-[1.15] font-medium text-on-surface">
              Sign in to ROADWISE AI
            </h1>
            <p className="text-[14px] text-on-surface-secondary">
              Enter your account credentials and select your platform role to sign in.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-[10px] border border-[#B42318]/40 bg-[#FEF3F2] text-[#B42318] text-[13px] rounded"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-[14px]">
            <div>
              <label htmlFor="signin-email" className="block text-[14px] font-medium mb-[4px]">
                Work Email
              </label>
              <div className="relative">
                <Mail className="w-[16px] h-[16px] text-on-surface-secondary absolute left-[12px] top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="signin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full pl-[36px] pr-[12px] py-[10px] border border-outline rounded text-[14px] focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signin-pw" className="block text-[14px] font-medium mb-[4px]">
                Password
              </label>
              <div className="relative">
                <Lock className="w-[16px] h-[16px] text-on-surface-secondary absolute left-[12px] top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="signin-pw"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full pl-[36px] pr-[12px] py-[10px] border border-outline rounded text-[14px] focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signin-role" className="block text-[14px] font-medium mb-[4px]">
                Role
              </label>
              <div className="relative">
                <ShieldCheck className="w-[16px] h-[16px] text-on-surface-secondary absolute left-[12px] top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="signin-role"
                  aria-label="Role"
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as Role)}
                  className="w-full pl-[36px] pr-[12px] py-[10px] border border-outline rounded text-[14px] bg-surface focus:outline-none focus:border-primary"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_META[r].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-[46px] rounded bg-primary hover:bg-primary-hover text-on-primary text-[15px] font-medium inline-flex items-center justify-center gap-[8px] transition-colors disabled:opacity-50"
            >
              <span>{submitting ? 'Signing in…' : 'Sign In'}</span>
              <ArrowRight className="w-[16px] h-[16px]" />
            </button>
          </form>

          {appConfig.demoMode && (
            <div className="border-t border-outline pt-[18px] space-y-[12px]">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-on-surface-secondary">
                  Demo Quick Sign-In (Password123!)
                </span>
              </div>

              <div className="relative">
                <Building2 className="w-[15px] h-[15px] text-on-surface-secondary absolute left-[10px] top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  aria-label="Demo Organisation"
                  value={selectedOrgId}
                  onChange={(e) => {
                    const nextOrg = e.target.value;
                    setSelectedOrgId(nextOrg);
                    setSelectedRole('owner');
                  }}
                  className="w-full pl-[32px] pr-[10px] py-[8px] border border-outline rounded bg-surface-soft text-[13px]"
                >
                  {DEMO_ORGANISATIONS.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name} — {org.region}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[8px]">
                {availableDemoRoles.map((role) => {
                  const cred = DEMO_CREDENTIALS[selectedOrgId]?.[role];
                  const selected = selectedRole === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemoQuickSignIn(role)}
                      className={`text-left p-[10px] border rounded transition-colors disabled:opacity-50 ${
                        selected
                          ? 'border-primary bg-primary-tint/50'
                          : 'border-outline bg-surface hover:bg-surface-soft'
                      }`}
                    >
                      <div className="text-[13px] font-medium text-on-surface">
                        {ROLE_META[role].label}
                      </div>
                      {cred && (
                        <div className="font-mono text-[11px] text-on-surface-secondary truncate">
                          {cred.email}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
