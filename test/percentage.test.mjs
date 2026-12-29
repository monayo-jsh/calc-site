import test from 'node:test';
import assert from 'node:assert/strict';
import { ratio, change } from '../public/percentage/percentage.js';

test('비율과 증감률을 계산한다', () => {
  assert.equal(ratio(30, 200), 15);
  assert.equal(change(100, 120), 20);
  assert.equal(change(100, 80), -20);
});

test('0으로 나눌 수 없다', () => {
  assert.equal(ratio(1, 0), null);
  assert.equal(change(0, 1), null);
});
