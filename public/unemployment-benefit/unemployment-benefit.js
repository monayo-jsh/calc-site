const DAY = 86_400_000;
const parse = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value) ? time : NaN;
};

/** 마지막 근무일의 연도별 기준. wage는 최저임금, cap은 하루 상한액이다. 2027년부터 상한액은 8시간 하한액의 103%다. */
export const LIMITS = {
  2026: { wage: 10_320, cap: 68_100 },
  2027: { wage: 10_700, cap: Math.floor(10_700 * 8 * 80 * 103 / 10_000) },
};

/** 고용보험 가입기간별 지급일수. [이름, 50세 미만, 50세 이상이거나 장애인] */
export const PERIODS = {
  under1: ['1년 미만', 120, 120],
  from1: ['1년 이상 3년 미만', 150, 180],
  from3: ['3년 이상 5년 미만', 180, 210],
  from5: ['5년 이상 10년 미만', 210, 240],
  from10: ['10년 이상', 240, 270],
};

/** 하루 하한액. 최저임금 × 하루 근무시간 × 80%. */
export const minimumDaily = (year, hours = 8) => Math.floor(LIMITS[year].wage * Math.round(hours * 10) * 8 / 100);

/** 퇴직일(마지막 근무일의 다음 날) 전 3개월의 날짜 수. */
function lastThreeMonths(lastDay) {
  const leave = new Date(lastDay + DAY);
  const year = leave.getUTCFullYear();
  const month = leave.getUTCMonth() - 3;
  const end = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return (leave.getTime() - Date.UTC(year, month, Math.min(leave.getUTCDate(), end))) / DAY;
}

/** 예상 구직급여. monthly는 퇴직 전 3개월의 평균 월급(세전), fixed는 그중 매달 고정으로 받는 금액, senior는 퇴직 당시 50세 이상이거나 장애인인지다. */
export function estimateBenefit({ lastDay, monthly, fixed = monthly, hours = 8, period, senior = false }) {
  const last = parse(lastDay);
  if (Number.isNaN(last)) throw new RangeError('마지막 근무일을 입력하세요.');
  const year = new Date(last).getUTCFullYear();
  if (!Object.hasOwn(LIMITS, year)) throw new RangeError('마지막 근무일이 2026년이나 2027년일 때 계산할 수 있습니다.');
  if (!Number.isSafeInteger(monthly) || monthly < 1 || monthly > 200_000_000) throw new RangeError('월급은 1원부터 2억원까지 입력하세요.');
  if (!Number.isSafeInteger(fixed) || fixed < 0 || fixed > 200_000_000) throw new RangeError('고정급은 0원부터 2억원까지 입력하세요.');
  if (!(hours >= 1 && hours <= 8) || Math.abs(hours * 10 - Math.round(hours * 10)) > 1e-9) throw new RangeError('하루 근무시간은 1시간부터 8시간까지 입력하세요.');
  if (!Object.hasOwn(PERIODS, period)) throw new RangeError('고용보험 가입기간을 고르세요.');

  const periodDays = lastThreeMonths(last);
  // 하루 통상임금은 월 고정급 ÷ (209 × 하루 근무시간 ÷ 8) × 하루 근무시간이라 근무시간이 약분된다.
  const average = Math.floor(monthly * 3 / periodDays);
  const ordinary = Math.floor(fixed * 8 / 209);
  const base = Math.max(Math.floor(monthly * 3 * 60 / (100 * periodDays)), Math.floor(fixed * 8 * 60 / (100 * 209)));
  const floor = minimumDaily(year, hours);
  const { cap } = LIMITS[year];
  const daily = Math.max(floor, Math.min(cap, base));
  const days = PERIODS[period][senior ? 2 : 1];
  return { year, average, ordinary, wage: ordinary > average ? '통상임금' : '평균임금', base, floor, cap, daily, days, total: daily * days, applied: base < floor ? 'floor' : base > cap ? 'cap' : 'rate' };
}

if (typeof document !== 'undefined') {
  const number = new Intl.NumberFormat('ko-KR');
  const won = (amount) => `${number.format(amount)}원`;
  const show = (id, text) => { document.querySelector(id).textContent = text; };
  const form = document.querySelector('#benefit-form');
  const summary = document.querySelector('#benefit-summary');
  const error = document.querySelector('#benefit-error');
  const hint = document.querySelector('#monthly-preview').textContent;
  const clear = () => { summary.hidden = true; error.hidden = true; };

  form.addEventListener('input', () => {
    clear();
    show('#monthly-preview', form.elements.monthly.value ? won(Number(form.elements.monthly.value)) : hint);
  });
  form.addEventListener('reset', () => { clear(); show('#monthly-preview', hint); });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clear();
    try {
      const { lastDay, monthly, fixed, hours, period, age } = form.elements;
      const result = estimateBenefit({ lastDay: lastDay.value, monthly: Number(monthly.value), fixed: fixed.value === '' ? undefined : Number(fixed.value), hours: Number(hours.value), period: period.value, senior: age.value === 'senior' });
      show('#benefit-daily', won(result.daily));
      show('#benefit-reason', {
        floor: `${result.wage}의 60%(${won(result.base)})가 하한액보다 적어 ${result.year}년 하한액을 적용했습니다.`,
        cap: `${result.wage}의 60%(${won(result.base)})가 상한액보다 많아 ${result.year}년 상한액을 적용했습니다.${result.year === 2027 ? ' 상한액의 끝자리는 바뀔 수 있습니다.' : ''}`,
        rate: `${result.wage}의 60%를 적용했습니다.`,
      }[result.applied]);
      show('#benefit-days', `${result.days}일`);
      show('#benefit-month', won(result.daily * 30));
      show('#benefit-total', won(result.total));
      show('#benefit-average', won(result.average));
      show('#benefit-ordinary', won(result.ordinary));
      summary.hidden = false;
    } catch (cause) {
      error.textContent = cause.message;
      error.hidden = false;
    }
  });

  document.querySelector('#days-table-body').append(...Object.values(PERIODS).map(([name, ...days]) => {
    const row = document.createElement('tr');
    row.append(Object.assign(document.createElement('th'), { scope: 'row', textContent: name }), ...days.map((count) => Object.assign(document.createElement('td'), { textContent: `${count}일` })));
    return row;
  }));
}
