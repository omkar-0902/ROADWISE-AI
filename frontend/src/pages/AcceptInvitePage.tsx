import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2, Lock, User } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { getRoleHomePath } from '../auth/rbac';
import { Logo } from '../components/ui/Logo';

export const AcceptInvitePage: React.FC = () => {
  const { acceptInvite, session } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') ?? searchParams.get('invite') ?? '').trim();

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session) {
      navigate(getRoleHomePath(session.user.role), { replace: true });
    }
  }, [session, navigate]);

  const trimmedName = name.trim();
  const nameError =
    trimmedName.length === 0
      ? 'Full name is required.'
      : trimmedName.length < 2
      ? 'Full name must be at least 2 characters.'
      : null;
  const passwordError =
    password.length < 8 ? 'Password must be at least 8 characters.' : null;
  const confirmError =
    confirmPassword.length === 0
      ? 'Please confirm your password.'
      : confirmPassword !== password
      ? 'Passwords do not match.'
      : null;

  const isFormValid = !nameError && !passwordError && !confirmError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!token || !isFormValid) return;

    setError(null);
    setSubmitting(true);
    try {
      const nextSession = await acceptInvite({
        token,
        name: trimmedName,
        password,
      });
      navigate(getRoleHomePath(nextSession.user.role), { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to accept invitation. The link may be invalid or already used.'
      );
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
        <div className="w-full max-w-[460px] bg-surface border border-outline p-[24px] sm:p-[32px] space-y-[20px]">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-primary">
              Team Invitation
            </p>
            <h1 className="font-display text-[24px] font-semibold tracking-tight text-on-surface mt-[4px]">
              Accept Invitation & Join Organisation
            </h1>
            <p className="text-[14px] text-on-surface-secondary mt-[4px]">
              Complete your account details below to join your team on ROADWISE AI.
            </p>
          </div>

          {!token ? (
            <div className="space-y-[16px]">
              <div
                role="alert"
                className="border border-[#B42318]/40 bg-[#FEF3F2] px-[14px] py-[12px] text-[13px] text-[#B42318] flex items-start gap-[10px]"
              >
                <AlertCircle className="w-[16px] h-[16px] shrink-0 mt-[2px]" />
                <div>
                  <div className="font-medium">Invitation token missing</div>
                  <p className="mt-[2px]">
                    This link does not include an invitation token. Ask your organisation Owner or
                    Admin to send a valid invite link from Team &amp; Crews.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <Link to="/sign-in" className="text-primary font-medium hover:underline">
                  Go to Sign in
                </Link>
                <Link to="/" className="text-on-surface-secondary hover:text-on-surface">
                  Back to home
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="border border-primary/30 bg-primary-tint/50 px-[12px] py-[9px] text-[12px] text-on-surface flex items-center gap-[8px]">
                <CheckCircle2 className="w-[15px] h-[15px] text-primary shrink-0" />
                <span>Invitation token detected. Set your name and password to activate access.</span>
              </div>

              {error && (
                <div
                  role="alert"
                  className="border border-[#B42318]/40 bg-[#FEF3F2] px-[12px] py-[10px] text-[13px] text-[#B42318] flex items-start gap-[8px]"
                >
                  <AlertCircle className="w-[16px] h-[16px] shrink-0 mt-[1px]" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-[14px]">
                <div>
                  <label htmlFor="accept-name" className="block text-[13px] font-medium mb-[4px]">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-[15px] h-[15px] text-on-surface-secondary absolute left-[10px] top-1/2 -translate-y-1/2" />
                    <input
                      id="accept-name"
                      type="text"
                      required
                      minLength={2}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Rohan Kulkarni"
                      className="w-full pl-[32px] pr-[12px] py-[10px] border border-outline rounded text-[14px] focus:outline-none focus:border-primary"
                    />
                  </div>
                  {touched && nameError && (
                    <p className="text-[12px] text-[#B42318] mt-[4px]">{nameError}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="accept-password" className="block text-[13px] font-medium mb-[4px]">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-[15px] h-[15px] text-on-surface-secondary absolute left-[10px] top-1/2 -translate-y-1/2" />
                    <input
                      id="accept-password"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full pl-[32px] pr-[12px] py-[10px] border border-outline rounded text-[14px] focus:outline-none focus:border-primary"
                    />
                  </div>
                  {touched && passwordError && (
                    <p className="text-[12px] text-[#B42318] mt-[4px]">{passwordError}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="accept-confirm" className="block text-[13px] font-medium mb-[4px]">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="w-[15px] h-[15px] text-on-surface-secondary absolute left-[10px] top-1/2 -translate-y-1/2" />
                    <input
                      id="accept-confirm"
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full pl-[32px] pr-[12px] py-[10px] border border-outline rounded text-[14px] focus:outline-none focus:border-primary"
                    />
                  </div>
                  {touched && confirmError && (
                    <p className="text-[12px] text-[#B42318] mt-[4px]">{confirmError}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-[8px] py-[11px] rounded bg-primary text-on-primary text-[15px] font-medium hover:bg-primary-hover disabled:opacity-50"
                >
                  {submitting ? 'Activating account…' : 'Accept Invitation & Continue'}
                  <ArrowRight className="w-[16px] h-[16px]" />
                </button>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
};
