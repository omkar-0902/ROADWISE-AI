// @vitest-environment jsdom
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '../components/app/ConfirmDialog';
import { ToastProvider } from '../components/app/Toast';
import { RoadsPage } from '../pages/app/RoadsPage';
import { TeamPage } from '../pages/app/TeamPage';
import { MockRepository } from '../services/repository/MockRepository';
import type { RequestContext } from '../services/repository/DataRepository';
import type { AuthSession } from '../types/domain';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { mockSession, mockRequestContext, repo } = vi.hoisted(() => {
  const session: AuthSession = {
    user: {
      id: 'usr-abc-owner',
      organisationId: 'org-abc',
      name: 'Ananya Rao',
      email: 'owner@abcinfra.in',
      role: 'owner',
      avatarInitials: 'AR',
      status: 'active',
      lastActiveAt: '2026-12-01T00:00:00Z',
      isSample: false,
    },
    organisation: {
      id: 'org-abc',
      name: 'ABC Infrastructure Pvt. Ltd.',
      region: 'Bengaluru Metro Corridor',
      createdAt: '2026-01-01T00:00:00Z',
      isSample: false,
    },
    accessToken: 'test-token',
    isDemoMode: false,
  };
  const requestContext: RequestContext = {
    userId: session.user.id,
    organisationId: session.organisation.id,
    role: session.user.role,
  };
  return {
    mockSession: session,
    mockRequestContext: requestContext,
    repo: null as MockRepository | null,
  };
});

void repo;

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({
    session: mockSession,
    requestContext: mockRequestContext,
  }),
}));

vi.mock('../services', async () => {
  const { MockRepository: Repo } = await import('../services/repository/MockRepository');
  const instance = new Repo(false);
  return {
    dataRepository: instance,
    httpRepository: instance,
    mockRepository: instance,
  };
});

const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
  HTMLInputElement.prototype,
  'value'
)?.set;
const nativeTextAreaValueSetter = Object.getOwnPropertyDescriptor(
  HTMLTextAreaElement.prototype,
  'value'
)?.set;

async function typeIntoElement(
  element: HTMLInputElement | HTMLTextAreaElement,
  text: string
): Promise<void> {
  element.focus();
  expect(document.activeElement).toBe(element);

  let current = element.value;
  for (const ch of text) {
    current += ch;
    await act(async () => {
      if (element instanceof HTMLTextAreaElement) {
        nativeTextAreaValueSetter?.call(element, current);
      } else {
        nativeInputValueSetter?.call(element, current);
      }
      element.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(document.activeElement).toBe(element);
  }
}

async function flushRender(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('Drawer & Dialog Input Focus Retention', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('keeps focus on Add Road Segment drawer inputs across multiple keystrokes', async () => {
    await act(async () => {
      root.render(
        <ToastProvider>
          <RoadsPage />
        </ToastProvider>
      );
    });
    await flushRender();

    const addRoadBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Add road segment')
    );
    expect(addRoadBtn).toBeDefined();

    await act(async () => {
      addRoadBtn!.click();
    });

    const codeInput = container.querySelector<HTMLInputElement>('#road-code');
    const nameInput = container.querySelector<HTMLInputElement>('#road-name');
    expect(codeInput).not.toBeNull();
    expect(nameInput).not.toBeNull();

    await typeIntoElement(codeInput!, 'SEG-104');
    expect(codeInput!.value).toBe('SEG-104');

    await typeIntoElement(nameInput!, 'Outer Ring East');
    expect(nameInput!.value).toBe('Outer Ring East');
  });

  it('keeps focus on Create Maintenance Crew and Invite Member drawer inputs across keystrokes', async () => {
    await act(async () => {
      root.render(
        <ToastProvider>
          <TeamPage />
        </ToastProvider>
      );
    });
    await flushRender();

    const newCrewBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('New crew')
    );
    expect(newCrewBtn).toBeDefined();

    await act(async () => {
      newCrewBtn!.click();
    });

    const crewNameInput = container.querySelector<HTMLInputElement>('#crew-name');
    expect(crewNameInput).not.toBeNull();

    await typeIntoElement(crewNameInput!, 'Crew Gamma West');
    expect(crewNameInput!.value).toBe('Crew Gamma West');

    const closeBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Close drawer"]');
    await act(async () => {
      closeBtn?.click();
    });

    const inviteBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Invite member')
    );
    expect(inviteBtn).toBeDefined();

    await act(async () => {
      inviteBtn!.click();
    });

    const emailInput = container.querySelector<HTMLInputElement>('#inv-email');
    expect(emailInput).not.toBeNull();

    await typeIntoElement(emailInput!, 'crew@abcinfra.in');
    expect(emailInput!.value).toBe('crew@abcinfra.in');
  });

  it('keeps focus on ConfirmDialog textarea across controlled re-renders', async () => {
    const Harness: React.FC = () => {
      const [open, setOpen] = useState(true);
      const [reason, setReason] = useState('');
      return (
        <ConfirmDialog
          open={open}
          title="Reopen job"
          description="Provide a reason"
          onConfirm={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        >
          <textarea
            id="confirm-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </ConfirmDialog>
      );
    };

    await act(async () => {
      root.render(<Harness />);
    });

    const textarea = container.querySelector<HTMLTextAreaElement>('#confirm-reason');
    expect(textarea).not.toBeNull();

    await typeIntoElement(textarea!, 'Edge seal failed after rain');
    expect(textarea!.value).toBe('Edge seal failed after rain');
  });
});
