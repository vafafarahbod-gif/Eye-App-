export type IrisMediaDecodeResult =
  | {
      ok: true;
      bytes: Uint8Array<ArrayBuffer>;
    }
  | {
      ok: false;
      reason: 'empty' | 'invalid';
      message: string;
    };

export type IrisMediaUrlResult =
  | {
      ok: true;
      url: string;
      byteLength: number;
    }
  | {
      ok: false;
      reason: 'empty' | 'invalid';
      message: string;
    };

const DATA_URI_PREFIX_RE = /^data:[^;]+;base64,/i;
const BASE64_BODY_RE = /^[A-Za-z0-9+/]+={0,2}$/;

interface Base64AssetDescriptor {
  label: string;
  filePath: string;
  formatLabel: string;
}

function decodeBase64AssetBytes(
  rawBase64: string,
  descriptor: Base64AssetDescriptor,
): IrisMediaDecodeResult {
  const emptyMessage = `${descriptor.label} asset is currently empty. Paste the original ${descriptor.formatLabel} base64 string into ${descriptor.filePath}.`;

  if (typeof rawBase64 !== 'string') {
    return { ok: false, reason: 'empty', message: emptyMessage };
  }

  const trimmed = rawBase64.trim();
  if (trimmed.length === 0) {
    return { ok: false, reason: 'empty', message: emptyMessage };
  }

  const stripped = trimmed.replace(DATA_URI_PREFIX_RE, '').replace(/\s+/g, '');
  if (stripped.length === 0) {
    return { ok: false, reason: 'empty', message: emptyMessage };
  }

  if (stripped.length % 4 !== 0 || !BASE64_BODY_RE.test(stripped)) {
    return {
      ok: false,
      reason: 'invalid',
      message: `${descriptor.label} base64 payload in ${descriptor.filePath} is malformed and could not be decoded into ${descriptor.formatLabel} bytes.`,
    };
  }

  try {
    const binary = globalThis.atob(stripped);
    if (binary.length === 0) {
      return {
        ok: false,
        reason: 'empty',
        message: `${descriptor.label} asset decoded to zero bytes. Paste the original ${descriptor.formatLabel} base64 string into ${descriptor.filePath}.`,
      };
    }

    const buffer = new ArrayBuffer(binary.length);
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return { ok: true, bytes };
  } catch {
    return {
      ok: false,
      reason: 'invalid',
      message: `${descriptor.label} base64 payload in ${descriptor.filePath} could not be decoded into ${descriptor.formatLabel} bytes.`,
    };
  }
}

/**
 * Decodes an original MP4 base64 string (raw base64 or data:video/mp4;base64,... URI)
 * into a fresh ArrayBuffer-backed Uint8Array suitable for constructing a video/mp4 Blob.
 */
export function decodeBase64Mp4Bytes(rawBase64: string): IrisMediaDecodeResult {
  return decodeBase64AssetBytes(rawBase64, {
    label: 'Intro video',
    filePath: 'src/assets/introVideo.ts',
    formatLabel: 'MP4',
  });
}

/**
 * Decodes an original WEBP base64 string (raw base64 or data:image/webp;base64,... URI)
 * into a fresh ArrayBuffer-backed Uint8Array suitable for constructing an image/webp Blob.
 */
export function decodeBase64WebpBytes(rawBase64: string): IrisMediaDecodeResult {
  return decodeBase64AssetBytes(rawBase64, {
    label: 'Iris image',
    filePath: 'src/assets/irisStill.ts',
    formatLabel: 'WEBP',
  });
}

/**
 * Decodes base64 MP4 bytes into a CSP-friendly blob: object URL (video/mp4).
 * Caller is responsible for revoking the returned URL via revokeMediaObjectUrl().
 */
export function createMp4ObjectUrlFromBase64(rawBase64: string): IrisMediaUrlResult {
  const decoded = decodeBase64Mp4Bytes(rawBase64);
  if (!decoded.ok) {
    return decoded;
  }

  const blob = new Blob([decoded.bytes], { type: 'video/mp4' });
  const url = URL.createObjectURL(blob);
  return {
    ok: true,
    url,
    byteLength: decoded.bytes.byteLength,
  };
}

/**
 * Decodes base64 WEBP bytes into a CSP-friendly blob: object URL (image/webp).
 * Caller is responsible for revoking the returned URL via revokeMediaObjectUrl().
 */
export function createWebpObjectUrlFromBase64(rawBase64: string): IrisMediaUrlResult {
  const decoded = decodeBase64WebpBytes(rawBase64);
  if (!decoded.ok) {
    return decoded;
  }

  const blob = new Blob([decoded.bytes], { type: 'image/webp' });
  const url = URL.createObjectURL(blob);
  return {
    ok: true,
    url,
    byteLength: decoded.bytes.byteLength,
  };
}

export function revokeMediaObjectUrl(url: string | null | undefined): void {
  if (!url) return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    // Ignore revoke failures on already-released or non-blob URLs
  }
}

/**
 * Guards automatic entry into the Iris Image stage so ONLY a real media ended event
 * from a validly loaded, non-errored video triggers the transition.
 */
export function shouldEnterWorkspaceOnEnded(params: {
  hasError: boolean;
  durationSec: number;
  mediaErrorPresent: boolean;
  hasValidBlobUrl: boolean;
}): boolean {
  return (
    params.hasValidBlobUrl &&
    !params.hasError &&
    !params.mediaErrorPresent &&
    Number.isFinite(params.durationSec) &&
    params.durationSec > 0
  );
}
