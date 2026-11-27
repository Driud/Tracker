import { useEffect, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { Check, Copy, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import {
  formatIpcError,
  ipc,
  type AttachmentInfo,
  type MobileUploadSession,
} from '@/lib/ipc';

interface MobilePhotoUploadedPayload {
  attachment: AttachmentInfo;
  error_entry_id: string | null;
  assessment_id: string | null;
}

interface MobileUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  errorEntryId?: string;
  assessmentId?: string;
  onPhotoUploaded: (attachment: AttachmentInfo) => void;
}

export function MobileUploadDialog({
  open,
  onOpenChange,
  errorEntryId,
  assessmentId,
  onPhotoUploaded,
}: MobileUploadDialogProps) {
  const [session, setSession] = useState<MobileUploadSession | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadedCount, setUploadedCount] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setSession(null);
      setErrorMsg(null);
      setUploadedCount(0);
      setCopied(false);
      return;
    }

    let active = true;
    let unlisten: (() => void) | null = null;

    void (async () => {
      try {
        const res = await ipc.mobileUploadStart(errorEntryId ?? null, assessmentId ?? null);
        if (!active) {
          ipc.mobileUploadStop().catch(() => {});
          return;
        }
        setSession(res);
      } catch (err) {
        if (active) setErrorMsg(formatIpcError(err));
      }

      try {
        unlisten = await listen<MobilePhotoUploadedPayload>('mobile-photo-uploaded', (event) => {
          const payload = event.payload;
          if (!payload?.attachment) return;
          if (errorEntryId && payload.error_entry_id && payload.error_entry_id !== errorEntryId) {
            return;
          }
          setUploadedCount((n) => n + 1);
          onPhotoUploaded(payload.attachment);
        });
      } catch {
        // Non-Tauri mock preview
      }
    })();

    return () => {
      active = false;
      if (unlisten) unlisten();
      ipc.mobileUploadStop().catch(() => {});
    };
  }, [open, errorEntryId, assessmentId, onPhotoUploaded]);

  const handleCopyUrl = async () => {
    if (!session) return;
    try {
      await navigator.clipboard.writeText(session.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Upload photo from phone"
      description="Scan this QR code with your phone camera (same Wi-Fi network). Photos appear directly in this card."
      maxWidth="max-w-[420px]"
    >
      {errorMsg ? (
        <div className="space-y-3">
          <div className="p-3 rounded-[6px] border border-[var(--divider)] bg-[var(--bg-sidebar)] text-[13px] text-[var(--text)]">
            {errorMsg}
          </div>
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        </div>
      ) : !session ? (
        <div className="py-8 text-center text-[13.5px] text-[var(--text-secondary)]">
          Starting local upload server…
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-center">
            <div
              className="w-[216px] h-[216px] bg-white p-3 rounded-[6px] border border-[var(--divider)] flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
              dangerouslySetInnerHTML={{ __html: session.qr_svg }}
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-[11.5px] font-medium text-[var(--text-secondary)]">
              Or open on your phone browser
            </div>
            <div className="flex items-center gap-1.5">
              <code className="flex-1 px-2.5 py-1.5 rounded-[5px] bg-[var(--bg-sidebar)] border border-[var(--divider)] text-[12px] font-mono truncate select-all">
                {session.url}
              </code>
              <Button size="sm" variant="secondary" onClick={handleCopyUrl}>
                {copied ? <Check size={13} /> : <Copy size={13} />}
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--divider)]">
            <div className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--text-secondary)]">
              <Smartphone size={14} />
              <span>
                {uploadedCount === 0
                  ? 'Waiting for photo…'
                  : `${uploadedCount} photo${uploadedCount === 1 ? '' : 's'} received`}
              </span>
            </div>
            <Button variant="primary" size="sm" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
