/** Clipboard rules and persistence helpers shared by the API and page routes. */

const TTL_SECONDS = 60 * 60 * 24 * 30;
const MAX_BYTES = 512 * 1024;
const KEY_RE = /^[a-z0-9_-]{1,128}$/i;

export function isValidClipboardKey(key: string): boolean {
  return KEY_RE.test(key);
}

export function validateClipboardValue(value: string): string | null {
  if (new TextEncoder().encode(value).length > MAX_BYTES) {
    return `Content exceeds maximum size of ${MAX_BYTES / 1024} KiB`;
  }
  return null;
}

export async function readClipboard(kv: KVNamespace, key: string): Promise<string | null> {
  return kv.get(key, { type: "text" });
}

export async function saveClipboard(kv: KVNamespace, key: string, value: string): Promise<void> {
  if (!value.length) {
    await kv.delete(key);
    return;
  }

  await kv.put(key, value, { expirationTtl: TTL_SECONDS });
}
