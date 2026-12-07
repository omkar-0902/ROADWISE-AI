import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Info, ShieldCheck } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { getRoleHomePath } from '../auth/rbac';
import { Logo } from '../components/ui/Logo';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const GetStartedPage: React.FC = () => {
  const { createWorkspace } = useAuth();
  const navigate = useNavigate();

  const [orgName, setOrgName] = useState('');
  const [region, setRegion] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (orgName.trim().length < 2) {
      setError('Organisation name must be at least 2 characters.');
      return;
    }
    if (adminName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!EMAIL_PATTERN.test(adminEmail.trim())) {
      setError('Please enter a valid work email address.');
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
      const created = await createWorkspace({
        organisationName: orgName.trim(),
        region: region.trim() || 'Regional Corridor',
        adminName: adminName.trim(),
        adminEmail: adminEmail.trim(),
        password,
      });
      navigate(getRoleHomePath(created.user.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create workspace.');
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
          <div className="space-y-[6px]">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-primary">
              Organisation Onboarding
            </span>
            <h1 className="font-display text-[26px] font-medium text-on-surface">
              Create your organisation workspace
            </h1>
            <p className="text-[14px] text-on-surface-secondary">
              Set up a private workspace for your maintenance organisation.
            </p>
          </div>

          <div className="flex items-start gap-[8px] p-[10px] border border-primary/25 bg-primary-tint/50 rounded text-[13px] text-on-surface">
            <Info className="w-[16px] h-[16px] text-primary shrink-0 mt-[2px]" />
            <span>
              Joining an existing organisation? Use the invitation link from your Owner or Admin.
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="p-[10px] border border-[#B42318]/40 bg-[#FEF3F2] text-[#B42318] text-[13px] rounded"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-[14px]">
            <div>
              <label htmlFor="ws-org" className="block text-[14px] font-medium mb-[4px]">
                Organisation Name
              </label>
              <input
                id="ws-org"
                required
                minLength={2}
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="e.g. Horizon Highway Maintenance Ltd."
                className="w-full px-[12px] py-[9px] border border-outline rounded text-[14px] focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label htmlFor="ws-region" className="block text-[14px] font-medium mb-[4px]">
                Operating Region / Corridor
              </label>
              <input
                id="ws-region"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="e.g. Western Ring Corridor"
                className="w-full px-[12px] py-[9px] border border-outline rounded text-[14px] focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label htmlFor="ws-role" className="block text-[14px] font-medium mb-[4px]">
                Account Role
              </label>
              <div className="relative">
                <ShieldCheck className="w-[16px] h-[16px] text-primary absolute left-[12px] top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="ws-role"
                  type="text"
                  readOnly
                  value="Owner"
                  aria-readonly="true"
                  className="w-full pl-[36px] pr-[12px] py-[9px] border border-outline rounded text-[14px] bg-surface-soft text-on-surface font-medium cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ws-name" className="block text-[14px] font-medium mb-[4px]">
                Owner Full Name
              </label>
              <input
                id="ws-name"
                required
                minLength={2}
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="e.g. Priya Sharma"
                className="w-full px-[12px] py-[9px] border border-outline rounded text-[14px] focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label htmlFor="ws-email" className="block text-[14px] font-medium mb-[4px]">
                Work Email
              </label>
              <input
                id="ws-email"
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="priya@company.com"
                className="w-full px-[12px] py-[9px] border border-outline rounded text-[14px] focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label htmlFor="ws-password" className="block text-[14px] font-medium mb-[4px]">
                Password (min 8 characters)
              </label>
              <input
                id="ws-password"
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
              <label htmlFor="ws-confirm-password" className="block text-[14px] font-medium mb-[4px]">
                Confirm Password
              </label>
              <input
                id="ws-confirm-password"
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
              disabled={submitting}
              className="w-full h-[46px] rounded bg-primary hover:bg-primary-hover text-on-primary text-[15px] font-medium inline-flex items-center justify-center gap-[8px] disabled:opacity-50"
            >
              <span>{submitting ? 'Creating workspace…' : 'Create Workspace'}</span>
              <ArrowRight className="w-[16px] h-[16px]" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
