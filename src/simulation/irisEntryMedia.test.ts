import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMp4ObjectUrlFromBase64,
  createWebpObjectUrlFromBase64,
  decodeBase64Mp4Bytes,
  decodeBase64WebpBytes,
  revokeMediaObjectUrl,
  shouldEnterWorkspaceOnEnded,
} from './irisEntryMedia';

test('decodeBase64Mp4Bytes reports a clear empty error when introVideoBase64 placeholder is empty', () => {
  const empty = decodeBase64Mp4Bytes('');
  assert.equal(empty.ok, false);
  if (!empty.ok) {
    assert.equal(empty.reason, 'empty');
    assert.match(empty.message, /introVideo\.ts/i);
  }

  const whitespace = decodeBase64Mp4Bytes('   \n\t  ');
  assert.equal(whitespace.ok, false);
  if (!whitespace.ok) {
    assert.equal(whitespace.reason, 'empty');
  }
});

test('decodeBase64WebpBytes reports empty error for placeholder and decodes valid WEBP bytes cleanly', () => {
  const empty = decodeBase64WebpBytes('');
  assert.equal(empty.ok, false);
  if (!empty.ok) {
    assert.equal(empty.reason, 'empty');
    assert.match(empty.message, /irisStill\.ts/i);
  }

  // RIFF....WEBP header bytes
  const webpHeader = Uint8Array.from([
    0x52, 0x49, 0x46, 0x46, 0x1a, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
  ]);
  const b64 = Buffer.from(webpHeader).toString('base64');

  const rawRes = decodeBase64WebpBytes(b64);
  assert.equal(rawRes.ok, true);
  if (rawRes.ok) {
    assert.deepEqual(Array.from(rawRes.bytes), Array.from(webpHeader));
  }

  const dataUriRes = decodeBase64WebpBytes(`data:image/webp;base64,${b64}`);
  assert.equal(dataUriRes.ok, true);
  if (dataUriRes.ok) {
    assert.deepEqual(Array.from(dataUriRes.bytes), Array.from(webpHeader));
  }

  const urlRes = createWebpObjectUrlFromBase64(b64);
  assert.equal(urlRes.ok, true);
  if (urlRes.ok) {
    assert.ok(urlRes.url.startsWith('blob:'));
    assert.equal(urlRes.byteLength, webpHeader.byteLength);
    revokeMediaObjectUrl(urlRes.url);
  }
});

test('decodeBase64Mp4Bytes rejects malformed base64 and decodes valid raw or data-URI MP4 bytes accurately', () => {
  const bad = decodeBase64Mp4Bytes('not@valid*base64!');
  assert.equal(bad.ok, false);
  if (!bad.ok) {
    assert.equal(bad.reason, 'invalid');
  }

  const sampleBytes = Uint8Array.from([0x00, 0x00, 0x00, 0x10, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
  const b64 = Buffer.from(sampleBytes).toString('base64');

  const rawRes = decodeBase64Mp4Bytes(b64);
  assert.equal(rawRes.ok, true);
  if (rawRes.ok) {
    assert.deepEqual(Array.from(rawRes.bytes), Array.from(sampleBytes));
  }

  const wrappedDataUri = `data:video/mp4;base64,${b64.slice(0, 8)}\n${b64.slice(8)}`;
  const uriRes = decodeBase64Mp4Bytes(wrappedDataUri);
  assert.equal(uriRes.ok, true);
  if (uriRes.ok) {
    assert.deepEqual(Array.from(uriRes.bytes), Array.from(sampleBytes));
  }
});

test('createMp4ObjectUrlFromBase64 builds a blob: URL and revokes cleanly', () => {
  const b64 = Buffer.from([0x00, 0x00, 0x00, 0x08, 0x66, 0x74, 0x79, 0x70]).toString('base64');
  const res = createMp4ObjectUrlFromBase64(b64);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.ok(res.url.startsWith('blob:'), `Expected blob: URL, got ${res.url}`);
    assert.equal(res.byteLength, 8);
    revokeMediaObjectUrl(res.url);
  }
});

test('shouldEnterWorkspaceOnEnded strictly requires a valid, non-errored media element with positive duration', () => {
  assert.equal(
    shouldEnterWorkspaceOnEnded({
      hasError: false,
      durationSec: 4.5,
      mediaErrorPresent: false,
      hasValidBlobUrl: true,
    }),
    true,
  );
  assert.equal(
    shouldEnterWorkspaceOnEnded({
      hasError: true,
      durationSec: 4.5,
      mediaErrorPresent: false,
      hasValidBlobUrl: true,
    }),
    false,
  );
  assert.equal(
    shouldEnterWorkspaceOnEnded({
      hasError: false,
      durationSec: 0,
      mediaErrorPresent: false,
      hasValidBlobUrl: true,
    }),
    false,
  );
  assert.equal(
    shouldEnterWorkspaceOnEnded({
      hasError: false,
      durationSec: 4.5,
      mediaErrorPresent: true,
      hasValidBlobUrl: true,
    }),
    false,
  );
  assert.equal(
    shouldEnterWorkspaceOnEnded({
      hasError: false,
      durationSec: 4.5,
      mediaErrorPresent: false,
      hasValidBlobUrl: false,
    }),
    false,
  );
});
