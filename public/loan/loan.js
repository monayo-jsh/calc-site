export const METHODS = { annuity: '원리금균등', principal: '원금균등', graduated: '체증식', bullet: '만기일시' };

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

/**
 * 체증식에서 회차마다 내는 돈. 첫 회차는 31일치 이자이고 매달 같은 금액씩 늘려 만기에 다 갚는다.
 * 한국주택금융공사 상환표 두 건(3억원 연 4.6% 480개월, 2억원 연 4% 360개월)의 2회차 금액과 증가액에서 거꾸로 구한 규칙이다.
 * 두 표의 1회차는 첫 상환일까지의 51일치, 58일치 이자라 여기와 다르다.
 * 둘 다 1월 1일에 시작해 31일이 고정값인지는 확인하지 못했다.
 * 공사는 증가액의 원 미만을 버리지만, 여기서는 그 차이가 마지막 회차에 몰리지 않게 소수까지 쓴다.
 */
export function graduated(amount, rate, count) {
  const start = Math.floor(amount * Math.round(rate * 1000) * 31 / 36_500_000);
  const monthly = rate / 1200;
  let level = 0;
  let slope = 0;
  for (let turn = 1, value = 1; turn <= count; turn += 1) {
    value /= 1 + monthly;
    level += value;
    slope += value * (turn - 1);
  }
  return { start, step: (amount - start * level) / slope };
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
  const rising = method === 'graduated' && rate > 0 ? graduated(amount, rate, count) : null;
  if (method === 'graduated' && count < 120) throw new RangeError('체증식은 원금을 갚는 기간이 10년(120개월) 이상일 때 계산할 수 있습니다.');
  if (rising && rising.step <= 0) throw new RangeError('이 이자율과 기간에서는 체증식으로 계산할 수 없습니다.');
  const rows = [];
  let balance = amount;
  for (let month = 1; month <= months; month += 1) {
    const turn = month - resting;
    let interest = monthlyInterest(balance, rate);
    let principal = 0;
    if (turn === count) principal = balance;
    else if (rising && turn > 0) principal = Math.min(balance, Math.max(0, Math.floor(rising.start + rising.step * (turn - 1)) - interest));
    else if (turn > 0) principal = plan ? Math.min(plan.payment, balance - plan.balanceAfter(turn)) : Math.floor(amount / count);
    if (plan && turn > 0) interest = Math.max(0, plan.payment - principal);
    balance -= principal;
    rows.push({ month, payment: principal + interest, principal, interest, balance });
  }
  const totalInterest = rows.reduce((sum, row) => sum + row.interest, 0);
  return { rows, first: rows[method === 'bullet' ? 0 : grace].payment, last: rows.at(-1).payment, totalInterest, total: amount + totalInterest };
}

/** 같은 달에 시작한 여러 대출의 합계. 먼저 끝난 대출은 그 뒤 회차에서 0원으로 본다. */
export function sumLoans(results) {
  const rows = [];
  for (const result of results) for (const row of result.rows) {
    const sum = rows[row.month - 1] ??= { month: row.month, payment: 0, principal: 0, interest: 0, balance: 0 };
    for (const key of ['payment', 'principal', 'interest', 'balance']) sum[key] += row[key];
  }
  const add = (pick) => results.reduce((sum, result) => sum + pick(result), 0);
  const totalInterest = add((result) => result.totalInterest);
  const total = add((result) => result.total);
  const peak = rows.reduce((max, row) => (row.payment > max.payment ? row : max), { month: 0, payment: 0 });
  return { rows, first: rows[0]?.payment ?? 0, peak: { month: peak.month, payment: peak.payment }, amount: total - totalInterest, totalInterest, total };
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
  const fillSchedule = (id, rows) => document.querySelector(id).replaceChildren(...rows.map((row) => line(`${row.month}회`, [row.payment, row.principal, row.interest, row.balance].map((amount) => number.format(amount)))));
  let current = null;
  const clear = () => { summary.hidden = true; error.hidden = true; current = null; };

  form.addEventListener('input', () => {
    clear();
    preview();
    form.elements.grace.disabled = form.elements.method.value === 'bullet';
  });
  form.addEventListener('reset', () => {
    clear();
    document.querySelector('#loan-name').value = '';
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
      const name = { annuity: '매달 내는 돈', principal: '첫 달에 내는 돈', graduated: '첫 달에 내는 돈', bullet: '매달 내는 이자' }[method];
      show('#loan-first-label', resting ? `거치 기간 뒤 ${name}` : name);
      show('#loan-first', won(result.first));
      document.querySelector('#loan-grace-row').hidden = !resting;
      show('#loan-grace', won(result.rows[0].payment));
      show('#loan-last', won(result.last));
      show('#loan-interest', won(result.totalInterest));
      show('#loan-total', won(result.total));
      document.querySelector('#compare-body').replaceChildren(...Object.entries(METHODS).map(([key, label]) => {
        try {
          const { first, totalInterest } = loanSchedule({ ...loan, method: key });
          return line(label, [won(first), won(totalInterest)]);
        } catch {
          return line(label, ['계산 안 함', '계산 안 함']);
        }
      }));
      fillSchedule('#schedule-body', result.rows);
      current = { ...loan, method, result };
      summary.hidden = false;
    } catch (cause) {
      error.textContent = cause.message;
      error.hidden = false;
    }
  });

  const MAX_LOANS = 20;
  const loans = [];
  let added = 0;
  const card = document.querySelector('#loan-list-card');
  const nameInput = document.querySelector('#loan-name');
  const make = (tag, props, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
  const renderList = () => {
    card.hidden = loans.length === 0;
    error.hidden = true;
    const sum = sumLoans(loans.map(({ result }) => result));
    show('#list-count', `${loans.length}건`);
    show('#list-first', won(sum.first));
    show('#list-peak', `${sum.peak.month}회차 ${won(sum.peak.payment)}`);
    show('#list-amount', won(sum.amount));
    show('#list-interest', won(sum.totalInterest));
    show('#list-total', won(sum.total));
    fillSchedule('#list-schedule-body', sum.rows);
    document.querySelector('#loan-list').replaceChildren(...loans.map((loan) => {
      const remove = make('button', { type: 'button', className: 'loan-remove', textContent: '삭제' });
      remove.setAttribute('aria-label', `${loan.name} 삭제`);
      remove.addEventListener('click', () => {
        loans.splice(loans.indexOf(loan), 1);
        renderList();
        show('#loan-status', `목록에서 뺐습니다: ${loan.name}. ${loans.length}건 남았습니다.`);
        (loans.length ? card : form.elements.amount).focus();
      });
      const terms = [METHODS[loan.method], won(loan.amount), `연 ${loan.rate}%`, duration(loan.months), loan.grace && `거치 ${duration(loan.grace)}`].filter(Boolean).join(', ');
      return make('li', {},
        make('div', { className: 'loan-item-head' }, make('strong', { textContent: loan.name }), remove),
        make('p', { textContent: terms }),
        make('p', { className: 'loan-item-pay', textContent: `첫 달 ${won(loan.result.rows[0].payment)}, 총이자 ${won(loan.result.totalInterest)}` }));
    }));
  };
  const addLoan = () => {
    if (!current) return;
    if (loans.length >= MAX_LOANS) {
      error.textContent = `대출은 ${MAX_LOANS}건까지 담을 수 있습니다.`;
      error.hidden = false;
      return;
    }
    added += 1;
    const loan = { ...current, name: nameInput.value.trim() || `대출 ${added}` };
    loans.push(loan);
    form.reset();
    renderList();
    show('#loan-status', `담았습니다: ${loan.name}. 모두 ${loans.length}건입니다.`);
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: 'start' });
  };
  document.querySelector('#loan-add').addEventListener('click', addLoan);
  nameInput.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.isComposing && event.keyCode !== 229) addLoan(); });
  document.querySelector('#loan-clear').addEventListener('click', () => {
    loans.length = 0;
    added = 0;
    renderList();
    show('#loan-status', '담은 대출을 모두 지웠습니다.');
    form.elements.amount.focus();
  });

  document.querySelector('#rate-table-body').append(...[3, 3.5, 4, 4.5, 5, 6].map((rate) => {
    const { first, totalInterest } = loanSchedule({ amount: 100_000_000, rate, months: 360, method: 'annuity' });
    return line(`연 ${rate}%`, [won(first), won(totalInterest)]);
  }));
}
