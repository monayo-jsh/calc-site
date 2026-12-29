import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { estimateSeverance, retirementTax, severanceByYears } from '../public/severance/severance.js';

const base = { start: '2022-01-01', lastDay: '2026-12-31', monthly: 3_000_000 };

test('고용노동부 예시와 재직일수, 3개월 날짜 수, 평균임금이 같다', () => {
  const result = estimateSeverance({ start: '2014-10-02', lastDay: '2017-09-15', monthly: 2_360_000, bonus: 4_000_000, leavePay: 300_000 });
  assert.deepEqual([result.days, result.periodDays, result.averageDaily, result.years], [1080, 92, 88_641.31, 3]);
  assert.equal(result.severance, 7_868_434);
});

test('국세청 예시와 퇴직소득세가 같다', () => {
  assert.deepEqual(retirementTax(100_000_000, 20), { incomeTax: 1_120_000, localTax: 112_000 });
});

test('공제와 세율 구간의 경계에서 세금이 끊기거나 줄지 않는다', () => {
  for (const years of [1, 5, 6, 10, 11, 20, 21, 40]) {
    let before = 0;
    for (let pay = 0; pay <= 3_000_000_000; pay += 1_000_000) {
      const { incomeTax } = retirementTax(pay, years);
      assert.ok(incomeTax >= before && incomeTax - before <= 450_010, `${years}년 ${pay}원`);
      before = incomeTax;
    }
  }
  assert.equal(retirementTax(1_000_000, 1).incomeTax, 0);
});

test('1년 미만은 거절하고 1년이면 계산한다', () => {
  assert.throws(() => estimateSeverance({ ...base, start: '2026-01-02' }), /1년 미만/);
  const year = estimateSeverance({ ...base, start: '2026-01-01' });
  assert.deepEqual([year.days, year.years], [365, 1]);
  assert.equal(estimateSeverance({ ...base, start: '2025-12-31' }).years, 2);
  assert.equal(estimateSeverance({ ...base, start: '2024-02-29', lastDay: '2025-02-27' }).years, 1);
});

test('통상임금이 평균임금보다 클 때만 통상임금을 쓴다', () => {
  assert.equal(estimateSeverance({ ...base, ordinaryDaily: 90_000 }).usesOrdinary, false);
  const result = estimateSeverance({ ...base, start: '2026-01-01', ordinaryDaily: 110_000 });
  assert.deepEqual([result.usesOrdinary, result.severance], [true, 3_300_000]);
});

test('잘못된 입력을 거절한다', () => {
  for (const wrong of [{ start: '' }, { start: '2022-02-30' }, { lastDay: '2021-12-30' }, { monthly: 0 }, { monthly: 1.5 }, { monthly: NaN }, { bonus: -1 }, { leavePay: NaN }, { ordinaryDaily: -1 }, { start: '1950-01-01' }]) {
    assert.throws(() => estimateSeverance({ ...base, ...wrong }), RangeError, JSON.stringify(wrong));
  }
});

test('본문의 계산 예시가 계산기 결과와 같다', async () => {
  const html = await readFile(new URL('../public/severance/index.html', import.meta.url), 'utf8');
  const { averageDaily, days, severance, incomeTax, localTax, net } = estimateSeverance(base);
  const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });
  for (const text of [`${number.format(averageDaily)}원입니다`, `${number.format(days)}일이고`, `퇴직금은 ${number.format(severance)}원`, `퇴직소득세 ${number.format(incomeTax)}원`, `지방소득세 ${number.format(localTax)}원`, `빼면 ${number.format(net)}원`]) assert.ok(html.includes(text), text);
  assert.ok(severanceByYears(3_000_000, 5).net < severance);
});
