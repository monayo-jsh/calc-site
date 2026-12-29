import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateMonthlySalary, withholdingTax } from '../public/salary-2027/salary.js';
import { withholding2026 } from '../public/salary-2027/withholding-2026.js';

test('공식 간이세액표 구간을 이어서 참조한다', () => {
  assert.equal(withholding2026.length, 646);
  for (let i = 1; i < withholding2026.length; i += 1) {
    assert.equal(withholding2026[i - 1][1], withholding2026[i][0]);
  }
  assert.equal(withholdingTax(3_000_000), 74_350);
  assert.equal(withholdingTax(3_020_000), 76_060);
});

test('2027년 상반기 기준 예상 실수령액을 계산한다', () => {
  assert.deepEqual(estimateMonthlySalary(36_000_000), {
    gross: 3_000_000,
    pension: 140_000,
    health: 100_660,
    care: 13_990,
    employment: 25_200,
    incomeTax: 56_800,
    localTax: 5_680,
    net: 2_657_670,
  });
  assert.equal(estimateMonthlySalary(20_000_000).net, 1_511_186);
  assert.equal(estimateMonthlySalary(50_000_000).net, 3_560_576);
  assert.equal(estimateMonthlySalary(100_000_000).pension, 329_500);
  assert.equal(estimateMonthlySalary(100_000_000).net, 6_512_223);
});

test('지원하는 연봉 범위 밖은 계산하지 않는다', () => {
  assert.throws(() => estimateMonthlySalary(19_990_000), RangeError);
  assert.throws(() => estimateMonthlySalary(100_010_000), RangeError);
});
