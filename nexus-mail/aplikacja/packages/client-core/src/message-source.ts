/** Largest part of a message source an app shows; the whole message is available as an `.eml` file. */
export const SOURCE_LIMIT = 200_000;

/**
 * The text of a message source for the "View source" window: the first {@link SOURCE_LIMIT} bytes, and `note` after
 * them when the message is longer (it tells the person that the whole source is in the `.eml` file).
 */
export function sourceText(bytes: Uint8Array, note: string): string {
  const text = new TextDecoder().decode(bytes.subarray(0, SOURCE_LIMIT));
  return bytes.length > SOURCE_LIMIT ? `${text}\n\n${note}` : text;
}
