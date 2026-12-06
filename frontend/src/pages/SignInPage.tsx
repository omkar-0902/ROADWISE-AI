import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, ShieldCheck, Wrench } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { ROLE_META } from '../auth/rbac';
import { dataRepository } from '../services';
import type { Role, User } from '../types/domain';
import { Logo } from '../components/ui/Logo';

export const SignInPage: React.FC = () => {
  const { organisations, signInAs, session } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/app/overview';

  const [selectedOrgId, setSelectedOrgId] = useState<string>('org-abc');
  const [users, setUsers] = useState<User[]>([]);
  const [selectedRole, setSelectedRole] = useState<Role>('administrator');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (session) {
      navigate('/app/overview', { replace: true });
    }
  }, [session, navigate]);

  useEffect(() => {
    if (!selectedOrgId && organisations[0]) {
      setSelectedOrgId(organisations[0].id);
    }
  }, [organisations, selectedOrgId]);

  useEffect(() => {
    if (!selectedOrgId) return;
    dataRepository.listDemoUsers(selectedOrgId).then(setUsers);
  }, [selectedOrgId]);

  const matchingUser = users.find((u) => u.role === selectedRole) ?? users[0];

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchingUser) return;
    setSubmitting(true);
    try {
      await signInAs(selectedOrgId, matchingUser.id);
      navigate(from, { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-soft text-on-surface flex flex-col">
      <header className="h-[64px] bg-surface border-b border-outline px-[20px] sm:px-[32px] flex items-center justify-between">
        <Logo variant="lockup" size={30} href="/" onClick={(e) => { e.preventDefault(); navigate('/'); }} />
        <Link
          to="/get-started"
          className="text-[14px] font-medium text-primary hover:text-primary-hover"
        >
          Create workspace
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-[16px] sm:p-[24px]">
        <div className="w-full max-w-[480px] bg-surface border border-outline p-[24px] sm:p-[32px] space-y-[24px]">
          <div className="space-y-[8px]">
            <div className="inline-flex items-center gap-[8px] px-[8px] py-[2px] rounded-tag bg-primary-tint border border-primary/30 text-primary font-mono text-[11px] uppercase tracking-[0.06em]">
              Prototype demo access
            </div>
            <h1 className="font-display text-[28px] leading-[1.15] font-medium text-on-surface">
              Sign in to ROADWISE AI
            </h1>
            <p className="text-[14px] text-on-surface-secondary">
              Select a client organisation and one of the two workspace roles to enter the
              post-login application.
            </p>
          </div>

          <form onSubmit={handleSignIn} className="space-y-[20px]">
            {/* Organisation selection */}
            <div className="space-y-[6px]">
              <label
                htmlFor="org-select"
                className="block text-[14px] font-medium text-on-surface"
              >
                Client Organisation
              </label>
              <div className="relative">
                <Building2 className="w-[16px] h-[16px] text-on-surface-secondary absolute left-[12px] top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="org-select"
                  value={selectedOrgId}
                  onChange={(e) => setSelectedOrgId(e.target.value)}
                  className="w-full pl-[36px] pr-[12px] py-[10px] border border-outline rounded bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary"
                >
                  {organisations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name} — {org.region}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Two-Role Selection */}
            <div className="space-y-[8px]">
              <span className="block text-[14px] font-medium text-on-surface">
                Workspace Role
              </span>
              <div className="grid grid-cols-1 gap-[10px]" role="radiogroup" aria-label="Workspace role">
                {(['administrator', 'field_ops'] as Role[]).map((role) => {
                  const selected = selectedRole === role;
                  const meta = ROLE_META[role];
                  const Icon = role === 'administrator' ? ShieldCheck : Wrench;
                  const userForRole = users.find((u) => u.role === role);
                  return (
                    <button
                      key={role}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setSelectedRole(role)}
                      className={`text-left p-[14px] border rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        selected
                          ? 'border-primary bg-primary-tint/50'
                          : 'border-outline bg-surface hover:bg-surface-soft'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-[8px]">
                        <span className="inline-flex items-center gap-[8px] font-medium text-[15px] text-on-surface">
                          <Icon
                            className={`w-[17px] h-[17px] ${
                              selected ? 'text-primary' : 'text-on-surface-secondary'
                            }`}
                          />
                          {meta.label}
                        </span>
                        {userForRole && (
                          <span className="font-mono text-[11px] text-on-surface-secondary">
                            {userForRole.name}
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] text-on-surface-secondary mt-[6px]">
                        {meta.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !matchingUser}
              className="w-full h-[46px] rounded bg-primary hover:bg-primary-hover text-on-primary text-[15px] font-medium inline-flex items-center justify-center gap-[8px] transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <span>Enter Workspace</span>
              <ArrowRight className="w-[16px] h-[16px]" />
            </button>
          </form>

          <p className="text-[12px] text-on-surface-secondary border-t border-outline pt-[14px]">
            Sample organisations and seeded records are active for demonstration. Client
            organisations remain strictly isolated.
          </p>
        </div>
      </main>
    </div>
  );
};
