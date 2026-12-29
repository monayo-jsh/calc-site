import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { estimateLeavePay, leaveBalance, yearlyLeave } from '../public/annual-leave/annual-leave.js';

const days = (start, asOf) => leaveBalance({ start, asOf }).days;

test('3년부터 2년마다 1일씩 늘고 25일을 넘지 않는다', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 10, 20, 21, 22, 40].map(yearlyLeave), [15, 15, 16, 16, 17, 19, 24, 25, 25, 25]);
  assert.throws(() => yearlyLeave(0), RangeError);
});

test('365일 근무는 11일, 366일째 재직하면 11일과 15일이다', () => {
  assert.deepEqual(leaveBalance({ start: '2026-01-01', asOf: '2026-12-31' }), { years: 0, months: 11, days: 11, firstYearDays: 0, expires: '2026-12-31' });
  assert.deepEqual(leaveBalance({ start: '2026-01-01', asOf: '2027-01-01' }), { years: 1, months: 0, days: 15, firstYearDays: 11, expires: '2027-12-31' });
});

test('한 달을 채운 다음 날 1일이 생긴다', () => {
  assert.equal(days('2026-03-10', '2026-04-09'), 0);
  assert.equal(days('2026-03-10', '2026-04-10'), 1);
  assert.equal(days('2026-03-10', '2026-03-10'), 0);
});

test('같은 날짜가 없는 달은 말일까지 일해야 한 달을 채운다', () => {
  assert.equal(days('2026-01-31', '2026-02-28'), 0);
  assert.equal(days('2026-01-31', '2026-03-01'), 1);
  assert.equal(days('2024-02-29', '2025-02-28'), 11);
  assert.equal(days('2024-02-29', '2025-03-01'), 15);
});

test('둘째 해부터는 첫해 연차를 따로 표시하지 않는다', () => {
  const result = leaveBalance({ start: '2020-05-01', asOf: '2026-12-29' });
  assert.deepEqual([result.years, result.months, result.days, result.firstYearDays, result.expires], [6, 7, 17, 0, '2027-04-30']);
});

test('통상임금을 209시간으로 나누고 하루 8시간으로 계산한다', () => {
  assert.deepEqual(estimateLeavePay({ monthly: 2_090_000, days: 3 }), { hourly: 10_000, daily: 80_000, pay: 240_000 });
  assert.equal(estimateLeavePay({ monthly: 2_090_000, days: 0.5 }).pay, 40_000);
  assert.equal(estimateLeavePay({ monthly: 2_090_000, days: 0.125 }).pay, 10_000);
});

test('잘못된 입력을 거절한다', () => {
  for (const wrong of [{ monthly: 0 }, { monthly: NaN }, { monthly: 1.5 }, { monthly: 200_000_001 }, { days: 0 }, { days: -1 }, { days: 0.3 }, { days: NaN }, { days: 101 }]) assert.throws(() => estimateLeavePay({ monthly: 3_000_000, days: 5, ...wrong }), RangeError, JSON.stringify(wrong));
  for (const wrong of [{ start: '' }, { start: '2026-02-30' }, { start: '2026-13-01' }, { asOf: '2025-12-31' }, { start: '1950-01-01' }]) assert.throws(() => leaveBalance({ start: '2026-01-01', asOf: '2026-12-31', ...wrong }), RangeError, JSON.stringify(wrong));
});

test('본문의 계산 예시가 계산기 결과와 같다', async () => {
  const html = await readFile(new URL('../public/annual-leave/index.html', import.meta.url), 'utf8');
  const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });
  const { hourly, daily, pay } = estimateLeavePay({ monthly: 3_000_000, days: 5 });
  for (const text of [`시간당 통상임금은 ${number.format(hourly)}원`, `1일 통상임금은 ${number.format(daily)}원`, `세전 ${number.format(pay)}원`]) assert.ok(html.includes(text), text);
});
