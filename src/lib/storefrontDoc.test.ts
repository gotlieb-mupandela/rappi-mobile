import assert from 'node:assert/strict';
import test from 'node:test';

import {
  assortmentBadge,
  catalogQueryFromTarget,
  isFeedVersion,
  nodeCover,
  priceLines,
  resolveTarget,
  sectionLine,
  stockQuery,
  tileSpan,
  type StoreNode,
} from './storefrontDoc.ts';

test('accepts a feed version and rejects an illegal one', () => {
  assert.equal(isFeedVersion('cdacc9975e63.8'), true);
  assert.equal(isFeedVersion('a.8'), true);
  assert.equal(isFeedVersion(''), false);
  assert.equal(isFeedVersion('1.7'), false);
  assert.equal(isFeedVersion('bad/version.8'), false);
  assert.equal(isFeedVersion(`${'a'.repeat(63)}.8`), false);
});

test('reads catalog filters from the node target', () => {
  assert.deepEqual(catalogQueryFromTarget('/shop/men?group=teamwear'), { audience: 'men', group: 'teamwear' });
  assert.deepEqual(catalogQueryFromTarget('/shop/football?group=shirts'), { cat: 'football', group: 'shirts' });
  assert.deepEqual(catalogQueryFromTarget('/shop/kids?group=kids-1-4'), { audience: 'kids', group: 'kids-1-4' });
  assert.deepEqual(catalogQueryFromTarget('/shop/sportswear?q=polyester'), { cat: 'sportswear', q: 'polyester' });
  assert.deepEqual(catalogQueryFromTarget('/shop/shoes?audience=kids'), { cat: 'shoes', audience: 'kids' });
  assert.deepEqual(catalogQueryFromTarget('/promotions?group=outlet-promotions'), { group: 'outlet-promotions' });
  assert.deepEqual(catalogQueryFromTarget('/teamwear?group=jp-abc'), { group: 'jp-abc' });
  assert.deepEqual(catalogQueryFromTarget('/category/sportswear'), { cat: 'sportswear' });
});

test('a home tile target opens the menu, not the tile', () => {
  const nodes = [
    { key: 'home-kids', kind: 'tile', target: '/shop/kids', tiles: [], hidden: false },
    { key: 'kids', kind: 'folder', target: '/shop/kids', tiles: ['a'], hidden: false },
    { key: 'children', kind: 'menu', target: '/shop/kids', tiles: ['kids'], hidden: false },
  ] as StoreNode[];
  assert.equal(resolveTarget(nodes, '/shop/kids')?.key, 'children');
});

test('a menu without a picture shows its first visible child picture', () => {
  const nodes = [
    { key: 'outlet', kind: 'folder', image: null, tiles: ['hidden', 'bare', 'promos'], hidden: false },
    { key: 'hidden', kind: 'tile', image: 'https://x/hidden.jpg', tiles: [], hidden: true },
    { key: 'bare', kind: 'folder', image: null, tiles: [], hidden: false },
    { key: 'promos', kind: 'folder', image: 'https://x/promos.jpg', tiles: [], hidden: false },
    { key: 'teams', kind: 'menu', image: 'https://x/teams.jpg', tiles: ['promos'], hidden: false },
  ] as StoreNode[];
  const byKey = new Map(nodes.map((node) => [node.key, node]));
  assert.equal(nodeCover(byKey, byKey.get('outlet')), 'https://x/promos.jpg');
  assert.equal(nodeCover(byKey, byKey.get('teams')), 'https://x/teams.jpg');
  assert.equal(nodeCover(byKey, byKey.get('bare')), undefined);
});

test('home span 2 is a full tile', () => {
  assert.equal(tileSpan({ span: 2 }), 'full');
  assert.equal(tileSpan({ span: 1 }), 'half');
});

test('stock repeats code params and keeps a comma inside one code', () => {
  assert.equal(stockQuery(['100009.100', '100818.200']), 'code=100009.100&code=100818.200');
  assert.equal(stockQuery(['100,200', '100,200']), 'code=100%2C200');
  assert.equal(stockQuery([]), '');
});

test('quote lines send qty as a whole number from 1 to 99', () => {
  assert.deepEqual(priceLines([{ code: 'A', size: 'M', qty: 2.8 }]), [{ code: 'A', size: 'M', qty: 2 }]);
  assert.deepEqual(priceLines([{ code: 'A', size: 'M', qty: 0 }]), [{ code: 'A', size: 'M', qty: 1 }]);
  assert.deepEqual(priceLines([{ code: 'A', size: 'M', qty: 120 }]), [{ code: 'A', size: 'M', qty: 99 }]);
});

test('French assortment badge uses labelFr and sections use the public line', () => {
  assert.equal(assortmentBadge({ label: 'Pack · 25 pcs', labelFr: 'Pack · 25 pièces' }, 'fr'), 'Pack · 25 pièces');
  assert.equal(assortmentBadge({ label: 'Pack · 25 pcs', labelFr: null }, 'en'), 'Pack · 25 pcs');
  assert.equal(sectionLine({ line: 'Championship 20' }), 'Championship 20');
  assert.equal(sectionLine({ line: '  ' }), 'More');
});
