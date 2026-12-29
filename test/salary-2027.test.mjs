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
  assert.equal(withholdingTax(3_000_000, 2), 56_850);
  assert.equal(withholdingTax(3_020_000), 76_060);
  assert.equal(withholdingTax(2_800_000, 3, 1), 4_350);
  assert.equal(withholdingTax(2_270_000, 2, 1), 0);
  assert.equal(withholdingTax(10_000_000), 1_507_400);
  assert.equal(withholdingTax(11_000_000), 1_875_400);
  assert.equal(withholdingTax(14_000_000), 2_904_400);
  assert.equal(withholdingTax(28_000_000), 8_118_000);
  assert.equal(withholdingTax(10_000_000, 12), 930_840);
  assert.equal(withholdingTax(11_000_000, 99), 0);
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
  assert.equal(estimateMonthlySalary(3_000_000, { period: 'monthly', taxFree: 200_000, dependents: 3, children: 1 }).net, 2_715_370);
  assert.equal(estimateMonthlySalary(2_470_000, { period: 'monthly', taxFree: 200_000, dependents: 2, children: 1 }).incomeTax, 0);
  assert.equal(estimateMonthlySalary(36_000_000, { taxFree: 1 }).incomeTax, 73_060);
  assert.equal(estimateMonthlySalary(36_000_000, { taxFree: 1 }).pension, 149_950);
  assert.ok(estimateMonthlySalary(36_000_000, { taxFree: 0 }).net < estimateMonthlySalary(36_000_000).net);
  assert.equal(estimateMonthlySalary(200_000_000, { period: 'monthly', taxFree: 0 }).health, 4_715_790);
});

test('지원 범위와 입력 관계를 검사한다', () => {
  assert.throws(() => estimateMonthlySalary(11_999_999), RangeError);
  assert.throws(() => estimateMonthlySalary(999_999, { period: 'monthly' }), RangeError);
  assert.throws(() => estimateMonthlySalary(2_400_000_001), RangeError);
  assert.throws(() => estimateMonthlySalary(200_000_001, { period: 'monthly' }), RangeError);
  assert.throws(() => estimateMonthlySalary(3_000_000, { period: 'monthly', taxFree: 3_000_001 }), RangeError);
  assert.throws(() => estimateMonthlySalary(3_000_000, { period: 'monthly', dependents: 1, children: 1 }), RangeError);
});
