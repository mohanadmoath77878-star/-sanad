import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { Locale } from '../../domain/types';

interface ConfirmModalProps {
  open: boolean;
  locale: Locale;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  locale,
  title,
  description,
  confirmLabel,
  danger = true,
  busy = false,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
    >
      <div className="w-full max-w-md rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle
            className={`mt-0.5 h-5 w-5 shrink-0 ${danger ? 'text-red-600' : 'text-[var(--color-sanad-accent)]'}`}
            aria-hidden="true"
          />
          <div>
            <h3 id="confirm-modal-title" className="text-base font-bold text-[var(--color-sanad-navy)]">
              {title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#525B6C]">{description}</p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#DDD6CA] pt-4">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-lg border border-[#DDD6CA] bg-white px-4 py-2 text-xs font-semibold text-[#525B6C] hover:text-[var(--color-sanad-navy)]"
          >
            {locale === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-xs font-semibold text-white ${
              danger ? 'bg-red-700 hover:bg-red-800' : 'bg-[var(--color-sanad-navy)] hover:opacity-90'
            }`}
          >
            {confirmLabel || (locale === 'ar' ? 'تأكيد التنفيذ' : 'Confirm')}
          </button>
        </div>
      </div>
    </div>
  );
};
