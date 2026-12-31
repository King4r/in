import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Ban, Flag, Loader2, Trash2, X } from 'lucide-react';
import { REPORT_REASONS, type ModerationReportType } from '../types';

interface ConfirmSafetyModalProps {
  open: boolean;
  variant?: 'block' | 'delete_conversation';
  targetLabel?: string;
  title?: string;
  description?: string;
  confirmLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmSafetyModal({
  open,
  variant = 'block',
  targetLabel = '',
  title,
  description,
  confirmLabel,
  tone,
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmSafetyModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  const isBlock = variant === 'block';
  const effectiveTone = tone ?? (isBlock ? 'danger' : 'warning');
  const resolvedTitle =
    title ?? (isBlock ? `Block ${targetLabel}?` : 'Delete this conversation?');
  const resolvedDescription =
    description ??
    (isBlock
      ? `${targetLabel} will no longer be able to send you messages or start new conversations with you. You can unblock them anytime from your inbox or profile settings.`
      : `This removes your conversation with ${targetLabel} from your inbox. If they message you again later (and aren’t blocked), the thread will reappear.`);
  const resolvedConfirmLabel =
    confirmLabel ?? (isBlock ? 'Block user' : 'Delete conversation');

  const iconBoxCls =
    effectiveTone === 'danger'
      ? 'bg-rose-50 text-rose-600'
      : effectiveTone === 'warning'
      ? 'bg-[#FFF4EC] text-[#C95C1E]'
      : 'bg-[#EAF3FC] text-[#2878D0]';
  const confirmBtnCls =
    effectiveTone === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700'
      : effectiveTone === 'warning'
      ? 'bg-[#F47B35] hover:bg-[#E06823]'
      : 'bg-[#2878D0] hover:bg-[#1E61AC]';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={resolvedTitle}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!busy) onCancel();
            }}
            className="absolute inset-0 bg-[#172E4D]/55 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#DCE4EE] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconBoxCls}`}
              >
                {title ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : isBlock ? (
                  <Ban className="h-5 w-5" />
                ) : (
                  <Trash2 className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-lg font-bold text-[#172E4D]">
                  {resolvedTitle}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4A5F7A]">
                  {resolvedDescription}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                className="min-h-[38px] rounded-lg border border-[#CBD7E5] bg-white px-4 text-xs font-semibold text-[#4A5F7A] hover:text-[#172E4D] disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onConfirm}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-4 text-xs font-bold text-white disabled:opacity-50 cursor-pointer ${confirmBtnCls}`}
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{resolvedConfirmLabel}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

interface ReportSafetyModalProps {
  open: boolean;
  reportType: ModerationReportType;
  targetUsername: string;
  reportedMessageText?: string;
  onClose: () => void;
  onSubmit: (reason: string, details: string) => Promise<void>;
}

export function ReportSafetyModal({
  open,
  reportType,
  targetUsername,
  reportedMessageText = '',
  onClose,
  onSubmit,
}: ReportSafetyModalProps) {
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setReason(REPORT_REASONS[0]);
    setDetails('');
    setError('');
    setSubmitting(false);
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(reason, details);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit report.');
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={reportType === 'message' ? 'Report message' : 'Report user'}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!submitting) onClose();
            }}
            className="absolute inset-0 bg-[#172E4D]/55 backdrop-blur-[2px]"
          />
          <motion.form
            onSubmit={(e) => void handleSubmit(e)}
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#DCE4EE] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF4EC] text-[#C95C1E]">
                  <Flag className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#172E4D]">
                    {reportType === 'message' ? 'Report message' : `Report @${targetUsername}`}
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    Sent privately to the Indie moderation team.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                aria-label="Close report dialog"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE4EE] text-[#4A5F7A] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {reportType === 'message' && reportedMessageText && (
              <div className="mt-4 rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#64748B]">
                  Reported message from @{targetUsername}
                </p>
                <p className="mt-1 line-clamp-4 whitespace-pre-line text-xs text-[#172E4D]">
                  {reportedMessageText}
                </p>
              </div>
            )}

            <div className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="safety-report-reason"
                  className="block text-xs font-bold text-[#172E4D]"
                >
                  Reason
                </label>
                <select
                  id="safety-report-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD7E5] bg-[#F8FAFD] px-3 text-xs font-medium text-[#172E4D] focus:border-[#2878D0] focus:bg-white focus:outline-none"
                >
                  {REPORT_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="safety-report-details"
                  className="block text-xs font-bold text-[#172E4D]"
                >
                  Additional context <span className="font-normal text-[#64748B]">(optional)</span>
                </label>
                <textarea
                  id="safety-report-details"
                  rows={3}
                  maxLength={1000}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Share any helpful details for our moderators..."
                  className="mt-1 w-full resize-none rounded-lg border border-[#CBD7E5] bg-[#F8FAFD] p-3 text-xs text-[#172E4D] focus:border-[#2878D0] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="mt-3 flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[38px] rounded-lg border border-[#CBD7E5] bg-white px-4 text-xs font-semibold text-[#4A5F7A] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-4 text-xs font-bold text-white hover:bg-[#E06823] disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Submit report</span>
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );
}
