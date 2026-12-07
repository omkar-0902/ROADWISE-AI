import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Plus } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { hasPermission } from '../../auth/rbac';
import { DataTable, type ColumnDef } from '../../components/app/DataTable';
import { Drawer } from '../../components/app/Drawer';
import { PageHeader } from '../../components/app/PageHeader';
import {
  ResponsibilityDisclaimer,
  RoadResponsibilityBadge,
} from '../../components/app/RoadResponsibilityBadge';
import { SegmentTag } from '../../components/app/SegmentTag';
import { useToast } from '../../components/app/Toast';
import { dataRepository } from '../../services';
import type { ResponsibilityType, Road, RoadImportance } from '../../types/domain';

export const RoadsPage: React.FC = () => {
  const { session, requestContext } = useAuth();
  const { pushToast } = useToast();

  const [roads, setRoads] = useState<Road[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [editingId, setEditingId] = useState<string | undefined>();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [responsibilityType, setResponsibilityType] = useState<ResponsibilityType>('contract');
  const [contractReference, setContractReference] = useState('');
  const [coverageStart, setCoverageStart] = useState('');
  const [coverageEnd, setCoverageEnd] = useState('');
  const [roadImportance, setRoadImportance] = useState<RoadImportance>('Medium');
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    if (!requestContext) return;
    setLoading(true);
    setError(null);
    try {
      setRoads(await dataRepository.listRoads(requestContext));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load road segments.');
    } finally {
      setLoading(false);
    }
  }, [requestContext]);

  useEffect(() => {
    load();
  }, [load]);

  if (!session) return null;
  const canManage = hasPermission(session.user.role, 'roads.manage');
  const today = new Date().toISOString().slice(0, 10);

  const openEditor = (road?: Road) => {
    setEditingId(road?.id);
    setCode(road?.code ?? '');
    setName(road?.name ?? '');
    setResponsibilityType(road?.responsibilityType ?? 'contract');
    setContractReference(road?.contractReference ?? '');
    setCoverageStart(road?.coverageStart ?? '');
    setCoverageEnd(road?.coverageEnd ?? '');
    setRoadImportance(road?.roadImportance ?? 'Medium');
    setNotes(road?.notes ?? '');
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestContext) return;
    try {
      await dataRepository.upsertRoad(requestContext, {
        id: editingId,
        code,
        name,
        responsibilityType,
        contractReference: contractReference || undefined,
        coverageStart: coverageStart || undefined,
        coverageEnd: coverageEnd || undefined,
        roadImportance,
        notes: notes || undefined,
      });
      pushToast('Road record saved.', 'success');
      setDrawerOpen(false);
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save road record.', 'error');
    }
  };

  const columns: ColumnDef<Road>[] = [
    {
      key: 'code',
      header: 'Segment',
      render: (r) => <SegmentTag>{r.code}</SegmentTag>,
    },
    {
      key: 'name',
      header: 'Road Name',
      render: (r) => (
        <div>
          <div className="font-medium text-on-surface">{r.name}</div>
          {r.notes && <div className="text-[12px] text-on-surface-secondary">{r.notes}</div>}
        </div>
      ),
    },
    {
      key: 'responsibility',
      header: 'Responsibility',
      render: (r) => <RoadResponsibilityBadge type={r.responsibilityType} />,
    },
    {
      key: 'contract',
      header: 'Contract & Coverage',
      render: (r) => {
        const expired = r.responsibilityType === 'contract' && r.coverageEnd && r.coverageEnd < today;
        return (
          <div className="text-[12px]">
            <div className="font-mono text-on-surface">{r.contractReference ?? '—'}</div>
            {r.coverageEnd && (
              <div className={`font-mono ${expired ? 'text-[#B54708] font-medium' : 'text-on-surface-secondary'}`}>
                {r.coverageStart ?? '…'} → {r.coverageEnd}
                {expired && (
                  <span className="inline-flex items-center gap-[3px] ml-[6px]">
                    <AlertTriangle className="w-[11px] h-[11px]" /> Expired
                  </span>
                )}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'importance',
      header: 'Importance',
      render: (r) => <span className="text-[13px]">{r.roadImportance}</span>,
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            header: 'Actions',
            align: 'right' as const,
            render: (r: Road) => (
              <button
                type="button"
                onClick={() => openEditor(r)}
                className="px-[10px] py-[5px] border border-outline rounded text-[12px] hover:bg-surface-soft"
              >
                Edit
              </button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-[18px]">
      <PageHeader
        eyebrow={canManage ? 'Administration' : 'Reference (Read-Only)'}
        title="Roads & Contracts"
        subtitle="Manage road segments, maintenance responsibility types, and contract validity windows."
        actions={
          canManage && (
            <button
              type="button"
              onClick={() => openEditor()}
              className="inline-flex items-center gap-[6px] px-[14px] py-[8px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover"
            >
              <Plus className="w-[15px] h-[15px]" />
              Add road segment
            </button>
          )
        }
      />

      <ResponsibilityDisclaimer />

      <DataTable
        columns={columns}
        rows={roads}
        rowKey={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={load}
        emptyTitle="No road segments configured"
        emptyDescription="Add road segments to track maintenance responsibility and contracts."
      />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit Road Segment' : 'Add Road Segment'}
      >
        <form onSubmit={handleSave} className="space-y-[14px]">
          <div className="grid grid-cols-2 gap-[10px]">
            <div>
              <label htmlFor="road-code" className="block text-[13px] font-medium mb-[4px]">
                Segment Code
              </label>
              <input
                id="road-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="SEG-32"
                className="w-full px-[10px] py-[8px] border border-outline rounded font-mono text-[13px]"
              />
            </div>
            <div>
              <label htmlFor="road-imp" className="block text-[13px] font-medium mb-[4px]">
                Road Importance
              </label>
              <select
                id="road-imp"
                value={roadImportance}
                onChange={(e) => setRoadImportance(e.target.value as RoadImportance)}
                className="w-full px-[10px] py-[8px] border border-outline rounded text-[13px] bg-surface"
              >
                <option value="Low">Low (8 pts)</option>
                <option value="Medium">Medium (16 pts)</option>
                <option value="High">High (25 pts)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="road-name" className="block text-[13px] font-medium mb-[4px]">
              Road Name
            </label>
            <input
              id="road-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-[10px] py-[8px] border border-outline rounded text-[14px]"
            />
          </div>

          <div>
            <label htmlFor="road-resp" className="block text-[13px] font-medium mb-[4px]">
              Responsibility Type
            </label>
            <select
              id="road-resp"
              value={responsibilityType}
              onChange={(e) => setResponsibilityType(e.target.value as ResponsibilityType)}
              className="w-full px-[10px] py-[8px] border border-outline rounded text-[14px] bg-surface"
            >
              <option value="client_owned">Client-owned / Private</option>
              <option value="contract">Covered by contract</option>
              <option value="external">External / Not authorised</option>
            </select>
          </div>

          {responsibilityType === 'contract' && (
            <div className="space-y-[10px] p-[12px] border border-outline bg-surface-soft">
              <div>
                <label htmlFor="road-ref" className="block text-[12px] font-medium mb-[4px]">
                  Contract Reference
                </label>
                <input
                  id="road-ref"
                  value={contractReference}
                  onChange={(e) => setContractReference(e.target.value)}
                  className="w-full px-[10px] py-[7px] border border-outline rounded bg-surface font-mono text-[13px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-[10px]">
                <div>
                  <label htmlFor="road-start" className="block text-[12px] font-medium mb-[4px]">
                    Coverage Start
                  </label>
                  <input
                    id="road-start"
                    type="date"
                    value={coverageStart}
                    onChange={(e) => setCoverageStart(e.target.value)}
                    className="w-full px-[8px] py-[7px] border border-outline rounded bg-surface text-[13px]"
                  />
                </div>
                <div>
                  <label htmlFor="road-end" className="block text-[12px] font-medium mb-[4px]">
                    Coverage End
                  </label>
                  <input
                    id="road-end"
                    type="date"
                    value={coverageEnd}
                    onChange={(e) => setCoverageEnd(e.target.value)}
                    className="w-full px-[8px] py-[7px] border border-outline rounded bg-surface text-[13px]"
                  />
                </div>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="road-notes" className="block text-[13px] font-medium mb-[4px]">
              Notes
            </label>
            <textarea
              id="road-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-[10px] py-[8px] border border-outline rounded text-[13px]"
            />
          </div>

          <ResponsibilityDisclaimer />

          <button
            type="submit"
            className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium"
          >
            Save Road Record
          </button>
        </form>
      </Drawer>
    </div>
  );
};
