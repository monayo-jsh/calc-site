import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { METHODS, duration, loanSchedule, sumLoans } from '../public/loan/loan.js';

const base = { amount: 100_000_000, rate: 4, months: 360, method: 'annuity' };
const run = (change) => loanSchedule({ ...base, ...change });

test('상환 방식별 금액이 공식과 같다', () => {
  assert.deepEqual([run().first, run().totalInterest], [477_415, 71_869_400]);
  assert.deepEqual([run({ rate: 12, months: 1 }).first, run({ rate: 12, months: 1 }).totalInterest], [101_000_000, 1_000_000]);
  const equal = run({ amount: 12_000_000, rate: 12, months: 12, method: 'principal' });
  assert.deepEqual([equal.first, equal.last, equal.totalInterest], [1_120_000, 1_010_000, 780_000]);
  const bullet = run({ amount: 12_000_000, rate: 12, months: 12, method: 'bullet' });
  assert.deepEqual([bullet.first, bullet.last, bullet.totalInterest], [120_000, 12_120_000, 1_440_000]);
});

test('모든 회차의 원금을 더하면 대출 금액이고 마지막 잔액은 0원이다', () => {
  for (const method of Object.keys(METHODS)) for (const rate of [0, 0.001, 3.65, 30]) for (const months of [1, 2, 7, 360, 600]) for (const amount of [100_000, 99_999_999, 10_000_000_000]) for (const grace of [0, months - 1]) {
    const { rows, total, totalInterest } = loanSchedule({ amount, rate, months, method, grace });
    const label = JSON.stringify({ method, rate, months, amount, grace });
    assert.equal(rows.length, months, label);
    assert.equal(rows.at(-1).balance, 0, label);
    assert.equal(rows.reduce((sum, row) => sum + row.principal, 0), amount, label);
    assert.equal(rows.reduce((sum, row) => sum + row.payment, 0), total, label);
    assert.ok(rows.every((row) => row.principal >= 0 && row.interest >= 0 && row.payment === row.principal + row.interest), label);
    if (rate === 0) assert.equal(totalInterest, 0, label);
  }
});

test('거치 기간에는 이자만 내고 만기일시는 거치 기간의 영향을 받지 않는다', () => {
  const { rows, first } = run({ grace: 60 });
  assert.ok(rows.slice(0, 60).every((row) => row.principal === 0 && row.payment === 333_333));
  assert.equal(rows[60].payment, first);
  assert.ok(rows[60].principal > 0);
  assert.deepEqual(run({ method: 'bullet', grace: 60 }), run({ method: 'bullet' }));
});

test('적은 금액도 마지막 달 전까지 매달 같은 돈을 낸다', () => {
  for (const [rate, months] of [[1, 240], [0.001, 60], [4, 600]]) {
    const { rows, first } = run({ amount: 100_000, rate, months });
    assert.ok(rows.slice(0, -1).every((row) => row.payment === first), `${rate}% ${months}개월`);
  }
});

test('여러 대출의 합계는 각 대출을 더한 값이고 먼저 끝난 대출은 빠진다', () => {
  const list = [run(), run({ amount: 20_000_000, rate: 5.5, months: 24, method: 'bullet' }), run({ amount: 30_000_000, rate: 6, months: 60, method: 'principal', grace: 12 })];
  const sum = sumLoans(list);
  assert.equal(sum.rows.length, 360);
  assert.equal(sum.amount, 150_000_000);
  assert.equal(sum.first, 477_415 + 91_666 + 150_000);
  for (const key of ['totalInterest', 'total']) assert.equal(sum[key], list.reduce((total, loan) => total + loan[key], 0), key);
  assert.equal(sum.rows.reduce((total, row) => total + row.payment, 0), sum.total);
  assert.equal(sum.rows[23].payment, list.reduce((total, loan) => total + loan.rows[23].payment, 0));
  assert.deepEqual(sum.peak, { month: 24, payment: sum.rows[23].payment });
  assert.deepEqual(sumLoans([run({ grace: 60 })]).peak, { month: 61, payment: 527_836 });
  assert.deepEqual(sum.rows[60], list[0].rows[60]);
  assert.equal(list[0].rows[0].payment, 477_415);
  assert.deepEqual(sumLoans([]), { rows: [], first: 0, peak: { month: 0, payment: 0 }, amount: 0, totalInterest: 0, total: 0 });
});

test('개월 수를 년과 개월로 적는다', () => {
  assert.deepEqual([0, 5, 12, 30, 360].map(duration), ['', '5개월', '1년', '2년 6개월', '30년']);
});

test('잘못된 입력을 거절한다', () => {
  for (const wrong of [{ amount: 99_999 }, { amount: 10_000_000_001 }, { amount: 1_000_000.5 }, { amount: NaN }, { rate: -1 }, { rate: 30.1 }, { rate: 3.1234 }, { rate: NaN }, { months: 0 }, { months: 601 }, { months: 1.5 }, { method: 'toString' }, { grace: 360 }, { grace: -1 }, { grace: 0.5 }]) assert.throws(() => run(wrong), RangeError, JSON.stringify(wrong));
});

test('본문의 예시가 계산기 결과와 같다', async () => {
  const html = await readFile(new URL('../public/loan/index.html', import.meta.url), 'utf8');
  const won = (amount) => `${new Intl.NumberFormat('ko-KR').format(amount)}원`;
  const now = run();
  const principal = run({ method: 'principal' });
  const bullet = run({ method: 'bullet' });
  const short = run({ months: 240 });
  const higher = run({ rate: 4.5 });
  const rested = run({ grace: 60 });
  for (const text of [
    `매달 ${won(now.first)}을 내고 총이자는 ${won(now.totalInterest)}`,
    `첫 달 ${won(principal.first)}에서 마지막 달 ${won(principal.last)}까지 줄고 총이자는 ${won(principal.totalInterest)}`,
    `매달 ${won(bullet.first)}을 내고 총이자는 ${won(bullet.totalInterest)}`,
    `${won(now.first)} 중 ${won(now.rows[0].interest)}이 이자이고 ${won(now.rows[0].principal)}만 원금`,
    `매달 ${won(short.first)}으로 ${won(short.first - now.first)}을 더 내지만, 총이자는 ${won(now.totalInterest - short.totalInterest)} 줄어`,
    `매달 ${won(higher.first - now.first)}을 더 내고, 총이자는 ${won(higher.totalInterest - now.totalInterest)} 늘어`,
    `이자 ${won(rested.rows[0].payment)}만 내지만 그 뒤에는 매달 ${won(rested.first)}을 내고, 총이자는 ${won(rested.totalInterest - now.totalInterest)} 늘어`,
  ]) assert.ok(html.includes(text), text);
});
