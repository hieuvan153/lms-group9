import { randomUUID } from 'node:crypto';

const mimeTypes: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  zip: 'application/zip',
};
export function extensionOf(name: string) {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
}
export function isAllowed(name: string, allowed: readonly string[]) {
  return allowed.includes(extensionOf(name));
}
export const mimeTypeOf = (extension: string) => mimeTypes[extension] ?? 'application/octet-stream';
export const isInline = (extension: string) =>
  ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp'].includes(extension);
export const storageKey = (materialId: string, extension: string) =>
  `materials/${materialId}/${randomUUID()}.${extension}`;
