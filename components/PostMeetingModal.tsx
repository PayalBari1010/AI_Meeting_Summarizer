'use client';
import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from './ui/dialog';
import { Button } from './ui/button';

type SummaryData = {
  transcription: string;
  summary: {
    'Key Points': string;
    'Key Decisions': string;
    'Task Assignments': string;
  };
  pdf_url: string;
};

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  data: SummaryData | null;
  processing?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
};

const backendUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000';

export default function PostMeetingModal({ open, onOpenChange, data, processing, errorMessage, onRetry }: Props) {
  const [saving, setSaving] = useState(false);
  const [driveUploading, setDriveUploading] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const handleSavePdf = () => {
    if (!data) return;
    const url = `${backendUrl}${data.pdf_url}`;
    window.open(url, '_blank');
  };

  const handleSaveDashboard = async () => {
    if (!data) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await fetch(`${backendUrl}/save-summary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Meeting summary',
          transcription: data.transcription,
          summary: data.summary,
          pdf_url: data.pdf_url,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Failed to save');
      setSaveMessage('Saved to dashboard');
    } catch (e: any) {
      setSaveMessage(e.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadDrive = async () => {
    if (!data) return;
    const filename = data.pdf_url.replace('/download/', '');
    setDriveUploading(true);
    setSaveMessage(null);
    try {
      const res = await fetch(`${backendUrl}/upload-to-drive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Drive upload failed');
      setSaveMessage('Uploaded to Google Drive');
    } catch (e: any) {
      setSaveMessage(e.message || 'Drive upload failed');
    } finally {
      setDriveUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-dark-1 text-white border-dark-1">
        <DialogHeader>
          <DialogTitle>Meeting Summary</DialogTitle>
          <DialogDescription className="text-gray-300">
            Review the AI-generated summary and choose an action.
          </DialogDescription>
        </DialogHeader>

        {processing && !data ? (
          <div className="py-6">Processing your recording… This may take a few minutes.</div>
        ) : errorMessage && !data ? (
          <div className="space-y-4 py-4">
            <p className="text-red-400">{errorMessage}</p>
            <div className="flex gap-3">
              {onRetry && (
                <Button onClick={onRetry}>Retry upload</Button>
              )}
              <Button variant="secondary" onClick={() => onOpenChange(false)}>Close</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <h3 className="font-semibold">Key Points</h3>
              <p className="whitespace-pre-wrap text-gray-200">
                {data?.summary['Key Points']}
              </p>
            </div>
            <div>
              <h3 className="font-semibold">Decisions Made</h3>
              <p className="whitespace-pre-wrap text-gray-200">
                {data?.summary['Key Decisions']}
              </p>
            </div>
            <div>
              <h3 className="font-semibold">Task Assignments</h3>
              <p className="whitespace-pre-wrap text-gray-200">
                {data?.summary['Task Assignments']}
              </p>
            </div>
            {saveMessage && (
              <p className="text-sm text-green-400">{saveMessage}</p>
            )}

            <div className="flex gap-3 pt-2">
              <Button onClick={handleSavePdf} variant="secondary">
                Save as PDF
              </Button>
              <Button onClick={handleSaveDashboard} disabled={saving}>
                {saving ? 'Saving…' : 'Save to dashboard'}
              </Button>
              <Button onClick={handleUploadDrive} disabled={driveUploading}>
                {driveUploading ? 'Uploading…' : 'Upload to Google Drive'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}


