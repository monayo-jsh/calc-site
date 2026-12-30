import { withholding2026 } from './withholding-2026.js';

const floor10Rate = (amount, numerator, denominator) => Math.floor(amount * numerator / (denominator * 10)) * 10;
const taxAtTenMillion = [1_507_400, 1_431_570, 1_200_840, 1_170_840, 1_140_840, 1_110_840, 1_080_840, 1_050_840, 1_020_840, 990_840, 960_840];
const highIncomeBands = [
  [14_000_000, 10_000_000, 25_000, 3430],
  [28_000_000, 14_000_000, 1_397_000, 3724],
  [30_000_000, 28_000_000, 6_610_600, 3920],
  [45_000_000, 30_000_000, 7_394_600, 4000],
  [87_000_000, 45_000_000, 13_394_600, 4200],
  [Infinity, 87_000_000, 31_034_600, 4500],
];

function familyTax(values, dependents) {
  if (dependents <= 11) return values[dependents - 1];
  return values[10] - (values[9] - values[10]) * (dependents - 11);
}

function validateFamily(dependents, children) {
  if (!Number.isInteger(dependents) || dependents < 1 || dependents > 99) throw new RangeError('부양가족수는 1명부터 99명까지 입력하세요.');
  if (!Number.isInteger(children) || children < 0 || children > dependents - 1) throw new RangeError('자녀수는 본인을 제외한 부양가족수 이하여야 합니다.');
}

export function withholdingTax(monthlyTaxablePay, dependents = 1, children = 0) {
  if (!Number.isSafeInteger(monthlyTaxablePay) || monthlyTaxablePay < 0) throw new RangeError('월 과세급여가 올바르지 않습니다.');
  validateFamily(dependents, children);

  let tax = 0;
  if (monthlyTaxablePay >= 10_000_000) {
    tax = familyTax(taxAtTenMillion, dependents);
    if (monthlyTaxablePay > 10_000_000) {
      const [upper, lower, fixed, rate] = highIncomeBands.find(([upper]) => monthlyTaxablePay <= upper);
      tax += fixed + floor10Rate(monthlyTaxablePay - lower, rate, 10_000);
    }
  } else if (monthlyTaxablePay >= 770_000) {
    const row = withholding2026.find(([lower, upper]) => monthlyTaxablePay >= lower * 1000 && monthlyTaxablePay < upper * 1000);
    if (!row) throw new RangeError('간이세액표 범위를 벗어났습니다.');
    tax = familyTax(row.slice(2), dependents);
  }

  const childCredit = children === 0 ? 0 : children === 1 ? 20_830 : 45_830 + (children - 2) * 33_330;
  const adjustedTax = Math.max(0, tax - childCredit);
  return adjustedTax < 1000 ? 0 : adjustedTax;
}

export function estimateMonthlySalary(amount, options = {}) {
  const { period = 'annual', taxFree = period === 'annual' ? 2_400_000 : 200_000, dependents = 1, children = 0 } = options;
  const minAmount = period === 'annual' ? 12_000_000 : 1_000_000;
  const maxAmount = period === 'annual' ? 2_400_000_000 : 200_000_000;
  if (!['annual', 'monthly'].includes(period)) throw new RangeError('급여 기준을 선택하세요.');
  if (!Number.isSafeInteger(amount) || amount < minAmount || amount > maxAmount) throw new RangeError('급여 금액이 지원 범위를 벗어났습니다.');
  if (!Number.isSafeInteger(taxFree) || taxFree < 0 || taxFree > amount) throw new RangeError('비과세액은 급여 이하로 입력하세요.');
  validateFamily(dependents, children);

  const divisor = period === 'annual' ? 12 : 1;
  const gross = Math.floor(amount / divisor);
  const taxablePay = Math.floor((amount - taxFree) / divisor);
  const pensionBasis = Math.min(6_590_000, Math.max(410_000, Math.floor(taxablePay / 1000) * 1000));
  const pension = floor10Rate(pensionBasis, 5, 100);
  const health = Math.min(4_715_790, Math.max(10_080, floor10Rate(taxablePay, 3595, 100_000)));
  const care = floor10Rate(health, 139, 1000);
  const employment = floor10Rate(taxablePay, 10, 1000);
  const incomeTax = withholdingTax(taxablePay, dependents, children);
  const localTax = floor10Rate(incomeTax, 1, 10);
  const net = gross - pension - health - care - employment - incomeTax - localTax;

  return { gross, pension, health, care, employment, incomeTax, localTax, net };
}

if (typeof document !== 'undefined') {
  const format = (amount) => `${new Intl.NumberFormat('ko-KR').format(amount)}원`;
  const formatKoreanAmount = (amount) => {
    if (!Number.isSafeInteger(amount) || amount < 0) return '';
    if (amount === 0) return '0원';
    const billions = Math.floor(amount / 100_000_000);
    const tenThousands = Math.floor(amount % 100_000_000 / 10_000);
    const remainder = amount % 10_000;
    const parts = [];
    if (billions) parts.push(`${new Intl.NumberFormat('ko-KR').format(billions)}억`);
    if (tenThousands) parts.push(`${new Intl.NumberFormat('ko-KR').format(tenThousands)}만`);
    if (remainder) parts.push(new Intl.NumberFormat('ko-KR').format(remainder));
    return `${parts.join(' ')}원`;
  };
  const form = document.querySelector('#salary-form');
  const amountInput = form.elements.amount;
  const taxFreeInput = form.elements.taxFree;
  const summary = document.querySelector('.salary-summary');
  const error = document.querySelector('#salary-error');

  function updatePreview() {
    const amount = Number(amountInput.value);
    const taxFree = Number(taxFreeInput.value);
    document.querySelector('#amount-preview').textContent = amountInput.value ? `${format(amount)} · ${formatKoreanAmount(amount)}` : form.elements.period.value === 'annual' ? '연봉 1,200만원~24억원' : '월급 100만원~2억원';
    document.querySelector('#tax-free-preview').textContent = taxFreeInput.value ? `${format(taxFree)} · ${formatKoreanAmount(taxFree)}` : '';
  }

  function updatePeriod() {
    const annual = form.elements.period.value === 'annual';
    document.querySelector('#amount-label').textContent = annual ? '연봉 (원)' : '월급 (원)';
    document.querySelector('#tax-free-label').textContent = annual ? '연 비과세액 (원)' : '월 비과세액 (원)';
    amountInput.max = annual ? '2400000000' : '200000000';
    amountInput.min = annual ? '12000000' : '1000000';
    amountInput.placeholder = annual ? '예: 36000000' : '예: 3000000';
    taxFreeInput.value = annual ? '2400000' : '200000';
    updatePreview();
  }

  function renderResult(result) {
    const fields = {
      '#salary-net': result.net,
      '#salary-gross': result.gross,
      '#salary-pension': result.pension,
      '#salary-health': result.health,
      '#salary-care': result.care,
      '#salary-employment': result.employment,
      '#salary-income-tax': result.incomeTax,
      '#salary-local-tax': result.localTax,
    };
    for (const [selector, value] of Object.entries(fields)) document.querySelector(selector).textContent = format(value);
    summary.hidden = false;
  }

  form.addEventListener('input', () => {
    summary.hidden = true;
    error.hidden = true;
    updatePreview();
  });
  for (const radio of form.elements.period) radio.addEventListener('change', updatePeriod);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    try {
      const result = estimateMonthlySalary(Number(amountInput.value), {
        period: form.elements.period.value,
        taxFree: Number(taxFreeInput.value),
        dependents: Number(form.elements.dependents.value),
        children: Number(form.elements.children.value),
      });
      error.hidden = true;
      renderResult(result);
    } catch (cause) {
      summary.hidden = true;
      error.textContent = cause.message;
      error.hidden = false;
    }
  });
  form.addEventListener('reset', () => queueMicrotask(() => {
    summary.hidden = true;
    error.hidden = true;
    updatePeriod();
  }));

  const tableBody = document.querySelector('#salary-table-body');
  for (let salary = 2000; salary <= 10000; salary += 500) {
    const row = document.createElement('tr');
    const annualCell = document.createElement('th');
    const netCell = document.createElement('td');
    annualCell.scope = 'row';
    annualCell.textContent = `${new Intl.NumberFormat('ko-KR').format(salary)}만원`;
    netCell.textContent = format(estimateMonthlySalary(salary * 10_000).net);
    row.append(annualCell, netCell);
    tableBody.append(row);
  }
  updatePreview();
}
