import assert from 'node:assert/strict';
import test from 'node:test';

import { trackingStage } from './trackingStage.ts';

test('maps order and live DHL status into 4 tracking stages', () => {
  assert.equal(trackingStage('reserved', null), 1);
  assert.equal(trackingStage('preparing', null), 1);
  assert.equal(trackingStage('shipped', null), 2);
  assert.equal(
    trackingStage('preparing', { status: 'pre-transit', description: 'Label created', events: [] }),
    2,
  );
  assert.equal(
    trackingStage('shipped', { status: 'transit', description: 'Arrived at Windhoek hub', events: [] }),
    3,
  );
  assert.equal(
    trackingStage('shipped', { status: 'delivered', description: 'Delivered', events: [] }),
    4,
  );
  assert.equal(trackingStage('delivered', null), 4);
});
