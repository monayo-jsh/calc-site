export const METHODS = { annuity: '원리금균등', principal: '원금균등', bullet: '만기일시' };

/** 한 달 이자. 금리를 1000배 한 정수로 곱해 소수 오차 없이 원 미만을 버린다. */
const monthlyInterest = (balance, rate) => Math.floor(balance * Math.round(rate * 1000) / 1_200_000);

/** 원리금균등에서 매달 내는 돈과, 회차를 낸 뒤 남는 원금을 구하는 함수. */
function annuity(amount, rate, count) {
  const monthly = rate / 1200;
  const growth = Math.log1p(monthly);
  return {
    // 딱 떨어지는 금액이 소수 오차 때문에 1원 줄지 않도록 아주 작은 값을 더한 뒤 버린다.
    payment: Math.floor(amount * monthly / -Math.expm1(-count * growth) + 1e-4),
    balanceAfter: (paid) => Math.round(amount * Math.exp(paid * growth) * Math.expm1((count - paid) * growth) / Math.expm1(count * growth)),
  };
}

/** 대출 상환 일정. rate는 연 이자율(%), grace는 원금을 갚지 않고 이자만 내는 거치 기간(개월)이다. */
export function loanSchedule({ amount, rate, months, method, grace = 0 }) {
  if (!Number.isSafeInteger(amount) || amount < 100_000 || amount > 10_000_000_000) throw new RangeError('대출 금액은 10만원부터 100억원까지 입력하세요.');
  if (!Number.isFinite(rate) || rate < 0 || rate > 30 || Math.abs(rate * 1000 - Math.round(rate * 1000)) > 1e-6) throw new RangeError('연 이자율은 0%부터 30%까지 소수점 셋째 자리로 입력하세요.');
  if (!Number.isInteger(months) || months < 1 || months > 600) throw new RangeError('대출 기간은 1개월부터 600개월까지 입력하세요.');
  if (!Object.hasOwn(METHODS, method)) throw new RangeError('상환 방식을 선택하세요.');
  if (!Number.isInteger(grace) || grace < 0 || grace >= months) throw new RangeError('거치 기간은 대출 기간보다 짧아야 합니다.');

  const resting = method === 'bullet' ? months - 1 : grace;
  const count = months - resting;
  // 이자가 없으면 두 방식이 같으므로 원금을 똑같이 나눈다.
  const plan = method === 'annuity' && rate > 0 ? annuity(amount, rate, count) : null;
  const rows = [];
  let balance = amount;
  for (let month = 1; month <= months; month += 1) {
    const turn = month - resting;
    let interest = monthlyInterest(balance, rate);
    let principal = 0;
    if (turn === count) principal = balance;
    else if (turn > 0) principal = plan ? Math.min(plan.payment, balance - plan.balanceAfter(turn)) : Math.floor(amount / count);
    if (plan && turn > 0) interest = Math.max(0, plan.payment - principal);
    balance -= principal;
    rows.push({ month, payment: principal + interest, principal, interest, balance });
  }
  const totalInterest = rows.reduce((sum, row) => sum + row.interest, 0);
  return { rows, first: rows[method === 'bullet' ? 0 : grace].payment, last: rows.at(-1).payment, totalInterest, total: amount + totalInterest };
}

/** 개월 수를 "2년 6개월"처럼 적는다. */
export const duration = (months) => [Math.floor(months / 12) && `${Math.floor(months / 12)}년`, months % 12 && `${months % 12}개월`].filter(Boolean).join(' ');

if (typeof document !== 'undefined') {
  const number = new Intl.NumberFormat('ko-KR');
  const won = (amount) => `${number.format(amount)}원`;
  const form = document.querySelector('#loan-form');
  const summary = document.querySelector('#loan-summary');
  const error = document.querySelector('#loan-error');
  const show = (id, text) => { document.querySelector(id).textContent = text; };
  const line = (head, cells) => {
    const row = document.createElement('tr');
    row.append(Object.assign(document.createElement('th'), { scope: 'row', textContent: head }), ...cells.map((textContent) => Object.assign(document.createElement('td'), { textContent })));
    return row;
  };
  const hints = Object.fromEntries(['amount', 'months'].map((name) => [name, document.querySelector(`#${name}-preview`).textContent]));
  const preview = () => {
    const { amount, months } = form.elements;
    show('#amount-preview', amount.value ? won(Number(amount.value)) : hints.amount);
    show('#months-preview', duration(Math.floor(Number(months.value))) || hints.months);
  };
  const clear = () => { summary.hidden = true; error.hidden = true; };

  form.addEventListener('input', () => {
    clear();
    preview();
    form.elements.grace.disabled = form.elements.method.value === 'bullet';
  });
  form.addEventListener('reset', () => {
    clear();
    form.elements.grace.disabled = false;
    for (const [name, hint] of Object.entries(hints)) show(`#${name}-preview`, hint);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clear();
    const value = (name) => Number(form.elements[name].value || 0);
    const method = form.elements.method.value;
    const loan = { amount: value('amount'), rate: value('rate'), months: value('months'), grace: method === 'bullet' ? 0 : value('grace') };
    try {
      const result = loanSchedule({ ...loan, method });
      const resting = method !== 'bullet' && loan.grace > 0;
      const name = { annuity: '매달 내는 돈', principal: '첫 달에 내는 돈', bullet: '매달 내는 이자' }[method];
      show('#loan-first-label', resting ? `거치 기간 뒤 ${name}` : name);
      show('#loan-first', won(result.first));
      document.querySelector('#loan-grace-row').hidden = !resting;
      show('#loan-grace', won(result.rows[0].payment));
      show('#loan-last', won(result.last));
      show('#loan-interest', won(result.totalInterest));
      show('#loan-total', won(result.total));
      document.querySelector('#compare-body').replaceChildren(...Object.entries(METHODS).map(([key, label]) => {
        const { first, totalInterest } = loanSchedule({ ...loan, method: key });
        return line(label, [won(first), won(totalInterest)]);
      }));
      document.querySelector('#schedule-body').replaceChildren(...result.rows.map((row) => line(`${row.month}회`, [row.payment, row.principal, row.interest, row.balance].map((amount) => number.format(amount)))));
      summary.hidden = false;
    } catch (cause) {
      error.textContent = cause.message;
      error.hidden = false;
    }
  });

  document.querySelector('#rate-table-body').append(...[3, 3.5, 4, 4.5, 5, 6].map((rate) => {
    const { first, totalInterest } = loanSchedule({ amount: 100_000_000, rate, months: 360, method: 'annuity' });
    return line(`연 ${rate}%`, [won(first), won(totalInterest)]);
  }));
}
