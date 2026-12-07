import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, Plus, UserPlus, Users } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { ALL_ROLES, hasPermission, ROLE_META } from '../../auth/rbac';
import { DataTable, type ColumnDef } from '../../components/app/DataTable';
import { Drawer } from '../../components/app/Drawer';
import { EmptyState } from '../../components/app/EmptyState';
import { PageHeader } from '../../components/app/PageHeader';
import { useToast } from '../../components/app/Toast';
import { dataRepository } from '../../services';
import type { Crew, Invitation, Role, User } from '../../types/domain';

export const TeamPage: React.FC = () => {
  const { session, requestContext } = useAuth();
  const { pushToast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [crews, setCrews] = useState<Crew[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Role>('field_inspector');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [crewDrawerOpen, setCrewDrawerOpen] = useState(false);
  const [editingCrewId, setEditingCrewId] = useState<string | undefined>();
  const [crewName, setCrewName] = useState('');
  const [crewMemberIds, setCrewMemberIds] = useState<string[]>([]);

  const load = useCallback(async () => {
    if (!requestContext) return;
    setLoading(true);
    setError(null);
    try {
      const [u, c, inv] = await Promise.all([
        dataRepository.listUsers(requestContext),
        dataRepository.listCrews(requestContext),
        dataRepository.listInvitations(requestContext),
      ]);
      setUsers(u);
      setCrews(c);
      setInvitations(inv);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load team members and crews.');
    } finally {
      setLoading(false);
    }
  }, [requestContext]);

  useEffect(() => {
    load();
  }, [load]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestContext || !inviteEmail.trim()) return;
    try {
      await dataRepository.inviteMember(requestContext, { email: inviteEmail.trim(), role: inviteRole });
      pushToast('Invitation link generated.', 'success');
      setInviteEmail('');
      setInviteOpen(false);
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to send invitation.', 'error');
    }
  };

  const buildInviteLink = (inv: Invitation) =>
    inv.inviteUrl.startsWith('http')
      ? inv.inviteUrl
      : `${window.location.origin}${inv.inviteUrl}`;

  const handleCopyInvite = (inv: Invitation) => {
    navigator.clipboard?.writeText(buildInviteLink(inv));
    setCopiedId(inv.id);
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

  const handleSaveCrew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestContext || !crewName.trim()) return;
    try {
      await dataRepository.upsertCrew(requestContext, {
        id: editingCrewId,
        name: crewName,
        memberIds: crewMemberIds,
      });
      pushToast('Crew saved.', 'success');
      setCrewDrawerOpen(false);
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save crew.', 'error');
    }
  };

  const crewCandidates = users.filter((u) => u.role === 'field_inspector' && u.status === 'active');
  const canManageAdmins = session ? hasPermission(session.user.role, 'team.manage_admins') : false;
  const canManageMembers = session ? hasPermission(session.user.role, 'team.manage_members') : false;
  const canManageCrews = session ? hasPermission(session.user.role, 'team.manage_crews') : false;
  const assignableRoles = ALL_ROLES.filter(
    (r) => canManageAdmins || (r !== 'owner' && r !== 'admin')
  );
  const inviteableRoles = ALL_ROLES.filter(
    (r) => r !== 'owner' && (canManageAdmins || r !== 'admin')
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
            disabled={u.status !== 'active' || isLockedAdmin || !canManageMembers}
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
      render: (u) => {
        const canToggleUser =
          canManageMembers &&
          u.status !== 'invited' &&
          u.role !== 'owner' &&
          (u.role !== 'admin' || canManageAdmins);
        return canToggleUser ? (
          <button
            type="button"
            onClick={() => handleToggleStatus(u)}
            className="px-[10px] py-[5px] border border-outline rounded text-[12px] hover:bg-surface-soft"
          >
            {u.status === 'active' ? 'Deactivate' : 'Reactivate'}
          </button>
        ) : null;
      },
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
            {canManageCrews && (
              <button
                type="button"
                onClick={() => {
                  setEditingCrewId(undefined);
                  setCrewName('');
                  setCrewMemberIds([]);
                  setCrewDrawerOpen(true);
                }}
                className="inline-flex items-center gap-[6px] px-[12px] py-[8px] rounded border border-outline bg-surface text-[13px] font-medium hover:bg-surface-soft"
              >
                <Plus className="w-[15px] h-[15px]" />
                New crew
              </button>
            )}
            {canManageMembers && (
              <button
                type="button"
                onClick={() => setInviteOpen(true)}
                className="inline-flex items-center gap-[6px] px-[14px] py-[8px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover"
              >
                <UserPlus className="w-[15px] h-[15px]" />
                Invite member
              </button>
            )}
          </>
        }
      />

      {error && (
        <div
          role="alert"
          className="border border-[#B42318]/40 bg-[#FEF3F2] px-[14px] py-[12px] flex items-center justify-between gap-[10px] text-[13px] text-[#B42318]"
        >
          <span className="inline-flex items-center gap-[8px]">
            <AlertTriangle className="w-[16px] h-[16px] shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={load}
            className="px-[10px] py-[5px] rounded bg-[#B42318] text-white text-[12px] font-medium"
          >
            Retry
          </button>
        </div>
      )}

      <DataTable
        columns={columns}
        rows={users}
        rowKey={(u) => u.id}
        loading={loading}
        error={error}
        onRetry={load}
        emptyTitle="No team members found"
        emptyDescription="Invite team members to collaborate in this organisation."
      />

      {/* Crews */}
      <section className="space-y-[10px]">
        <h2 className="font-display text-[18px] font-medium text-on-surface inline-flex items-center gap-[8px]">
          <Users className="w-[18px] h-[18px] text-primary" />
          Maintenance Crews ({crews.length})
        </h2>
        {crews.length === 0 ? (
          <EmptyState
            title="No maintenance crews created"
            description="Create a crew so Operations Managers can assign eligible repairs."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[12px]">
            {crews.map((crew) => (
              <div key={crew.id} className="border border-outline bg-surface p-[14px] space-y-[10px]">
                <div className="flex items-center justify-between gap-[8px]">
                  <div className="font-medium text-[15px] text-on-surface">{crew.name}</div>
                  {canManageCrews && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCrewId(crew.id);
                        setCrewName(crew.name);
                        setCrewMemberIds(crew.memberIds);
                        setCrewDrawerOpen(true);
                      }}
                      className="text-[12px] text-primary hover:underline"
                    >
                      Edit
                    </button>
                  )}
                </div>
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
            ))}
          </div>
        )}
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
                  <div className="font-mono text-[11px] text-on-surface-secondary truncate max-w-[420px]">
                    {buildInviteLink(inv)}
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
        onClose={() => setInviteOpen(false)}
        title="Invite Team Member"
        subtitle="Generates a copyable invite link for organisation onboarding."
      >
        <form onSubmit={handleInvite} className="space-y-[14px]">
          <div>
            <label htmlFor="inv-email" className="block text-[13px] font-medium mb-[4px]">
              Work Email
            </label>
            <input
              id="inv-email"
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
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
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as Role)}
              className="w-full px-[10px] py-[9px] border border-outline rounded text-[14px] bg-surface"
            >
              {inviteableRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_META[r].label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium"
          >
            Generate Invite Link
          </button>
        </form>
      </Drawer>

      {/* Crew Drawer */}
      <Drawer
        open={crewDrawerOpen}
        onClose={() => setCrewDrawerOpen(false)}
        title={editingCrewId ? 'Edit Maintenance Crew' : 'Create Maintenance Crew'}
      >
        <form onSubmit={handleSaveCrew} className="space-y-[14px]">
          <div>
            <label htmlFor="crew-name" className="block text-[13px] font-medium mb-[4px]">
              Crew Name
            </label>
            <input
              id="crew-name"
              required
              value={crewName}
              onChange={(e) => setCrewName(e.target.value)}
              placeholder="e.g. Crew Gamma — West Corridor"
              className="w-full px-[10px] py-[9px] border border-outline rounded text-[14px]"
            />
          </div>
          <div className="space-y-[6px]">
            <span className="block text-[13px] font-medium">
              Field Inspectors (optional — non-login crews supported)
            </span>
            {crewCandidates.map((u) => (
              <label key={u.id} className="flex items-center gap-[8px] text-[13px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={crewMemberIds.includes(u.id)}
                  onChange={() =>
                    setCrewMemberIds((prev) =>
                      prev.includes(u.id) ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                    )
                  }
                  className="accent-primary"
                />
                <span>{u.name}</span>
              </label>
            ))}
          </div>
          <button
            type="submit"
            className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium"
          >
            Save Crew
          </button>
        </form>
      </Drawer>
    </div>
  );
};
