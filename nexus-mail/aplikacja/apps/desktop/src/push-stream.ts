// The stream that keeps the copy up to date is shared with the phone app and lives in `client-core`.
export {
  startPushStream,
  type PushStreamDependencies,
  type PushStreamOptions,
} from '@nexus-mail/client-core';
