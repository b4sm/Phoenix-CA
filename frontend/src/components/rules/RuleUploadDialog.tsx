'use client';

import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Upload, Loader2, FileCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { toast } from 'sonner';

interface RuleUploadDialogProps {
  onClose: () => void;
  onUploaded: () => void;
}

interface RuleForm {
  name: string;
  description: string;
}

export function RuleUploadDialog({ onClose, onUploaded }: RuleUploadDialogProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<RuleForm>();

  const onSubmit = async (data: RuleForm) => {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      toast.error('Please select a .yar or .yara file');
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append('name', data.name || file.name.replace(/\.(yar|yara)$/, ''));
      form.append('description', data.description || '');
      form.append('tags', '');
      form.append('file', file);
      await api.post('/rules', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('YARA rule uploaded');
      onUploaded();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail ?? 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-2xl">
        <h2 className="mb-4 text-base font-semibold flex items-center gap-2">
          <FileCode className="h-4 w-4 text-primary" />
          Upload YARA Rule
        </h2>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Rule File (.yar / .yara)</Label>
            <div
              className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-border p-4 hover:border-primary/50 transition-colors"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="h-5 w-5 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                {fileName ?? 'Click to select file'}
              </span>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".yar,.yara"
              className="hidden"
              onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Name (optional)</Label>
            <Input placeholder="My detection rule" {...register('name')} />
          </div>
          <div className="space-y-1.5">
            <Label>Description (optional)</Label>
            <Input placeholder="Detects…" {...register('description')} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={uploading}>
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Upload
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

