import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ratio, portion, change, display } from '../public/percentage/percentage.js';

test('비율과 증감률을 계산한다', () => {
  assert.equal(ratio(30, 200), 15);
  assert.equal(change(100, 120), 20);
  assert.equal(change(100, 80), -20);
});

test('몇 퍼센트에 해당하는 값과 더하고 뺀 값을 구한다', () => {
  assert.deepEqual(portion(35_000, 20), { value: 7_000, added: 42_000, removed: 28_000 });
  assert.deepEqual(portion(100_000, 10), { value: 10_000, added: 110_000, removed: 90_000 });
  assert.equal(portion(NaN, 1), null);
});

test('0으로 나눌 수 없다', () => {
  assert.equal(ratio(1, 0), null);
  assert.equal(change(0, 1), null);
  assert.equal(change(-100, 50), null);
});

test('소수 오차와 음수 0 없이 둘째 자리까지 적는다', () => {
  assert.deepEqual([portion(15, 4.1).value, portion(45, 0.7).value, portion(0, -5).value, ratio(1, 3), -1234.5].map(display), ['0.62', '0.32', '0', '33.33', '-1,234.5']);
});

test('본문의 예시가 계산 결과와 같다', async () => {
  const html = await readFile(new URL('../public/percentage/index.html', import.meta.url), 'utf8');
  const sale = portion(35_000, 20);
  const vat = portion(100_000, 10);
  for (const text of [
    `전체 200개 중 30개는 ${display(ratio(30, 200))}%`, `30 ÷ 200 × 100 = ${display(ratio(30, 200))}%`,
    `80이 100이 되면 ${display(change(80, 100))}% 증가, 100이 80이 되면 ${display(-change(100, 80))}% 감소`,
    `20% 할인하면 ${display(sale.value)}원이 빠져 ${display(sale.removed)}원`,
    `더하면 ${display(portion(sale.removed, 20).added)}원이 되어`,
    `${display(sale.removed)}원을 0.8로 나누면 원래 가격인 ${display(sale.removed / 0.8)}원`,
    `부가세 10%는 ${display(vat.value)}원이고 합계는 ${display(vat.added)}원`,
    `${display(vat.added)}원의 10%를 빼면 ${display(portion(vat.added, 10).removed)}원이 되지만, 1.1로 나누면 올바른 공급가액 ${display(vat.added / 1.1)}원`,
    `10명 중 9명이 합격한 반은 ${display(ratio(9, 10))}%, 40명 중 20명이 합격한 반은 ${display(ratio(20, 40))}%`,
    `평균은 ${display((ratio(9, 10) + ratio(20, 40)) / 2)}%지만, 전체로는 50명 중 29명이 합격했으므로 실제 합격률은 ${display(ratio(29, 50))}%`,
    `${display(ratio(1, 3))}%로 표시`,
  ]) assert.ok(html.includes(text), text);
});
