import React from 'react';
import { AlertCircle, Inbox, Loader2, X } from 'lucide-react';

export const LoadingSpinner: React.FC<{ label?: string }> = ({
  label = 'Loading data...',
}) => (
  <div className="flex items-center justify-center gap-2.5 py-10 text-sm text-[#526176] dark:text-[#C0CBD9]">
    <Loader2 className="h-5 w-5 animate-spin text-[#087F5B] dark:text-[#42C99A]" aria-hidden="true" />
    <span>{label}</span>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="card-surface flex flex-col items-center justify-center px-6 py-12 text-center">
    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F7F9FC] text-[#526176] dark:bg-[#1D2C43] dark:text-[#C0CBD9]">
      <Inbox className="h-6 w-6" aria-hidden="true" />
    </div>
    <h3 className="mt-3 text-base font-semibold text-[#17243A] dark:text-[#F1F5F9]">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-[#526176] dark:text-[#C0CBD9]">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorBanner: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => (
  <div
    role="alert"
    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C43D43]/30 bg-[#FDF0F0] px-4 py-3 text-sm text-[#C43D43] dark:border-[#FF7379]/35 dark:bg-[#3B1B22] dark:text-[#FF7379]"
  >
    <div className="flex items-center gap-2.5">
      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="rounded-md bg-white px-3 py-1 text-xs font-semibold text-[#C43D43] ring-1 ring-[#C43D43]/30 hover:bg-[#FDF0F0] dark:bg-[#17243A] dark:text-[#FF7379] dark:ring-[#FF7379]/30"
      >
        Retry
      </button>
    )}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, onClose, children }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D1422]/65 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#DFE5EC] bg-white shadow-elevated dark:border-[#304158] dark:bg-[#17243A]">
        <div className="flex items-center justify-between border-b border-[#E9EDF2] px-5 py-4 dark:border-[#26364C]">
          <h2 id="modal-title" className="text-base font-semibold text-[#17243A] dark:text-[#F1F5F9]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#526176] hover:bg-[#F7F9FC] hover:text-[#17243A] dark:text-[#94A3B8] dark:hover:bg-[#1D2C43] dark:hover:text-[#F1F5F9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
};
