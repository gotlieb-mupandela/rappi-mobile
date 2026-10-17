import assert from 'node:assert/strict';
import { test } from 'node:test';

import { IMAGE_WIDTH, originalImage, sizedImage } from './images.ts';

const joma = 'https://v1.joma-sport.net/files/0001/web.system/products/20240322130102.ACUS2401FG.jpg';

test('a resized URL leads back to the source photo', () => {
  const resized = sizedImage(joma, IMAGE_WIDTH.card)!;
  assert.notEqual(resized, joma);
  assert.equal(originalImage(resized), joma);
});

test('URLs that never went through the resizer have no fallback', () => {
  assert.equal(originalImage(joma), undefined);
  assert.equal(originalImage('https://www.rappisportshub.com/_next/image?url=%2Fbrand%2Fhub.png&w=828&q=75'), undefined);
});

test('website images are not sent through the resizer', () => {
  const site = 'https://www.rappisportshub.com/_next/image?url=%2Fbrand%2Fhub.png&w=828&q=75';
  assert.equal(sizedImage(site, IMAGE_WIDTH.card), site);
  assert.equal(sizedImage(undefined, IMAGE_WIDTH.card), undefined);
});

test('the resizer keeps a version tag so a replaced photo is not reused', () => {
  const source = `${joma}?v=abc`;
  const resized = sizedImage(source, IMAGE_WIDTH.card)!;
  assert.match(resized, /wsrv\.nl/);
  assert.equal(originalImage(resized), source);
});
