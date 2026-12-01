import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import test from 'node:test';

import { base64, encodeGreyPng, inkLength, strokesToPngDataUrl } from './signaturePng.ts';

test('base64 matches Node', () => {
  for (const n of [0, 1, 2, 3, 4, 5, 300]) {
    const bytes = new Uint8Array(n).map((_, i) => (i * 37) % 256);
    assert.equal(base64(bytes), Buffer.from(bytes).toString('base64'));
  }
});

test('encodes a valid greyscale PNG', () => {
  const pixels = new Uint8Array(70_000).map((_, i) => i % 256);
  const png = Buffer.from(encodeGreyPng(350, 200, pixels));
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(png.readUInt32BE(16), 350);
  assert.equal(png.readUInt32BE(20), 200);
  const idatLength = png.readUInt32BE(33);
  assert.equal(png.toString('latin1', 37, 41), 'IDAT');
  const raw = inflateSync(png.subarray(41, 41 + idatLength));
  assert.equal(raw.length, 351 * 200);
  assert.equal(raw[351 + 1 + 5], (350 + 5) % 256);
});

test('a signature becomes a data URL the website accepts', () => {
  const strokes = [
    Array.from({ length: 60 }, (_, i) => ({ x: 10 + i * 5, y: 50 + Math.sin(i / 4) * 30 })),
    [{ x: 40, y: 20 }, { x: 60, y: 120 }],
  ];
  assert.ok(inkLength(strokes) > 100);
  const url = strokesToPngDataUrl(strokes)!;
  assert.ok(url.startsWith('data:image/png;base64,'));
  assert.ok(url.length < 120_000, `too long: ${url.length}`);
  const png = Buffer.from(url.slice(22), 'base64');
  assert.ok(png.readUInt32BE(16) <= 420 && png.readUInt32BE(20) <= 140);
  assert.equal(strokesToPngDataUrl([]), null);
});
