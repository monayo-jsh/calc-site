export function ratio(part, whole) {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole === 0) return null;
  return part / whole * 100;
}

export function change(before, after) {
  if (!Number.isFinite(before) || !Number.isFinite(after) || before === 0) return null;
  return (after - before) / before * 100;
}

if (typeof document !== 'undefined') {
  const formatter = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });

  document.querySelector('#ratio-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const result = ratio(Number(data.get('part')), Number(data.get('whole')));
    document.querySelector('#ratio-result').textContent = result === null
      ? '전체는 0이 될 수 없습니다.'
      : `${formatter.format(result)}%`;
  });

  document.querySelector('#change-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const result = change(Number(data.get('before')), Number(data.get('after')));
    document.querySelector('#change-result').textContent = result === null
      ? '이전 값은 0이 될 수 없습니다.'
      : `${formatter.format(Math.abs(result))}% ${result > 0 ? '증가' : result < 0 ? '감소' : '변화 없음'}`;
  });
}
