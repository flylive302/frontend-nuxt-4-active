export const NO_VIDEO_CODEC_MESSAGE =
  'No video codec in this Room — is it on LIVESTREAM_SPIKE_ROOM_IDS and created after the flag was set?';
const VIDEO_DISABLED_ERROR = 'livestream_video_disabled';
const VIDEO_DISABLED_HINT =
  'flag off, Room not on the spike list, an edge Room, or the Room was created before the flag — use a Room nobody opened since MSAB started with the flag';
// A new producer would leave a loopback tile on the old one, and a new camera track would starve the filter.
export const EXTRAS_ACTIVE_ERROR = 'Turn the filter off and close the decode tiles first';

export class JoinCancelledError extends Error {}

export function errorText(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes(VIDEO_DISABLED_ERROR) ? `${message} (${VIDEO_DISABLED_HINT})` : message;
}
