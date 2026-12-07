import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Building2, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { ALL_ROLES, getRoleHomePath, ROLE_META } from '../auth/rbac';
import { Logo } from '../components/ui/Logo';
import type { Role } from '../types/domain';

export const AcceptInvitePage: React.FC = () => {
  const { acceptInvite, session } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const token = (searchParams.get('token') ?? searchParams.get('invite') ?? '').trim();
  const rawRole = (searchParams.get('role') ?? '').trim() as Role;
  const invitedRole = ALL_ROLES.includes(rawRole) ? rawRole : null;
  const invitedOrg = (searchParams.get('org') ?? '').trim();

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session) {
      navigate(getRoleHomePath(session.user.role), { replace: true });
    }
  }, [session, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!token || token.length < 6) {
      setError('Invalid or missing invitation token. Request a fresh link from your Owner or Admin.');
      return;
    }
    if (name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const nextSession = await acceptInvite({
        token,
        name: name.trim(),
        password,
      });
      navigate(getRoleHomePath(nextSession.user.role), { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to accept invitation.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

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
        <Link to="/sign-in" className="text-[14px] font-medium text-primary hover:text-primary-hover">
          Sign in
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-[16px] sm:p-[24px]">
        <div className="w-full max-w-[500px] bg-surface border border-outline p-[24px] sm:p-[32px] space-y-[20px]">
          <div className="space-y-[8px]">
            <div className="inline-flex items-center gap-[6px] px-[8px] py-[2px] rounded-tag bg-primary-tint border border-primary/30 text-primary font-mono text-[11px] uppercase tracking-[0.06em]">
              <UserCheck className="w-[12px] h-[12px]" />
              Team Invitation
            </div>
            <h1 className="font-display text-[26px] leading-[1.15] font-medium text-on-surface">
              Accept workspace invitation
            </h1>
            <p className="text-[14px] text-on-surface-secondary">
              Set your name and password to activate your account and join your organisation.
            </p>
          </div>

          {!token && (
            <div
              role="alert"
              className="p-[10px] border border-[#B42318]/40 bg-[#FEF3F2] text-[#B42318] text-[13px] rounded"
            >
              Invalid invitation link: invitation token is missing. Please check the URL from your Owner or Admin.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-[10px] border border-[#B42318]/40 bg-[#FEF3F2] text-[#B42318] text-[13px] rounded"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-[10px]">
            <div>
              <label htmlFor="invite-org" className="block text-[12px] font-mono uppercase text-on-surface-secondary mb-[4px]">
                Organisation
              </label>
              <div className="relative">
                <Building2 className="w-[15px] h-[15px] text-on-surface-secondary absolute left-[10px] top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="invite-org"
                  type="text"
                  readOnly
                  value={invitedOrg || 'Assigned by invitation'}
                  aria-readonly="true"
                  className="w-full pl-[32px] pr-[10px] py-[8px] border border-outline rounded text-[13px] bg-surface-soft text-on-surface cursor-not-allowed"
                />
              </div>
            </div>
            <div>
              <label htmlFor="invite-role" className="block text-[12px] font-mono uppercase text-on-surface-secondary mb-[4px]">
                Assigned Role
              </label>
              <div className="relative">
                <ShieldCheck className="w-[15px] h-[15px] text-primary absolute left-[10px] top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="invite-role"
                  type="text"
                  readOnly
                  value={invitedRole ? ROLE_META[invitedRole].label : 'Assigned by invitation'}
                  aria-readonly="true"
                  className="w-full pl-[32px] pr-[10px] py-[8px] border border-outline rounded text-[13px] bg-surface-soft text-on-surface font-medium cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-[14px]">
            <div>
              <label htmlFor="inv-name" className="block text-[14px] font-medium mb-[4px]">
                Full Name
              </label>
              <input
                id="inv-name"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a secure password"
                className="w-full px-[12px] py-[9px] border border-outline rounded text-[14px] focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label htmlFor="inv-confirm-pw" className="block text-[14px] font-medium mb-[4px]">
                Confirm Password
              </label>
              <input
                id="inv-confirm-pw"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full px-[12px] py-[9px] border border-outline rounded text-[14px] focus:outline-none focus:border-primary"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !token}
              className="w-full h-[46px] rounded bg-primary hover:bg-primary-hover text-on-primary text-[15px] font-medium inline-flex items-center justify-center gap-[8px] disabled:opacity-50"
            >
              <span>{submitting ? 'Activating account…' : 'Accept Invitation & Join'}</span>
              <ArrowRight className="w-[16px] h-[16px]" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
