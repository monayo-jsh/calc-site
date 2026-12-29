const DAY = 86_400_000;
const MONTHLY_HOURS = 209;
const parse = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value) ? time : NaN;
};
const format = (time) => new Date(time).toISOString().slice(0, 10);

/** 입사일부터 months개월을 채운 다음 날. 그달에 같은 날짜가 없으면 말일까지 채운 것으로 보아 다음 달 1일이다. */
function completedOn(start, months) {
  const date = new Date(start);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return date.getUTCDate() > last ? Date.UTC(year, month + 1, 1) : Date.UTC(year, month, date.getUTCDate());
}

/** 근속연수를 채웠을 때 생기는 연차 일수. */
export function yearlyLeave(years) {
  if (!Number.isInteger(years) || years < 1) throw new RangeError('근속연수는 1년 이상이어야 합니다.');
  return Math.min(25, 15 + Math.floor((years - 1) / 2));
}

/** 입사일 기준으로 가장 최근에 생긴 연차. asOf는 오늘이나 마지막 근무일이며 그날까지 재직한 것으로 본다. */
export function leaveBalance({ start, asOf }) {
  const from = parse(start);
  const to = parse(asOf);
  if (Number.isNaN(from) || Number.isNaN(to)) throw new RangeError('입사일과 기준일을 입력하세요.');
  if (to < from) throw new RangeError('기준일은 입사일보다 빠를 수 없습니다.');
  if (to >= completedOn(from, 12 * 70)) throw new RangeError('재직 기간은 70년까지 계산할 수 있습니다.');
  let months = 0;
  while (completedOn(from, months + 1) <= to) months += 1;
  const years = Math.floor(months / 12);
  return {
    years,
    months: months % 12,
    days: years ? yearlyLeave(years) : months,
    firstYearDays: years === 1 ? 11 : 0,
    expires: format(completedOn(from, (years + 1) * 12) - DAY),
  };
}

/** 미사용 연차수당(세전). 하루는 8시간이므로 일수는 1시간인 0.125일 단위로 받는다. */
export function estimateLeavePay({ monthly, days }) {
  if (!Number.isSafeInteger(monthly) || monthly < 1 || monthly > 200_000_000) throw new RangeError('월 통상임금은 1원부터 2억원까지 입력하세요.');
  const hours = days * 8;
  if (!Number.isInteger(hours) || hours < 1 || days > 100) throw new RangeError('남은 연차는 0.125일(1시간) 단위로 100일까지 입력하세요.');
  return { hourly: monthly / MONTHLY_HOURS, daily: monthly * 8 / MONTHLY_HOURS, pay: Math.floor(monthly * hours / MONTHLY_HOURS) };
}

if (typeof document !== 'undefined') {
  const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });
  const won = (amount) => `${number.format(amount)}원`;
  const show = (id, text) => { document.querySelector(id).textContent = text; };
  const connect = (name, calculate) => {
    const form = document.querySelector(`#${name}-form`);
    const summary = document.querySelector(`#${name}-summary`);
    const error = document.querySelector(`#${name}-error`);
    const clear = () => { summary.hidden = true; error.hidden = true; };
    form.addEventListener('input', clear);
    form.addEventListener('reset', clear);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      clear();
      try {
        calculate(form.elements);
        summary.hidden = false;
      } catch (cause) {
        error.textContent = cause.message;
        error.hidden = false;
      }
    });
    return form;
  };

  const payForm = connect('pay', ({ monthly, days }) => {
    const result = estimateLeavePay({ monthly: Number(monthly.value), days: Number(days.value) });
    show('#pay-total', won(result.pay));
    show('#pay-daily', won(result.daily));
    show('#pay-hourly', won(result.hourly));
  });
  const hint = document.querySelector('#monthly-preview').textContent;
  payForm.addEventListener('input', () => show('#monthly-preview', payForm.elements.monthly.value ? won(Number(payForm.elements.monthly.value)) : hint));
  payForm.addEventListener('reset', () => show('#monthly-preview', hint));

  connect('days', ({ start, asOf }) => {
    const result = leaveBalance({ start: start.value, asOf: asOf.value });
    show('#days-total', `${result.days}일`);
    show('#days-service', result.years ? `${result.years}년 ${result.months}개월` : `${result.months}개월`);
    show('#days-expires', result.expires.replaceAll('-', '. '));
    document.querySelector('#days-expires-row').hidden = !result.days;
    document.querySelector('#days-first-row').hidden = !result.firstYearDays;
    show('#days-first', `최대 ${result.firstYearDays}일`);
  });

  document.querySelector('#leave-table-body').append(...[1, 3, 5, 10, 15, 21].map((years) => {
    const days = yearlyLeave(years);
    const row = document.createElement('tr');
    const head = Object.assign(document.createElement('th'), { scope: 'row', textContent: `${years}년` });
    row.append(head, ...[`${days}일`, won(estimateLeavePay({ monthly: 3_000_000, days }).pay)].map((textContent) => Object.assign(document.createElement('td'), { textContent })));
    return row;
  }));
}
