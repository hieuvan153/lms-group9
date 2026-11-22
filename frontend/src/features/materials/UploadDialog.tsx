import React, { useEffect, useState } from 'react';
import {
  ALLOWED_EXTENSIONS,
  formatFileSize,
  Material,
  MaterialCategory,
  MAX_FILE_BYTES,
  useCreateMaterial,
  useUploadVersion,
} from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

interface UploadDialogProps {
  open: boolean;
  courseId?: string;
  classId?: string;
  targetMaterial: Material | null;
  onClose: () => void;
  /** A category the user may not change, e.g. `syllabus` for the Admin; hides the select. */
  fixedCategory?: MaterialCategory;
}

/**
 * UI 5 note 5: New material or Upload new version dialog.
 * Checks allowed file endings and the 50 MB size limit before uploading.
 */
export const UploadDialog: React.FC<UploadDialogProps> = ({
  open,
  courseId,
  classId,
  targetMaterial,
  onClose,
  fixedCategory,
}) => {
  const createMaterialMutation = useCreateMaterial(courseId, classId);
  const uploadVersionMutation = useUploadVersion(courseId, classId);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MaterialCategory>('lecture');
  const [description, setDescription] = useState('');
  const [sourceKind, setSourceKind] = useState<'file' | 'link'>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [externalUrl, setExternalUrl] = useState('');
  const [changeNote, setChangeNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const isNewMaterial = !targetMaterial;

  useEffect(() => {
    if (open) {
      setTitle('');
      setCategory(fixedCategory ?? 'lecture');
      setDescription('');
      setSourceKind(targetMaterial ? targetMaterial.latestVersion.kind : 'file');
      setSelectedFile(null);
      setExternalUrl('');
      setChangeNote('');
      setError(null);
    }
  }, [open, targetMaterial, fixedCategory]);

  const validateFile = (file: File | null): string | null => {
    if (!file) return 'Please select a file to upload.';
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return `File type ".${ext}" is not allowed. Allowed types: PDF, Word, PowerPoint, Excel, image, zip.`;
    }
    if (file.size > MAX_FILE_BYTES) {
      return 'File is larger than 50 MB — not uploaded.';
    }
    return null;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setError(null);
    if (file) {
      const err = validateFile(file);
      if (err) {
        setError(err);
        setSelectedFile(null);
        return;
      }
    }
    setSelectedFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isNewMaterial && !title.trim()) {
      setError('Title is required.');
      return;
    }

    if (sourceKind === 'file') {
      const fileErr = validateFile(selectedFile);
      if (fileErr) {
        setError(fileErr);
        return;
      }
    } else {
      const trimmedUrl = externalUrl.trim();
      if (!trimmedUrl || !/^https?:\/\/.+/i.test(trimmedUrl)) {
        setError('Please enter a valid web link starting with http:// or https://');
        return;
      }
    }

    try {
      if (isNewMaterial) {
        await createMaterialMutation.mutateAsync({
          title: title.trim(),
          category,
          description: description.trim() || undefined,
          file: sourceKind === 'file' ? selectedFile : null,
          externalUrl: sourceKind === 'link' ? externalUrl.trim() : undefined,
        });
      } else if (targetMaterial) {
        await uploadVersionMutation.mutateAsync({
          materialId: targetMaterial.id,
          changeNote: changeNote.trim() || undefined,
          file: sourceKind === 'file' ? selectedFile : null,
          externalUrl: sourceKind === 'link' ? externalUrl.trim() : undefined,
        });
      }
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not upload material version.'));
    }
  };

  return (
    <Dialog
      open={open}
      title={isNewMaterial ? 'New learning material' : 'Upload new version'}
      onClose={onClose}
      width={480}
    >
      <form onSubmit={handleSubmit}>
        <ErrorBanner message={error} />

        {targetMaterial && (
          <div className="mb-4 pb-3 border-b border-gray-100">
            <div className="text-sm font-bold text-gray-900">{targetMaterial.title}</div>
            <div className="text-xs text-gray-500 mt-0.5">
              Latest version: v{targetMaterial.latestVersion.versionNo}. The new one becomes v
              {targetMaterial.latestVersion.versionNo + 1}.
            </div>
          </div>
        )}

        {isNewMaterial && (
          <>
            <FormField label="Title">
              <input
                aria-label="Title"
                type="text"
                required
                maxLength={200}
                placeholder="e.g. Lecture 03 — Domain modeling"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{ width: '100%' }}
              />
            </FormField>

            {!fixedCategory && (
              <FormField label="Category">
                <select
                  aria-label="Category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MaterialCategory)}
                  style={{ width: '100%' }}
                >
                  <option value="lecture">Lecture</option>
                  <option value="syllabus">Syllabus</option>
                  <option value="reading">Reading</option>
                  <option value="exercise">Exercise</option>
                  <option value="other">Other</option>
                </select>
              </FormField>
            )}
          </>
        )}

        <FormField label="Content source">
          <div className="flex items-center gap-5 py-1 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="radio"
                name="sourceKind"
                checked={sourceKind === 'file'}
                onChange={() => {
                  setSourceKind('file');
                  setError(null);
                }}
              />
              <span>File</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="radio"
                name="sourceKind"
                checked={sourceKind === 'link'}
                onChange={() => {
                  setSourceKind('link');
                  setError(null);
                }}
              />
              <span>External link</span>
            </label>
          </div>
        </FormField>

        {sourceKind === 'file' ? (
          <FormField
            label="File"
            hint="PDF, Word, PowerPoint, Excel, image, zip · max 50 MB"
          >
            <input
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.gif,.webp,.zip"
              onChange={handleFileChange}
              className="w-full text-xs border border-dashed border-gray-300 rounded-xl p-3 bg-[#FAF9F7] cursor-pointer"
            />
            {selectedFile && (
              <div className="text-[11px] text-[#009D57] font-semibold mt-1">
                Selected: {selectedFile.name} ({formatFileSize(selectedFile.size)})
              </div>
            )}
          </FormField>
        ) : (
          <FormField label="External link URL" hint="Must start with http:// or https://">
            <input
              aria-label="External link URL"
              type="url"
              maxLength={2048}
              placeholder="https://example.org/reading"
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>
        )}

        <FormField label="Change note (optional)">
          <input
            aria-label="Change note"
            type="text"
            maxLength={1000}
            placeholder="e.g. Added section 2.4 on user stories"
            value={changeNote}
            onChange={(e) => setChangeNote(e.target.value)}
            style={{ width: '100%' }}
          />
        </FormField>

        <DialogActions
          onCancel={onClose}
          submitLabel="Upload"
          submitDisabled={
            createMaterialMutation.isPending || uploadVersionMutation.isPending
          }
        />
      </form>
    </Dialog>
  );
};
