// The upload queue is shared with the native clients (ADR-0087); the webmail only keeps this path for its imports.
export {
  browserLedger,
  type UploadedFile,
  type UploadJob,
  UploadQueue,
  type UploadState,
} from '@nexus-mail/client-core';
