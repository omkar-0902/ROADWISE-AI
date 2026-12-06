import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  widthClass?: string;
}

export const Drawer: React.FC<DrawerProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  widthClass = 'max-w-[480px]',
}) => {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prev?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <div
        className="fixed inset-0 bg-asphalt-950/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`relative z-10 w-full ${widthClass} bg-surface border-l border-outline h-full flex flex-col focus:outline-none`}
      >
        <div className="px-[20px] py-[16px] border-b border-outline flex items-start justify-between gap-[12px]">
          <div>
            <h2 className="font-display text-[18px] font-medium text-on-surface">{title}</h2>
            {subtitle && (
              <p className="text-[13px] text-on-surface-secondary mt-[2px]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-[6px] text-on-surface-secondary hover:text-on-surface rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-[20px] py-[20px]">{children}</div>

        {footer && (
          <div className="px-[20px] py-[14px] border-t border-outline bg-surface-soft flex items-center justify-end gap-[10px]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
