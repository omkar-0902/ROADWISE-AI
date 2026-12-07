import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Building2, Lock, Mail, UserCheck } from 'lucide-react';
import {
  DEMO_CREDENTIALS,
  DEMO_ORGANISATIONS,
  DEMO_PASSWORD,
  useAuth,
} from '../auth/AuthContext';
import { ALL_ROLES, ROLE_META } from '../auth/rbac';
import { appConfig } from '../config/appConfig';
import { Logo } from '../components/ui/Logo';
import type { Role } from '../types/domain';

export const SignInPage: React.FC = () => {
  const { login, acceptInvite, session } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get('invite') ?? searchParams.get('token');
  const from = (location.state as { from?: string } | null)?.from ?? '/app/overview';

  const [email, setEmail] = useState('owner@abcinfra.in');
  const [password, setPassword] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [invitePassword, setInvitePassword] = useState('');
  const [selectedOrgId, setSelectedOrgId] = useState<string>('org-abc');
  const [selectedDemoRole, setSelectedDemoRole] = useState<Role>('owner');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session) {
      navigate('/app/overview', { replace: true });
    }
  }, [session, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoQuickSignIn = async () => {
    setError(null);
    const cred =
      DEMO_CREDENTIALS[selectedOrgId]?.[selectedDemoRole] ??
      Object.values(DEMO_CREDENTIALS[selectedOrgId] ?? {})[0];
    if (!cred) return;
    setSubmitting(true);
    try {
      await login(cred.email, DEMO_PASSWORD);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteToken) return;
    setError(null);
    setSubmitting(true);
    try {
      await acceptInvite({
        token: inviteToken,
        name: inviteName.trim(),
        password: invitePassword,
      });
      navigate('/app/overview', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to accept invitation.');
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
          {inviteToken ? (
            <>
              <div className="space-y-[8px]">
                <div className="inline-flex items-center gap-[6px] px-[8px] py-[2px] rounded-tag bg-primary-tint border border-primary/30 text-primary font-mono text-[11px] uppercase tracking-[0.06em]">
                  <UserCheck className="w-[12px] h-[12px]" />
                  Team invitation
                </div>
                <h1 className="font-display text-[26px] leading-[1.15] font-medium text-on-surface">
                  Accept workspace invitation
                </h1>
                <p className="text-[14px] text-on-surface-secondary">
                  Set your full name and password to activate your account.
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

              <form onSubmit={handleAcceptInvite} className="space-y-[14px]">
                <div>
                  <label htmlFor="inv-name" className="block text-[14px] font-medium mb-[4px]">
                    Full Name
                  </label>
                  <input
                    id="inv-name"
                    required
                    minLength={2}
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="e.g. Rohan Kulkarni"
                    className="w-full px-[12px] py-[9px] border border-outline rounded text-[14px] focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label htmlFor="inv-pw" className="block text-[14px] font-medium mb-[4px]">
                    Password (min 8 characters)
                  </label>
                  <input
                    id="inv-pw"
                    type="password"
                    required
                    minLength={8}
                    value={invitePassword}
                    onChange={(e) => setInvitePassword(e.target.value)}
                    className="w-full px-[12px] py-[9px] border border-outline rounded text-[14px] focus:outline-none focus:border-primary"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-[46px] rounded bg-primary hover:bg-primary-hover text-on-primary text-[15px] font-medium inline-flex items-center justify-center gap-[8px] disabled:opacity-50"
                >
                  <span>{submitting ? 'Activating…' : 'Join Workspace'}</span>
                  <ArrowRight className="w-[16px] h-[16px]" />
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="space-y-[8px]">
                <div className="inline-flex items-center gap-[8px] px-[8px] py-[2px] rounded-tag bg-primary-tint border border-primary/30 text-primary font-mono text-[11px] uppercase tracking-[0.06em]">
                  {appConfig.useMock ? 'Offline Mock Mode' : 'JWT Authenticated Workspace'}
                </div>
                <h1 className="font-display text-[28px] leading-[1.15] font-medium text-on-surface">
                  Sign in to ROADWISE AI
                </h1>
                <p className="text-[14px] text-on-surface-secondary">
                  Enter your organisation account credentials to access your scoped workspace.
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
                      placeholder="owner@abcinfra.in"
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
                      required={!appConfig.useMock}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full pl-[36px] pr-[12px] py-[10px] border border-outline rounded text-[14px] focus:outline-none focus:border-primary"
                    />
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

              {appConfig.enableDemoAuth && (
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
                        setSelectedDemoRole('owner');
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
                      const selected = selectedDemoRole === role;
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() => {
                            setSelectedDemoRole(role);
                            if (cred) setEmail(cred.email);
                          }}
                          className={`text-left p-[10px] border rounded transition-colors ${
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

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleDemoQuickSignIn}
                    className="w-full h-[40px] rounded border border-primary text-primary hover:bg-primary-tint/40 text-[13px] font-medium inline-flex items-center justify-center gap-[6px] disabled:opacity-50"
                  >
                    Sign in as {ROLE_META[selectedDemoRole].shortLabel}
                    <ArrowRight className="w-[14px] h-[14px]" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
};
