import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { estimateBenefit, LIMITS, minimumDaily, PERIODS } from '../public/unemployment-benefit/unemployment-benefit.js';

const run = (values = {}) => estimateBenefit({ lastDay: '2027-03-31', monthly: 3_000_000, period: 'from5', ...values });

test('하한액은 최저임금의 80%, 2027년 상한액은 하한액의 103%다', () => {
  assert.deepEqual([minimumDaily(2026), LIMITS[2026].cap], [66_048, 68_100]);
  assert.deepEqual([minimumDaily(2027), LIMITS[2027].cap], [68_480, 70_534]);
  assert.equal(minimumDaily(2027, 4), 34_240);
  for (let tenth = 10; tenth <= 80; tenth += 1) {
    assert.equal(run({ monthly: 1, hours: Number(`${Math.floor(tenth / 10)}.${tenth % 10}`) }).daily, 856 * tenth, `${tenth / 10}시간`);
  }
});

test('평균임금과 통상임금 중 큰 금액의 60%에 상한과 하한을 적용한다', () => {
  assert.deepEqual([2_500_000, 3_000_000, 4_000_000].map((monthly) => run({ monthly })).map(({ base, daily, applied }) => [base, daily, applied]), [[57_416, 68_480, 'floor'], [68_899, 68_899, 'rate'], [91_866, 70_534, 'cap']]);
  // 고정급이 적으면 평균임금을 쓴다.
  assert.deepEqual([run({ monthly: 3_500_000, fixed: 2_000_000 })].map(({ wage, daily }) => [wage, daily]), [['평균임금', 70_000]]);
  assert.deepEqual([run()].map(({ wage, average, ordinary }) => [wage, average, ordinary]), [['통상임금', 100_000, 114_832]]);
  assert.equal(run({ monthly: 2_500_000, hours: 4 }).daily, 57_416);
  assert.equal(run({ monthly: 1_250_000, hours: 4 }).daily, 34_240);
  for (let monthly = 100_000; monthly <= 8_000_000; monthly += 9_973) for (const hours of [1, 4.5, 8]) for (const lastDay of ['2026-12-31', '2027-01-01']) {
    const { daily, floor, cap, base } = run({ monthly, hours, lastDay });
    assert.ok(daily >= floor && daily <= cap && (daily === base || daily === floor || daily === cap));
  }
});

test('마지막 근무일의 연도로 기준을 고른다', () => {
  assert.equal(run({ lastDay: '2026-12-31', monthly: 2_000_000 }).daily, 66_048);
  assert.equal(run({ lastDay: '2027-01-01', monthly: 2_000_000 }).daily, 68_480);
  assert.throws(() => run({ lastDay: '2025-12-31' }), /2026년이나 2027년/);
  assert.throws(() => run({ lastDay: '2028-01-01' }), /2026년이나 2027년/);
});

test('퇴직일 전 3개월의 날짜 수로 나눈다', () => {
  // 5월 30일까지 근무하면 퇴직일은 31일이고, 2월에는 31일이 없어 말일인 28일부터 센다.
  for (const [lastDay, days] of [['2027-03-31', 90], ['2026-12-31', 92], ['2027-02-28', 90], ['2027-05-30', 92], ['2027-06-14', 92]]) {
    assert.equal(run({ lastDay }).average, Math.floor(9_000_000 / days), lastDay);
  }
});

test('가입기간과 나이로 지급일수를 정한다', () => {
  const days = (senior) => Object.keys(PERIODS).map((period) => run({ period, senior }).days);
  assert.deepEqual(days(false), [120, 150, 180, 210, 240]);
  assert.deepEqual(days(true), [120, 180, 210, 240, 270]);
  assert.equal(run().total, 68_899 * 210);
});

test('잘못된 입력은 계산하지 않는다', () => {
  for (const values of [{ lastDay: '' }, { lastDay: '2027-02-30' }, { monthly: 0 }, { monthly: 1.5 }, { monthly: NaN }, { fixed: -1 }, { fixed: 1.5 }, { hours: 0 }, { hours: 8.1 }, { hours: 4.55 }, { hours: NaN }, { period: '' }, { period: 'toString' }]) {
    assert.throws(() => run(values), RangeError, JSON.stringify(values));
  }
});

test('본문 예시와 선택 항목이 계산기와 같다', async () => {
  const html = await readFile(new URL('../public/unemployment-benefit/index.html', import.meta.url), 'utf8');
  const won = (amount) => `${new Intl.NumberFormat('ko-KR').format(amount)}원`;
  for (const [key, [name]] of Object.entries(PERIODS)) assert.ok(html.includes(`<option value="${key}">${name}</option>`), name);
  for (const year of [2026, 2027]) assert.ok(html.includes(`${year}년</th><td>${won(minimumDaily(year))}</td><td>${won(LIMITS[year].cap)}</td>`), year);
  const [low, middle, high] = [2_500_000, 3_000_000, 4_000_000].map((monthly) => run({ monthly }));
  for (const text of [
    `하루 통상임금 ${won(low.ordinary)}의 60%는 ${won(low.base)}입니다. 하한액보다 적어 하루 ${won(low.daily)}`,
    `평균임금은 ${won(middle.average)}, 통상임금은 ${won(middle.ordinary)}입니다. 더 큰 통상임금의 60%인 하루 ${won(middle.daily)}`,
    `통상임금의 60%가 ${won(high.base)}이지만 상한액인 하루 ${won(high.daily)}`,
    `5년이면 210일 동안 모두 ${won(run().total)}, 2년이면 150일 동안 ${won(run({ period: 'from1' }).total)}`,
  ]) assert.ok(html.includes(text), text);
});
