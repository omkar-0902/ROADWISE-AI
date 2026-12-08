import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Plus, UserPlus, Users } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { ALL_ROLES, hasPermission, ROLE_META } from '../../auth/rbac';
import { DataTable, type ColumnDef } from '../../components/app/DataTable';
import { Drawer } from '../../components/app/Drawer';
import { PageHeader } from '../../components/app/PageHeader';
import { useToast } from '../../components/app/Toast';
import { dataRepository } from '../../services';
import type { Crew, Invitation, Role, User } from '../../types/domain';

interface InviteMemberFormProps {
  assignableRoles: Role[];
  onInvite: (values: { email: string; role: Role }) => Promise<void>;
}

const InviteMemberForm: React.FC<InviteMemberFormProps> = ({ assignableRoles, onInvite }) => {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('field_inspector');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      await onInvite({ email: email.trim(), role });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-[14px]">
      <div>
        <label htmlFor="inv-email" className="block text-[13px] font-medium mb-[4px]">
          Work Email
        </label>
        <input
          id="inv-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@company.com"
          className="w-full px-[10px] py-[9px] border border-outline rounded text-[14px]"
        />
      </div>
      <div>
        <label htmlFor="inv-role" className="block text-[13px] font-medium mb-[4px]">
          Role
        </label>
        <select
          id="inv-role"
          value={role}
          onChange={(e) => setRole(e.target.value as Role)}
          className="w-full px-[10px] py-[9px] border border-outline rounded text-[14px] bg-surface"
        >
          {assignableRoles.map((r) => (
            <option key={r} value={r}>
              {ROLE_META[r].label}
            </option>
          ))}
        </select>
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium disabled:opacity-50"
      >
        {submitting ? 'Generating…' : 'Generate Invite Link'}
      </button>
    </form>
  );
};

interface CrewFormProps {
  initialCrew?: Crew;
  crewCandidates: User[];
  leadCandidates: User[];
  onSave: (values: { id?: string; name: string; leadId?: string; memberIds: string[] }) => Promise<void>;
}

const CrewForm: React.FC<CrewFormProps> = ({
  initialCrew,
  crewCandidates,
  leadCandidates,
  onSave,
}) => {
  const [name, setName] = useState(initialCrew?.name ?? '');
  const [leadId, setLeadId] = useState(initialCrew?.leadId ?? '');
  const [memberIds, setMemberIds] = useState<string[]>(initialCrew?.memberIds ?? []);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setFormError(null);
    setSaving(true);
    try {
      await onSave({
        id: initialCrew?.id,
        name: name.trim(),
        leadId: leadId || undefined,
        memberIds,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save crew.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-[14px]">
      {formError && (
        <div
          role="alert"
          className="px-[12px] py-[10px] border border-[#B42318]/40 bg-[#FEF3F2] text-[#B42318] text-[13px]"
        >
          {formError}
        </div>
      )}
      <div>
        <label htmlFor="crew-name" className="block text-[13px] font-medium mb-[4px]">
          Crew Name
        </label>
        <input
          id="crew-name"
          required
          minLength={2}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Crew Gamma — West Corridor"
          className="w-full px-[10px] py-[9px] border border-outline rounded text-[14px]"
        />
      </div>
      <div>
        <label htmlFor="crew-lead" className="block text-[13px] font-medium mb-[4px]">
          Crew Lead (Optional)
        </label>
        <select
          id="crew-lead"
          value={leadId}
          onChange={(e) => setLeadId(e.target.value)}
          className="w-full px-[10px] py-[9px] border border-outline rounded text-[14px] bg-surface"
        >
          <option value="">No lead assigned</option>
          {leadCandidates.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} ({ROLE_META[u.role]?.label ?? u.role})
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-[6px]">
        <span className="block text-[13px] font-medium">Maintenance Crew Members</span>
        {crewCandidates.length === 0 ? (
          <p className="text-[12px] text-on-surface-secondary">
            No active users with the Maintenance Crew role yet. You can still create the crew now and assign members later.
          </p>
        ) : (
          crewCandidates.map((u) => (
            <label key={u.id} className="flex items-center gap-[8px] text-[13px] cursor-pointer">
              <input
                type="checkbox"
                checked={memberIds.includes(u.id)}
                onChange={() =>
                  setMemberIds((prev) =>
                    prev.includes(u.id) ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                  )
                }
                className="accent-primary"
              />
              <span>{u.name}</span>
            </label>
          ))
        )}
      </div>
      <button
        type="submit"
        disabled={saving}
        className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium disabled:opacity-50"
      >
        {saving ? 'Saving…' : 'Save Crew'}
      </button>
    </form>
  );
};

export const TeamPage: React.FC = () => {
  const { session, requestContext } = useAuth();
  const { pushToast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [crews, setCrews] = useState<Crew[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [crewDrawerOpen, setCrewDrawerOpen] = useState(false);
  const [editingCrew, setEditingCrew] = useState<Crew | undefined>(undefined);

  const closeInviteDrawer = useCallback(() => setInviteOpen(false), []);
  const closeCrewDrawer = useCallback(() => setCrewDrawerOpen(false), []);

  const load = useCallback(async () => {
    if (!requestContext) return;
    setLoading(true);
    try {
      const [u, c, inv] = await Promise.all([
        dataRepository.listUsers(requestContext),
        dataRepository.listCrews(requestContext),
        dataRepository.listInvitations(requestContext),
      ]);
      setUsers(u);
      setCrews(c);
      setInvitations(inv);
    } finally {
      setLoading(false);
    }
  }, [requestContext]);

  useEffect(() => {
    load();
  }, [load]);

  const handleInvite = async (values: { email: string; role: Role }) => {
    if (!requestContext || !values.email.trim()) return;
    try {
      await dataRepository.inviteMember(requestContext, values);
      pushToast('Invitation link generated.', 'success');
      setInviteOpen(false);
      await load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to send invitation.', 'error');
    }
  };

  const getFullInviteUrl = (inv: Invitation) => {
    const rawUrl = inv.inviteUrl || `/accept-invite?token=${inv.token}`;
    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
      return rawUrl;
    }
    const normalizedPath = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
    return `${window.location.origin}${normalizedPath}`;
  };

  const handleCopyInvite = (inv: Invitation) => {
    const url = getFullInviteUrl(inv);
    navigator.clipboard?.writeText(url);
    setCopiedId(inv.id);
    pushToast('Invite link copied.', 'success');
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const handleRoleChange = async (userId: string, role: Role) => {
    if (!requestContext) return;
    try {
      await dataRepository.updateMemberRole(requestContext, userId, role);
      pushToast('Member role updated.', 'success');
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to change role.', 'error');
    }
  };

  const handleToggleStatus = async (user: User) => {
    if (!requestContext) return;
    const next = user.status === 'active' ? 'deactivated' : 'active';
    try {
      await dataRepository.setMemberStatus(requestContext, user.id, next);
      pushToast(`Member ${next}.`, 'success');
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update status.', 'error');
    }
  };

  const handleSaveCrew = async (values: {
    id?: string;
    name: string;
    leadId?: string;
    memberIds: string[];
  }) => {
    if (!requestContext || !values.name.trim()) return;
    try {
      await dataRepository.upsertCrew(requestContext, values);
      pushToast(values.id ? 'Crew updated.' : 'Crew added.', 'success');
      setCrewDrawerOpen(false);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save crew.';
      pushToast(msg, 'error');
      throw err;
    }
  };

  const crewCandidates = users.filter((u) => u.role === 'maintenance_crew' && u.status === 'active');
  const leadCandidates = users.filter((u) => u.status === 'active');
  const canManageAdmins = session ? hasPermission(session.user.role, 'team.manage_admins') : false;
  const assignableRoles = ALL_ROLES.filter(
    (r) => canManageAdmins || (r !== 'owner' && r !== 'admin')
  );

  const columns: ColumnDef<User>[] = [
    {
      key: 'name',
      header: 'Member',
      render: (u) => (
        <div>
          <div className="font-medium text-on-surface">{u.name}</div>
          <div className="text-[12px] text-on-surface-secondary">{u.email}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (u) => {
        const isLockedAdmin = (u.role === 'owner' || u.role === 'admin') && !canManageAdmins;
        const roleOptions = ALL_ROLES.filter((r) => r === u.role || assignableRoles.includes(r));
        return (
          <select
            aria-label={`Role for ${u.name}`}
            value={u.role}
            disabled={u.status !== 'active' || isLockedAdmin}
            onChange={(e) => handleRoleChange(u.id, e.target.value as Role)}
            className="px-[8px] py-[5px] border border-outline rounded text-[13px] bg-surface disabled:opacity-50"
          >
            {roleOptions.map((r) => (
              <option key={r} value={r}>
                {ROLE_META[r].label}
              </option>
            ))}
          </select>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (u) => (
        <span
          className={`px-[7px] py-[2px] rounded-tag font-mono text-[11px] uppercase border ${
            u.status === 'active'
              ? 'border-[#1E6B52]/30 bg-[#ECFDF5] text-[#1E6B52]'
              : u.status === 'invited'
              ? 'border-primary/30 bg-primary-tint text-primary'
              : 'border-outline bg-surface-soft text-on-surface-secondary'
          }`}
        >
          {u.status}
        </span>
      ),
    },
    {
      key: 'lastActive',
      header: 'Last Active',
      render: (u) => (
        <span className="font-mono text-[12px] text-on-surface-secondary">
          {new Date(u.lastActiveAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (u) =>
        u.status !== 'invited' && (
          <button
            type="button"
            onClick={() => handleToggleStatus(u)}
            className="px-[10px] py-[5px] border border-outline rounded text-[12px] hover:bg-surface-soft"
          >
            {u.status === 'active' ? 'Deactivate' : 'Reactivate'}
          </button>
        ),
    },
  ];

  return (
    <div className="space-y-[22px]">
      <PageHeader
        eyebrow="Administration"
        title="Team & Crews"
        subtitle="Manage organisation roles, maintenance crews, and copyable invitations."
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                setEditingCrew(undefined);
                setCrewDrawerOpen(true);
              }}
              className="inline-flex items-center gap-[6px] px-[12px] py-[8px] rounded border border-outline bg-surface text-[13px] font-medium hover:bg-surface-soft"
            >
              <Plus className="w-[15px] h-[15px]" />
              New crew
            </button>
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="inline-flex items-center gap-[6px] px-[14px] py-[8px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover"
            >
              <UserPlus className="w-[15px] h-[15px]" />
              Invite member
            </button>
          </>
        }
      />

      <DataTable
        columns={columns}
        rows={users}
        rowKey={(u) => u.id}
        loading={loading}
      />

      {/* Crews */}
      <section className="space-y-[10px]">
        <h2 className="font-display text-[18px] font-medium text-on-surface inline-flex items-center gap-[8px]">
          <Users className="w-[18px] h-[18px] text-primary" />
          Maintenance Crews ({crews.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[12px]">
          {crews.map((crew) => {
            const lead = crew.leadId ? users.find((u) => u.id === crew.leadId) : undefined;
            return (
              <div key={crew.id} className="border border-outline bg-surface p-[14px] space-y-[10px]">
                <div className="flex items-center justify-between gap-[8px]">
                  <div className="font-medium text-[15px] text-on-surface">{crew.name}</div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCrew(crew);
                      setCrewDrawerOpen(true);
                    }}
                    className="text-[12px] text-primary hover:underline"
                  >
                    Edit
                  </button>
                </div>
                {lead && (
                  <div className="text-[12px] text-on-surface-secondary">
                    Lead: <span className="font-medium text-on-surface">{lead.name}</span>
                  </div>
                )}
                <div className="flex flex-wrap gap-[6px]">
                  {crew.memberIds.map((id) => {
                    const m = users.find((u) => u.id === id);
                    return (
                      <span
                        key={id}
                        className="px-[8px] py-[2px] rounded-tag border border-outline bg-surface-soft text-[12px]"
                      >
                        {m?.name ?? id}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Invitations */}
      {invitations.length > 0 && (
        <section className="space-y-[10px]">
          <h2 className="font-display text-[18px] font-medium text-on-surface">
            Pending Invitations ({invitations.length})
          </h2>
          <div className="border border-outline bg-surface divide-y divide-outline">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="p-[12px] flex flex-wrap items-center justify-between gap-[10px]"
              >
                <div>
                  <div className="text-[14px] font-medium text-on-surface">{inv.email}</div>
                  <div className="font-mono text-[11px] text-on-surface-secondary">
                    Role: {ROLE_META[inv.role]?.label ?? inv.role}
                  </div>
                  <div className="font-mono text-[11px] text-on-surface-secondary truncate max-w-[440px]">
                    {getFullInviteUrl(inv)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyInvite(inv)}
                  className="inline-flex items-center gap-[6px] px-[10px] py-[6px] border border-outline rounded text-[12px] hover:bg-surface-soft"
                >
                  {copiedId === inv.id ? (
                    <Check className="w-[14px] h-[14px] text-[#1E6B52]" />
                  ) : (
                    <Copy className="w-[14px] h-[14px]" />
                  )}
                  {copiedId === inv.id ? 'Copied link' : 'Copy invite link'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Invite Drawer */}
      <Drawer
        open={inviteOpen}
        onClose={closeInviteDrawer}
        title="Invite Team Member"
        subtitle="Generates a copyable invite link for prototype onboarding."
      >
        {inviteOpen && (
          <InviteMemberForm assignableRoles={assignableRoles} onInvite={handleInvite} />
        )}
      </Drawer>

      {/* Crew Drawer */}
      <Drawer
        open={crewDrawerOpen}
        onClose={closeCrewDrawer}
        title={editingCrew ? 'Edit Maintenance Crew' : 'Create Maintenance Crew'}
      >
        {crewDrawerOpen && (
          <CrewForm
            key={editingCrew?.id ?? 'new'}
            initialCrew={editingCrew}
            crewCandidates={crewCandidates}
            leadCandidates={leadCandidates}
            onSave={handleSaveCrew}
          />
        )}
      </Drawer>
    </div>
  );
};
