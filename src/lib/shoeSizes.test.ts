import assert from 'node:assert/strict';
import test from 'node:test';

import { displaySizeLabel, isShoeSizeRun, marketShoeSize, ukShoeSize } from './shoeSizes.ts';

test('converts Joma EU shoe sizes to Namibian UK sizes', () => {
  assert.equal(ukShoeSize('40'), '6');
  assert.equal(ukShoeSize('42.5'), '8');
  assert.equal(ukShoeSize('45'), '10');
  assert.equal(ukShoeSize('33.5'), '1');
  assert.equal(ukShoeSize('L'), null);
});

test('shows UK shoe sizes in Namibia and keeps EU sizes in France', () => {
  assert.deepEqual(marketShoeSize('42.5', 'na'), { uk: '8', eu: '42.5' });
  assert.equal(marketShoeSize('42.5', 'eu'), null);

  assert.equal(displaySizeLabel('42.5', 'na'), 'UK 8');
  assert.equal(displaySizeLabel('42.5', 'eu'), '42.5');
  assert.equal(displaySizeLabel('L', 'na'), 'L');
  assert.equal(displaySizeLabel('S03', 'na'), 'S03 · M');
});

test('detects shoe size runs accurately', () => {
  assert.equal(isShoeSizeRun([{ size: '40' }, { size: '42.5' }]), true);
  assert.equal(isShoeSizeRun([{ size: 'S' }, { size: 'M' }, { size: 'L' }]), false);
  assert.equal(isShoeSizeRun([]), false);
});
