import assert from 'node:assert/strict';
import { test } from 'node:test';

import { HOME_TILES } from './categories.ts';
import { mergeHomeTiles, mergeMenus } from './storefrontMerge.ts';

test('home tiles keep their layout and pick up a new picture by key', () => {
  const next = mergeHomeTiles(HOME_TILES, {
    kids: 'https://www.rappisportshub.com/brand/hub-kids.png?v=abc',
  });
  const kids = next.find((tile) => tile.key === 'kids');
  assert.equal(kids?.href, '/menu/kids');
  assert.equal(kids?.span, 'full');
  assert.equal(kids?.image, 'https://www.rappisportshub.com/brand/hub-kids.png?v=abc');
  assert.equal(next.find((tile) => tile.key === 'teamwear')?.image, HOME_TILES[0].image);
});

test('menu tiles keep folder keys and replace only pictures the website sent', () => {
  const menus = [
    {
      key: 'kids',
      image: 'old-kids.jpg',
      nodes: [
        { key: 'kids-1-4', image: 'old-14.jpg' },
        { key: 'kids-6-10', image: 'old-610.jpg' },
      ],
    },
  ];
  const next = mergeMenus(menus, {
    menus: {
      kids: {
        image: 'https://example.com/kids.jpg?v=1',
        tiles: { 'kids-1-4': 'https://example.com/14.jpg?v=2' },
      },
    },
  });
  assert.equal(next[0].image, 'https://example.com/kids.jpg?v=1');
  assert.equal(next[0].nodes[0].image, 'https://example.com/14.jpg?v=2');
  assert.equal(next[0].nodes[1].image, 'old-610.jpg');
});
