import { withholding2026 } from './withholding-2026.js';

const mealAllowance = 200_000;
const floor10Rate = (amount, numerator, denominator) => Math.floor(amount * numerator / (denominator * 10)) * 10;

export function withholdingTax(monthlyTaxablePay) {
  if (!Number.isFinite(monthlyTaxablePay) || monthlyTaxablePay < 0) throw new RangeError('월 과세급여가 올바르지 않습니다.');
  if (monthlyTaxablePay < 770_000) return 0;

  const row = withholding2026.find(([lower, upper]) => monthlyTaxablePay >= lower * 1000 && monthlyTaxablePay < upper * 1000);
  if (!row) throw new RangeError('간이세액표 범위를 벗어났습니다.');
  return row[2];
}

export function estimateMonthlySalary(annualSalary) {
  if (!Number.isInteger(annualSalary) || annualSalary < 20_000_000 || annualSalary > 100_000_000) {
    throw new RangeError('연봉은 2,000만원부터 1억원까지 입력하세요.');
  }

  const gross = Math.floor(annualSalary / 12);
  const taxablePay = gross - mealAllowance;
  const pensionBasis = Math.min(6_590_000, Math.max(410_000, Math.floor(taxablePay / 1000) * 1000));
  const pension = floor10Rate(pensionBasis, 5, 100);
  const health = floor10Rate(taxablePay, 3595, 100_000);
  const care = floor10Rate(health, 139, 1000);
  const employment = floor10Rate(taxablePay, 9, 1000);
  const incomeTax = withholdingTax(taxablePay);
  const localTax = floor10Rate(incomeTax, 1, 10);
  const net = gross - pension - health - care - employment - incomeTax - localTax;

  return { gross, pension, health, care, employment, incomeTax, localTax, net };
}

if (typeof document !== 'undefined') {
  const format = (amount) => `${new Intl.NumberFormat('ko-KR').format(amount)}원`;
  const form = document.querySelector('#salary-form');

  function renderResult(annualSalary) {
    const result = estimateMonthlySalary(annualSalary);
    document.querySelector('#salary-net').textContent = format(result.net);
    document.querySelector('#salary-gross').textContent = format(result.gross);
    document.querySelector('#salary-pension').textContent = format(result.pension);
    document.querySelector('#salary-health').textContent = format(result.health);
    document.querySelector('#salary-care').textContent = format(result.care);
    document.querySelector('#salary-employment').textContent = format(result.employment);
    document.querySelector('#salary-tax').textContent = format(result.incomeTax + result.localTax);
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const annualSalary = Number(new FormData(form).get('annual')) * 10_000;
    renderResult(annualSalary);
  });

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
  renderResult(40_000_000);
}
