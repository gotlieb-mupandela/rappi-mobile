import assert from 'node:assert/strict';
import test from 'node:test';

import type { Product, StockResponse } from '../api/types.ts';
import type { StoreProduct } from './storefrontDoc.ts';
import {
  isProductGone,
  liveComingSoon,
  liveProductCover,
  liveProductDescription,
  liveProductImages,
  liveProductName,
  liveProductPrice,
} from './productLive.ts';

const storedBase: StoreProduct = {
  code: '100009.100',
  name: 'Cached Shirt',
  label: null,
  labelFr: null,
  packLabel: null,
  pairCount: null,
  isPack: false,
  price: 290,
  cardImage: 'https://www.joma-sport.com/images/medium/100009.100_1.jpg',
  images: ['https://www.joma-sport.com/images/medium/100009.100_1.jpg'],
  line: 'Accessories',
  category: 'football',
  subcategory: 'tees',
};

const liveBase: Product = {
  id: '100009-100',
  code: '100009.100',
  name: 'PROTEC GOALKEEPER T-SHIRT',
  displayName: 'PROTEC Goalkeeper T-Shirt BLACK L/S',
  category: 'football',
  price: 304,
  imageUrl: 'https://www.joma-sport.com/images/large/100009.100_1.jpg',
  images: [
    'https://www.joma-sport.com/images/large/100009.100_1.jpg',
    'https://www.joma-sport.com/images/large/100009.100_2.jpg',
  ],
  description: 'Goalkeeper shirt with elbow protection.',
  descriptionFr: 'Maillot de gardien avec protections aux coudes.',
  available: true,
};

test('live checkout price overrides stale cached storefront price', () => {
  assert.equal(liveProductPrice(liveBase, storedBase), 304);
  assert.equal(liveProductPrice(undefined, storedBase), 290);
});

test('live full-res product gallery overrides cached medium-res storefront images', () => {
  assert.deepEqual(liveProductImages(liveBase, storedBase), [
    'https://www.joma-sport.com/images/large/100009.100_1.jpg',
    'https://www.joma-sport.com/images/large/100009.100_2.jpg',
  ]);
  assert.deepEqual(liveProductImages(undefined, storedBase), [
    'https://www.joma-sport.com/images/medium/100009.100_1.jpg',
  ]);
  assert.equal(liveProductCover(liveBase, storedBase), 'https://www.joma-sport.com/images/large/100009.100_1.jpg');
});

test('live product name and localized descriptions are selected per market', () => {
  assert.equal(liveProductName(liveBase, storedBase), 'PROTEC Goalkeeper T-Shirt BLACK L/S');
  assert.equal(liveProductDescription(liveBase, 'en'), 'Goalkeeper shirt with elbow protection.');
  assert.equal(liveProductDescription(liveBase, 'fr'), 'Maillot de gardien avec protections aux coudes.');
  assert.equal(liveProductDescription({ ...liveBase, descriptionFr: '' }, 'fr'), 'Goalkeeper shirt with elbow protection.');
});

test('coming soon products stay visible even when stock is zero or available is false', () => {
  const coming: Product = { ...liveBase, available: false, comingSoon: true };
  const stock: StockResponse = { stock: { '100009.100': { available: false, sizes: [] } } };
  assert.equal(liveComingSoon(coming, storedBase), true);
  assert.equal(
    isProductGone({ code: '100009.100', live: coming, stored: storedBase, stock, productUnavailable: false }),
    false,
  );
});

test('live 404 marks a previously cached product as gone', () => {
  assert.equal(
    isProductGone({ code: '100009.100', live: undefined, stored: storedBase, stock: undefined, productUnavailable: true }),
    true,
  );
});
