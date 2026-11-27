import React from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] p-6 text-[#181A1F]">
        <h2 id="confirm-dialog-title" className="text-lg font-bold text-[#181A1F]">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#524A42]">{message}</p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] rounded-xl border border-[#DECBB5] bg-white px-4 py-2 text-sm font-semibold text-[#181A1F] transition-colors hover:bg-[#F3E5D3] focus-visible:outline-2 focus-visible:outline-[#D9A418]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[40px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#D9A418] ${
              destructive
                ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                : 'bg-[#F6C945] text-[#181A1F] hover:bg-[#E8B832]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
