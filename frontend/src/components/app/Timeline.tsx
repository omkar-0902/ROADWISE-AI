import React from 'react';
import type { ActivityEvent } from '../../types/domain';
import { ROLE_META } from '../../auth/rbac';

export const Timeline: React.FC<{ events: ActivityEvent[] }> = ({ events }) => {
  if (events.length === 0) {
    return (
      <p className="text-[13px] text-on-surface-secondary py-[12px]">
        No activity recorded yet.
      </p>
    );
  }

  return (
    <ol className="relative pl-[20px] space-y-[16px] before:content-[''] before:absolute before:left-[5px] before:top-[6px] before:bottom-[6px] before:w-[1px] before:bg-outline">
      {events.map((ev) => (
        <li key={ev.id} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-[20px] top-[5px] w-[11px] h-[11px] rounded-full border-2 border-primary bg-surface flex items-center justify-center"
          >
            <span className="w-[3px] h-[3px] rounded-full bg-primary" />
          </span>
          <div className="space-y-[2px]">
            <div className="flex flex-wrap items-center gap-x-[8px] gap-y-[2px]">
              <span className="text-[13px] font-medium text-on-surface">{ev.action}</span>
              <span className="font-mono text-[11px] text-on-surface-secondary">
                {new Date(ev.createdAt).toLocaleString()}
              </span>
            </div>
            <p className="text-[13px] text-on-surface-secondary">{ev.summary}</p>
            {ev.reason && (
              <p className="text-[12px] text-on-surface bg-surface-soft border border-outline px-[8px] py-[4px] rounded-tag mt-[4px]">
                Reason: {ev.reason}
              </p>
            )}
            <p className="font-mono text-[11px] text-on-surface-secondary">
              {ev.actorName} · {ROLE_META[ev.actorRole].label}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
};
