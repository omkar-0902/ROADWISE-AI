import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { Logo } from '../components/ui/Logo';

export const GetStartedPage: React.FC = () => {
  const { createWorkspace } = useAuth();
  const navigate = useNavigate();

  const [orgName, setOrgName] = useState('');
  const [region, setRegion] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [createdInviteUrl, setCreatedInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim() || !adminName.trim() || !adminEmail.trim()) return;
    await createWorkspace({
      organisationName: orgName,
      region: region || 'Regional Corridor',
      adminName,
      adminEmail,
    });
    const token = Math.random().toString(36).slice(2, 10);
    setCreatedInviteUrl(`${window.location.origin}/sign-in?invite=${token}`);
  };

  const handleCopy = () => {
    if (!createdInviteUrl) return;
    navigator.clipboard?.writeText(createdInviteUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-surface-soft text-on-surface flex flex-col">
      <header className="h-[64px] bg-surface border-b border-outline px-[20px] sm:px-[32px] flex items-center justify-between">
        <Logo variant="lockup" size={30} href="/" onClick={(e) => { e.preventDefault(); navigate('/'); }} />
        <Link to="/sign-in" className="text-[14px] font-medium text-primary hover:text-primary-hover">
          Sign in
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-[16px] sm:p-[24px]">
        <div className="w-full max-w-[500px] bg-surface border border-outline p-[24px] sm:p-[32px] space-y-[20px]">
          {!createdInviteUrl ? (
            <>
              <div className="space-y-[6px]">
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-primary">
                  Administrator Onboarding
                </span>
                <h1 className="font-display text-[26px] font-medium text-on-surface">
                  Create your organisation workspace
                </h1>
                <p className="text-[14px] text-on-surface-secondary">
                  Set up a private workspace for your maintenance organisation. You will sign in
                  as Administrator and can invite Field Operations Team members.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-[14px]">
                <div>
                  <label htmlFor="ws-org" className="block text-[14px] font-medium mb-[4px]">
                    Organisation Name
                  </label>
                  <input
                    id="ws-org"
                    required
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
                  <label htmlFor="ws-name" className="block text-[14px] font-medium mb-[4px]">
                    Administrator Full Name
                  </label>
                  <input
                    id="ws-name"
                    required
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

                <button
                  type="submit"
                  className="w-full h-[46px] rounded bg-primary hover:bg-primary-hover text-on-primary text-[15px] font-medium inline-flex items-center justify-center gap-[8px]"
                >
                  Create Workspace
                  <ArrowRight className="w-[16px] h-[16px]" />
                </button>
              </form>
            </>
          ) : (
            <div className="space-y-[16px]">
              <h1 className="font-display text-[24px] font-medium text-on-surface">
                Workspace ready
              </h1>
              <p className="text-[14px] text-on-surface-secondary">
                Your organisation workspace has been created. Share the copyable invite link below
                with team members (prototype mode does not send emails).
              </p>
              <div className="flex items-center gap-[8px]">
                <input
                  readOnly
                  value={createdInviteUrl}
                  aria-label="Team invite link"
                  className="flex-1 px-[10px] py-[8px] border border-outline rounded bg-surface-soft font-mono text-[12px]"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-[12px] py-[8px] border border-outline rounded text-[13px] font-medium inline-flex items-center gap-[6px] hover:bg-surface-soft"
                >
                  {copied ? <Check className="w-[14px] h-[14px] text-[#1E6B52]" /> : <Copy className="w-[14px] h-[14px]" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate('/app/overview')}
                className="w-full h-[46px] rounded bg-primary hover:bg-primary-hover text-on-primary text-[15px] font-medium inline-flex items-center justify-center gap-[8px]"
              >
                Open Workspace Overview
                <ArrowRight className="w-[16px] h-[16px]" />
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
