import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getActiveCartCount,
  getTotalCartUnits,
  getTotalProductViews
} from '../services/userMetrics.js';

test('active carts count only users with at least one positive-quantity item', () => {
  const users = [
    { cart: [{ quantity: 2 }, { quantity: 0 }] },
    { cart: [{ quantity: 0 }] },
    { cart: [] },
    {}
  ];

  assert.equal(getActiveCartCount(users), 1);
  assert.equal(getTotalCartUnits(users), 2);
});

test('product views sum engagement counters and legacy recently viewed entries once', () => {
  const users = [
    {
      activity: {
        productEngagement: {
          sneakerA: { views: 3 },
          sneakerB: { views: 0 }
        },
        recentlyViewed: ['sneakerB', 'sneakerC']
      }
    },
    { activity: { productEngagement: { sneakerA: { views: 2 } } } }
  ];

  assert.equal(getTotalProductViews(users), 7);
});