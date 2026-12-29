export function ratio(part, whole) {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole === 0) return null;
  return part / whole * 100;
}

/** 기준 값의 몇 퍼센트에 해당하는 값과, 그만큼 더하거나 뺀 값. */
export function portion(base, percent) {
  if (!Number.isFinite(base) || !Number.isFinite(percent)) return null;
  const value = base * percent / 100;
  return { value, added: base + value, removed: base - value };
}

export function change(before, after) {
  if (!Number.isFinite(before) || !Number.isFinite(after) || before <= 0) return null;
  return (after - before) / before * 100;
}

const formatter = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2, signDisplay: 'negative' });

/** 소수 계산 오차를 없앤 뒤 둘째 자리까지 반올림해 적는다. */
export const display = (value) => formatter.format(Number(value.toPrecision(15)));

if (typeof document !== 'undefined') {
  document.querySelector('#ratio-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const result = ratio(Number(data.get('part')), Number(data.get('whole')));
    document.querySelector('#ratio-result').textContent = result === null
      ? '전체는 0이 될 수 없습니다.'
      : `${display(result)}%`;
  });

  document.querySelector('#portion-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const { value, added, removed } = portion(Number(data.get('base')), Number(data.get('percent')));
    document.querySelector('#portion-result').textContent = `${display(value)} (더하면 ${display(added)}, 빼면 ${display(removed)})`;
  });

  document.querySelector('#change-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const result = change(Number(data.get('before')), Number(data.get('after')));
    document.querySelector('#change-result').textContent = result === null
      ? '이전 값이 0이거나 음수이면 증감률을 구할 수 없습니다.'
      : `${display(Math.abs(result))}% ${result > 0 ? '증가' : result < 0 ? '감소' : '변화 없음'}`;
  });
}
