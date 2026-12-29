const DAY = 86_400_000;
const parse = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const time = Date.parse(`${value}T00:00:00Z`);
  return new Date(time).toISOString().startsWith(value) ? time : NaN;
};

/** 달을 더하거나 뺀 날짜. 그달에 없는 날이면 마지막 날로 맞춘다. */
function shiftMonths(time, months) {
  const date = new Date(time);
  const first = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months + 1, 0)).getUTCDate();
  return first + (Math.min(date.getUTCDate(), last) - 1) * DAY;
}

const serviceDeduction = (years) => {
  if (years <= 5) return years * 1_000_000;
  if (years <= 10) return 5_000_000 + (years - 5) * 2_000_000;
  if (years <= 20) return 15_000_000 + (years - 10) * 2_500_000;
  return 40_000_000 + (years - 20) * 3_000_000;
};

// [환산급여 하한, 공제액, 하한을 넘는 금액의 공제율(%)]
const convertedDeductions = [[300_000_000, 151_700_000, 35], [100_000_000, 61_700_000, 45], [70_000_000, 45_200_000, 55], [8_000_000, 8_000_000, 60]];
// [과세표준 상한, 세율(%), 누진공제액]
const taxBands = [
  [14_000_000, 6, 0], [50_000_000, 15, 1_260_000], [88_000_000, 24, 5_760_000], [150_000_000, 35, 15_440_000],
  [300_000_000, 38, 19_940_000], [500_000_000, 40, 25_940_000], [1_000_000_000, 42, 35_940_000], [Infinity, 45, 65_940_000],
];

/** 퇴직소득세. years는 1년이 안 되는 기간을 1년으로 올린 근속연수다. */
export function retirementTax(severance, years) {
  if (!Number.isSafeInteger(severance) || severance < 0 || !Number.isInteger(years) || years < 1) throw new RangeError('퇴직금과 근속연수가 올바르지 않습니다.');
  const converted = Math.floor(Math.max(0, severance - serviceDeduction(years)) * 12 / years);
  const [lower, fixed, rate] = convertedDeductions.find(([limit]) => converted > limit) ?? [0, converted, 0];
  const taxable = converted - fixed - Math.floor((converted - lower) * rate / 100);
  const [, taxRate, reduction] = taxBands.find(([upper]) => taxable <= upper);
  const incomeTax = Math.floor((taxable * taxRate / 100 - reduction) * years / 12 / 10) * 10;
  return { incomeTax, localTax: Math.floor(incomeTax / 100) * 10 };
}

/** 하루 평균임금(전 단위)과 재직일수로 구한 퇴직금. */
const payFor = (dailyJeon, days) => Math.floor(dailyJeon * 30 * days / 36_500);

export function estimateSeverance({ start, lastDay, monthly, bonus = 0, leavePay = 0, ordinaryDaily = 0 }) {
  const from = parse(start);
  // 퇴직일은 마지막으로 일한 날의 다음 날이다.
  const leave = parse(lastDay) + DAY;
  if (Number.isNaN(from) || Number.isNaN(leave)) throw new RangeError('입사일과 마지막 근무일을 입력하세요.');
  if (leave <= from) throw new RangeError('마지막 근무일은 입사일보다 빠를 수 없습니다.');
  if (leave > shiftMonths(from, 12 * 70)) throw new RangeError('재직 기간은 70년까지 계산할 수 있습니다.');
  if (!Number.isSafeInteger(monthly) || monthly < 1 || monthly > 200_000_000) throw new RangeError('월 급여는 1원부터 2억원까지 입력하세요.');
  for (const value of [bonus, leavePay]) if (!Number.isSafeInteger(value) || value < 0 || value > 2_400_000_000) throw new RangeError('상여금과 연차수당은 0원부터 24억원까지 입력하세요.');
  if (!Number.isSafeInteger(ordinaryDaily) || ordinaryDaily < 0 || ordinaryDaily > 10_000_000) throw new RangeError('1일 통상임금은 0원부터 1,000만원까지 입력하세요.');
  if (leave < shiftMonths(from, 12)) throw new RangeError('계속 일한 기간이 1년 미만이면 법정 퇴직금 대상이 아닙니다.');

  const days = (leave - from) / DAY;
  const periodDays = (leave - shiftMonths(leave, -3)) / DAY;
  const averageJeon = Math.ceil((monthly * 3 + (bonus + leavePay) / 4) * 100 / periodDays);
  const usesOrdinary = ordinaryDaily * 100 > averageJeon;
  const severance = payFor(usesOrdinary ? ordinaryDaily * 100 : averageJeon, days);
  let years = 1;
  while (shiftMonths(from, years * 12) < leave) years += 1;
  const { incomeTax, localTax } = retirementTax(severance, years);
  return { days, years, periodDays, averageDaily: averageJeon / 100, usesOrdinary, severance, incomeTax, localTax, net: severance - incomeTax - localTax };
}

/** 월 급여와 근속연수만으로 구한 비교표 값. 직전 3개월은 92일, 1년은 365일로 본다. */
export function severanceByYears(monthly, years) {
  const severance = payFor(Math.ceil(monthly * 300 / 92), years * 365);
  const { incomeTax, localTax } = retirementTax(severance, years);
  return { severance, tax: incomeTax + localTax, net: severance - incomeTax - localTax };
}

if (typeof document !== 'undefined') {
  const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });
  const won = (amount) => `${number.format(amount)}원`;
  const form = document.querySelector('#severance-form');
  const summary = document.querySelector('.salary-summary');
  const error = document.querySelector('#severance-error');
  const show = (id, text) => { document.querySelector(id).textContent = text; };
  const clear = () => { summary.hidden = true; error.hidden = true; };

  form.addEventListener('input', () => {
    clear();
    show('#monthly-preview', form.elements.monthly.value ? won(Number(form.elements.monthly.value)) : '식대 등 회사가 준 임금을 모두 더한 금액');
  });
  form.addEventListener('reset', () => queueMicrotask(() => {
    clear();
    show('#monthly-preview', '식대 등 회사가 준 임금을 모두 더한 금액');
  }));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = (name) => Number(form.elements[name].value || 0);
    try {
      const result = estimateSeverance({
        start: form.elements.start.value, lastDay: form.elements.lastDay.value, monthly: value('monthly'),
        bonus: value('bonus'), leavePay: value('leavePay'), ordinaryDaily: value('ordinaryDaily'),
      });
      show('#severance-net', won(result.net));
      show('#severance-gross', won(result.severance));
      show('#severance-tax', won(result.incomeTax));
      show('#severance-local-tax', won(result.localTax));
      show('#severance-daily', `${won(result.averageDaily)}${result.usesOrdinary ? ' (통상임금 적용)' : ''}`);
      show('#severance-days', `${number.format(result.days)}일`);
      show('#severance-years', `${result.years}년`);
      error.hidden = true;
      summary.hidden = false;
    } catch (cause) {
      summary.hidden = true;
      error.textContent = cause.message;
      error.hidden = false;
    }
  });

  document.querySelector('#severance-table-body').append(...[1, 2, 3, 5, 7, 10, 15, 20].map((years) => {
    const { severance, tax, net } = severanceByYears(3_000_000, years);
    const row = document.createElement('tr');
    const head = document.createElement('th');
    head.scope = 'row';
    head.textContent = `${years}년`;
    row.append(head, ...[severance, tax, net].map((amount) => Object.assign(document.createElement('td'), { textContent: won(amount) })));
    return row;
  }));
}
