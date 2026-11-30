import test from 'node:test';
import assert from 'node:assert';
import { calculateHaversineDistance, isWithinGeofence, formatDistance, getAccuracyLevel } from './geo.ts';

test('calculateHaversineDistance computes 0 meters for identical coordinates', () => {
  const d = calculateHaversineDistance(10.7905, 78.7047, 10.7905, 78.7047);
  assert.strictEqual(d, 0);
});

test('calculateHaversineDistance correctly estimates Trichy locations distance', () => {
  // Trichy Main Godown (10.7905, 78.7047) to nearby depot (10.8250, 78.6850) is approx ~4.4 km
  const d = calculateHaversineDistance(10.7905, 78.7047, 10.8250, 78.6850);
  assert.ok(d > 3500 && d < 5500, `Expected distance around 4.4km, got ${d}`);
});

test('isWithinGeofence identifies inside vs outside correctly', () => {
  // 50m radius
  const inside = isWithinGeofence(10.79050, 78.70470, 10.79051, 78.70471, 50);
  assert.strictEqual(inside.isInside, true);

  const outside = isWithinGeofence(10.7905, 78.7047, 10.8250, 78.6850, 100);
  assert.strictEqual(outside.isInside, false);
});

test('formatDistance formats meters and kilometers properly', () => {
  assert.strictEqual(formatDistance(45), '45 m');
  assert.strictEqual(formatDistance(1500), '1.50 km');
});

test('getAccuracyLevel categorizes accuracy levels', () => {
  assert.strictEqual(getAccuracyLevel(12).level, 'high');
  assert.strictEqual(getAccuracyLevel(45).level, 'medium');
  assert.strictEqual(getAccuracyLevel(150).level, 'low');
});
