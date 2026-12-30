/** 2027년 1월 1일부터 적용하는 최저임금(시간급). 해마다 고시를 확인해 고친다. */
export const MINIMUM_WAGE = 10_700;

/** 일주일 주휴수당(세전). minutes는 휴게시간과 하루 8시간을 넘는 시간을 뺀 1주 소정근로시간(분)이며 주 5일 이하 근무를 가정한다. */
export function weeklyHolidayPay({ wage, minutes }) {
  if (!Number.isSafeInteger(wage) || wage < 1 || wage > 1_000_000) throw new RangeError('시급은 1원부터 100만원까지 입력하세요.');
  if (!Number.isInteger(minutes) || minutes < 1) throw new RangeError('일주일에 일하기로 한 시간을 입력하세요.');
  if (minutes > 40 * 60) throw new RangeError('40시간을 넘는 시간은 연장근로라 주휴수당에 넣지 않습니다. 40시간으로 입력하세요.');
  const eligible = minutes >= 15 * 60;
  // 주휴는 1주 소정근로시간의 5분의 1이다. 끝자리 오차가 없게 정수로 곱하고 한 번만 나눈다.
  const weekly = wage * minutes * (eligible ? 6 : 5);
  return {
    eligible,
    holidayHours: eligible ? minutes / 300 : 0,
    pay: eligible ? Math.floor(wage * minutes / 300) : 0,
    weekly: Math.floor(weekly / 300),
    monthly: Math.floor(weekly * 365 / (300 * 7 * 12)),
    hourly: wage * (eligible ? 6 : 5) / 5,
  };
}

if (typeof document !== 'undefined') {
  const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });
  const won = (amount) => `${number.format(amount)}원`;
  const show = (id, text) => { document.querySelector(id).textContent = text; };
  const form = document.querySelector('#holiday-form');
  const summary = document.querySelector('#holiday-summary');
  const error = document.querySelector('#holiday-error');
  const notice = document.querySelector('#holiday-notice');
  const hint = document.querySelector('#wage-preview').textContent;
  const clear = () => { summary.hidden = true; error.hidden = true; };

  form.addEventListener('input', () => {
    clear();
    show('#wage-preview', form.elements.wage.value ? won(Number(form.elements.wage.value)) : hint);
  });
  form.addEventListener('reset', () => { clear(); show('#wage-preview', hint); });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clear();
    try {
      const wage = Number(form.elements.wage.value);
      const result = weeklyHolidayPay({ wage, minutes: Number(form.elements.hours.value) * 60 + Number(form.elements.minutes.value) });
      show('#holiday-pay', won(result.pay));
      show('#holiday-hours', `${number.format(result.holidayHours)}시간`);
      show('#holiday-weekly', won(result.weekly));
      show('#holiday-monthly', won(result.monthly));
      show('#holiday-hourly', won(result.hourly));
      const notes = [];
      if (!result.eligible) notes.push('일주일에 일하기로 한 시간이 15시간보다 짧으면 주휴수당이 생기지 않습니다.');
      if (wage < MINIMUM_WAGE) notes.push(`입력한 시급이 2027년 최저임금 ${won(MINIMUM_WAGE)}보다 적습니다.`);
      notice.textContent = notes.join(' ');
      notice.hidden = notes.length === 0;
      summary.hidden = false;
    } catch (cause) {
      error.textContent = cause.message;
      error.hidden = false;
    }
  });

  document.querySelector('#holiday-table-body').append(...[15, 20, 25, 30, 35, 40].map((hours) => {
    const { pay, weekly } = weeklyHolidayPay({ wage: MINIMUM_WAGE, minutes: hours * 60 });
    const row = document.createElement('tr');
    const head = Object.assign(document.createElement('th'), { scope: 'row', textContent: `${hours}시간` });
    row.append(head, ...[won(pay), won(weekly)].map((textContent) => Object.assign(document.createElement('td'), { textContent })));
    return row;
  }));
}
