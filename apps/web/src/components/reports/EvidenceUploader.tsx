import { useRef, useState } from 'react';
import {
  AlertCircle,
  Film,
  Image as ImageIcon,
  Lock,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { Badge } from '@/components/common';
import { MAX_EVIDENCE_FILES, validateClientEvidenceFile } from '@/schemas';
import type { SelectedEvidenceFile } from '@/types';
import { cn, formatFileSize } from '@/utils';

export interface EvidenceUploaderProps {
  files: SelectedEvidenceFile[];
  onAddFiles: (newFiles: SelectedEvidenceFile[]) => void;
  onRemoveFile: (id: string) => void;
  disabled?: boolean;
}

export function EvidenceUploader({
  files,
  onAddFiles,
  onRemoveFile,
  disabled = false,
}: EvidenceUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const handleIncomingFiles = (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0 || disabled) return;

    const nextErrors: string[] = [];
    const accepted: SelectedEvidenceFile[] = [];
    let remainingSlots = MAX_EVIDENCE_FILES - files.length;

    if (remainingSlots <= 0) {
      setValidationErrors([
        `Maximum of ${MAX_EVIDENCE_FILES} files already attached. Remove one to add another.`,
      ]);
      return;
    }

    for (const file of Array.from(incoming)) {
      if (remainingSlots <= 0) {
        nextErrors.push(
          `Only ${MAX_EVIDENCE_FILES} files can be attached per report. Extra files were skipped.`,
        );
        break;
      }

      const check = validateClientEvidenceFile(file);
      if (!check.valid || !check.kind) {
        nextErrors.push(check.error ?? `"${file.name}" could not be added.`);
        continue;
      }

      const previewUrl =
        check.kind === 'image' ? URL.createObjectURL(file) : null;

      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        kind: check.kind,
        previewUrl,
      });
      remainingSlots -= 1;
    }

    setValidationErrors(nextErrors);
    if (accepted.length > 0) {
      onAddFiles(accepted);
    }

    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(event) => {
          if (!disabled && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          handleIncomingFiles(event.dataTransfer.files);
        }}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors',
          isDragging
            ? 'border-civic-600 bg-civic-50'
            : 'border-border-strong bg-canvas hover:border-civic-500 hover:bg-civic-50/40',
          disabled && 'cursor-not-allowed opacity-60',
        )}
      >
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-civic-700 shadow-sm">
          <UploadCloud className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-ink-primary">
          Click to upload or drag and drop evidence
        </p>
        <p className="mt-1 text-xs text-ink-secondary">
          Images (JPEG, PNG, WebP, GIF · max 5 MB) or videos (MP4, MOV, WebM · max 25 MB)
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Up to {MAX_EVIDENCE_FILES} files total · {files.length}/{MAX_EVIDENCE_FILES}{' '}
          selected
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          disabled={disabled}
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm"
          className="sr-only"
          onChange={(event) => handleIncomingFiles(event.target.files)}
        />
      </div>

      {validationErrors.length > 0 && (
        <div
          role="alert"
          className="space-y-1 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-800"
        >
          {validationErrors.map((msg) => (
            <div key={msg} className="flex items-start gap-2">
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-700"
                aria-hidden="true"
              />
              <span>{msg}</span>
            </div>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {files.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-3 rounded-xl border border-border-subtle bg-white p-2.5 shadow-sm"
            >
              {item.previewUrl ? (
                <img
                  src={item.previewUrl}
                  alt={`Preview of ${item.file.name}`}
                  className="h-14 w-14 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  {item.kind === 'video' ? (
                    <Film className="h-6 w-6" aria-hidden="true" />
                  ) : (
                    <ImageIcon className="h-6 w-6" aria-hidden="true" />
                  )}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink-primary">
                  {item.file.name}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <Badge variant={item.kind === 'image' ? 'green' : 'blue'}>
                    {item.kind === 'image' ? 'Image' : 'Video'}
                  </Badge>
                  <span className="text-xs text-ink-muted">
                    {formatFileSize(item.file.size)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={disabled}
                onClick={() => onRemoveFile(item.id)}
                aria-label={`Remove ${item.file.name}`}
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-start gap-2 rounded-xl bg-civic-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-civic-900">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-civic-700" aria-hidden="true" />
        <span>
          Evidence is stored privately and never served through public URLs. Actual file
          content is verified on the server. Avoid capturing identifiable faces, private
          homes, or vehicle plates when possible.
        </span>
      </div>
    </div>
  );
}
