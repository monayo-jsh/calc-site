import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { MINIMUM_WAGE, weeklyHolidayPay } from '../public/weekly-holiday-pay/weekly-holiday-pay.js';

const run = (hours, wage = MINIMUM_WAGE, extra = 0) => weeklyHolidayPay({ wage, minutes: hours * 60 + extra });

test('일주일 근무시간을 5로 나눈 시간만큼 준다', () => {
  assert.deepEqual([15, 20, 24, 32, 40].map((hours) => run(hours).holidayHours), [3, 4, 4.8, 6.4, 8]);
  assert.deepEqual([15, 20, 24, 40].map((hours) => run(hours, 10_000).pay), [30_000, 40_000, 48_000, 80_000]);
  assert.equal(run(40, 10_000).weekly, 480_000);
  assert.equal(run(40, 10_000).hourly, 12_000);
});

test('15시간부터 생기고 1분이라도 모자라면 없다', () => {
  assert.equal(run(15).eligible, true);
  const short = run(14, 10_000, 59);
  assert.deepEqual([short.eligible, short.pay, short.holidayHours, short.hourly], [false, 0, 0, 10_000]);
  assert.equal(short.weekly, Math.floor(10_000 * 899 / 60));
});

test('주휴수당과 주급은 원 미만을 버린다', () => {
  assert.equal(run(17, 10_703, 20).pay, Math.floor(10_703 * 1040 / 300));
  for (const wage of [1, 10_320, 10_703, 655_775, 999_999]) for (let minutes = 1; minutes <= 2400; minutes += 1) {
    const { pay, weekly, monthly } = weeklyHolidayPay({ wage, minutes });
    const work = BigInt(wage) * BigInt(minutes);
    const paid = work * (minutes >= 900 ? 6n : 5n);
    const exact = [minutes >= 900 ? work / 300n : 0n, paid / 300n, paid * 365n / 25_200n].map(Number);
    assert.deepEqual([pay, weekly, monthly], exact, `${wage}원 ${minutes}분`);
  }
});

test('범위를 벗어난 값은 계산하지 않는다', () => {
  assert.throws(() => run(40, 10_000, 1), /40시간으로 입력/);
  for (const value of [{ wage: 0, minutes: 900 }, { wage: 1.5, minutes: 900 }, { wage: NaN, minutes: 900 }, { wage: 1_000_001, minutes: 900 }, { wage: 10_000, minutes: 0 }, { wage: 10_000, minutes: 900.5 }, { wage: 10_000, minutes: NaN }]) {
    assert.throws(() => weeklyHolidayPay(value), RangeError, JSON.stringify(value));
  }
});

test('본문 예시가 계산기 결과와 같다', async () => {
  const html = await readFile(new URL('../public/weekly-holiday-pay/index.html', import.meta.url), 'utf8');
  const won = (amount) => `${new Intl.NumberFormat('ko-KR').format(amount)}원`;
  for (const text of [
    `2027년 최저임금은 ${won(MINIMUM_WAGE)}`, `시급 ${won(MINIMUM_WAGE)}으로 계산한`,
    `주휴수당은 ${won(run(20).pay)}, 주급은 ${won(run(20).weekly)}`,
    `${run(24).holidayHours}시간분인 ${won(run(24).pay)}`,
    '<strong>하루 8시간까지만</strong> 더해 입력하세요', `24시간으로 계산합니다. 주휴수당은 ${won(run(24).pay)}`,
    `${won(MINIMUM_WAGE)}에 1.2를 곱한 ${won(run(20).hourly)} 이상`,
    `최저임금 월급이 ${won(MINIMUM_WAGE * 209)}`,
  ]) assert.ok(html.includes(text), text);
  assert.ok(run(40).monthly < MINIMUM_WAGE * 209);
});
