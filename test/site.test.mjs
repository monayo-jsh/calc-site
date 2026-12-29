import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { estimateMonthlySalary } from '../public/salary/salary.js';

const origin = 'https://monayo.app';
const paths = ['/', '/percentage/', '/salary/', '/severance/', '/annual-leave/', '/loan/', '/privacy/'];

test('공개 페이지와 사이트맵 경로가 일치한다', async () => {
  const sitemap = await readFile(new URL('../public/sitemap.xml', import.meta.url), 'utf8');

  for (const path of paths) {
    const file = path === '/' ? '../public/index.html' : `../public${path}index.html`;
    const html = await readFile(new URL(file, import.meta.url), 'utf8');
    assert.match(html, new RegExp(`<link rel="canonical" href="${origin}${path}"`));
    assert.ok(sitemap.includes(`<loc>${origin}${path}</loc>`));
    assert.ok(html.includes('href="/styles.css"'));
  }
});

test('도구 목록과 계산기 리소스가 새 경로를 가리킨다', async () => {
  const home = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const calculator = await readFile(new URL('../public/percentage/index.html', import.meta.url), 'utf8');
  const salary = await readFile(new URL('../public/salary/index.html', import.meta.url), 'utf8');
  assert.ok(home.includes('href="/percentage/"'));
  assert.ok(home.includes('href="/salary/"'));
  assert.ok(home.includes('>퇴직금 계산기</a></h3>'));
  assert.ok(home.includes('>연차수당 계산기</a></h3>'));
  assert.ok(home.includes('>대출 이자 계산기</a></h3>'));
  assert.ok(home.indexOf('href="/salary/"') < home.indexOf('href="/percentage/"'));
  assert.ok(home.includes('>실수령액 계산기</a>'));
  assert.ok(calculator.includes('src="/percentage/percentage.js"'));
  assert.ok(calculator.includes('<nav class="site-nav" aria-label="도구 메뉴"><a href="/">도구 목록</a></nav>'));
  assert.ok(!calculator.includes('>tools.monayo.app</a>'));
  assert.ok(salary.includes('name="period" type="radio" value="annual" checked'));
});

test('메인의 연봉 예시가 계산기 결과와 같다', async () => {
  const home = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const won = (amount) => `${new Intl.NumberFormat('ko-KR').format(amount)}원`;
  const base = estimateMonthlySalary(36_000_000);
  for (const [name, amount] of Object.entries(base)) assert.ok(home.includes(`<td>${won(amount)}</td>`), name);
  const noTaxFree = estimateMonthlySalary(36_000_000, { taxFree: 0 }).net;
  const family = estimateMonthlySalary(36_000_000, { dependents: 3, children: 1 }).net;
  for (const amount of [noTaxFree, base.net - noTaxFree, family, family - base.net]) assert.ok(home.includes(won(amount)), won(amount));
});
