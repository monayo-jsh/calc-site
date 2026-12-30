import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { estimateMonthlySalary } from '../public/salary/salary.js';

const origin = 'https://monayo.app';
const paths = ['/', '/percentage/', '/salary/', '/severance/', '/unemployment-benefit/', '/annual-leave/', '/weekly-holiday-pay/', '/loan/', '/about/', '/privacy/'];

test('공개 페이지와 사이트맵 경로가 일치한다', async () => {
  const sitemap = await readFile(new URL('../public/sitemap.xml', import.meta.url), 'utf8');

  for (const path of paths) {
    const file = path === '/' ? '../public/index.html' : `../public${path}index.html`;
    const html = await readFile(new URL(file, import.meta.url), 'utf8');
    assert.match(html, new RegExp(`<link rel="canonical" href="${origin}${path}"`));
    assert.ok(sitemap.includes(`<loc>${origin}${path}</loc>`));
    assert.ok(html.includes('href="/styles.css"'));

    const title = html.match(/<title>(.*?)<\/title>/)[1];
    const description = html.match(/<meta name="description" content="([^"]*)"/)[1];
    assert.ok(description.length <= 80, `${path} 설명이 ${description.length}자`); // 네이버 권장 길이
    for (const [name, value] of Object.entries({ title, description, url: `${origin}${path}` })) {
      assert.ok(html.includes(`<meta property="og:${name}" content="${value}">`), `${path} og:${name}`);
    }
    const image = html.match(/<meta property="og:image" content="https:\/\/monayo\.app(\/og\/[a-z-]+\.png)">/)[1];
    const png = await readFile(new URL(`../public${image}`, import.meta.url));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], `${path} ${image}`);
  }
});

test('도구 목록과 계산기 리소스가 새 경로를 가리킨다', async () => {
  const home = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const calculator = await readFile(new URL('../public/percentage/index.html', import.meta.url), 'utf8');
  const salary = await readFile(new URL('../public/salary/index.html', import.meta.url), 'utf8');
  assert.ok(home.includes('href="/percentage/"'));
  assert.ok(home.includes('href="/salary/"'));
  assert.ok(home.includes('>퇴직금 계산기</a></h3>'));
  assert.ok(home.includes('>실업급여 계산기</a></h3>'));
  assert.ok(home.includes('>연차수당 계산기</a></h3>'));
  assert.ok(home.includes('>주휴수당 계산기</a></h3>'));
  assert.ok(home.includes('>대출 이자 계산기</a></h3>'));
  assert.ok(home.indexOf('href="/salary/"') < home.indexOf('href="/percentage/"'));
  assert.ok(home.includes('>실수령액 계산기</a>'));
  assert.ok(calculator.includes('src="/percentage/percentage.js"'));
  assert.ok(!calculator.includes('>tools.monayo.app</a>'));
  assert.ok(salary.includes('name="period" type="radio" value="annual" checked'));
});

test('모든 페이지가 같은 메뉴와 아래쪽 링크를 쓰고 현재 페이지를 표시한다', async () => {
  const parts = await Promise.all(paths.map(async (path) => {
    const html = await readFile(new URL(`../public${path}index.html`, import.meta.url), 'utf8');
    const block = `${html.match(/<nav class="site-nav"[\s\S]*?<\/nav>/)[0]}${html.match(/<footer[\s\S]*?<\/footer>/)[0]}`;
    assert.deepEqual([...block.matchAll(/href="([^"]+)" aria-current="page"/g)].map(([, href]) => href), [path]);
    return block.replace(' aria-current="page"', '');
  }));
  assert.equal(new Set(parts).size, 1);
  assert.deepEqual([...parts[0].split('</nav>')[0].matchAll(/href="([^"]+)"/g)].map(([, href]) => href), ['/', '/salary/', '/loan/', '/severance/', '/unemployment-benefit/', '/annual-leave/', '/weekly-holiday-pay/', '/percentage/']);
  for (const path of paths) assert.ok(parts[0].includes(`href="${path}"`), path);
});

test('실수령액 본문의 예시가 계산기 결과와 같다', async () => {
  const html = await readFile(new URL('../public/salary/index.html', import.meta.url), 'utf8');
  const won = (amount) => `${new Intl.NumberFormat('ko-KR').format(amount)}원`;
  const now = estimateMonthlySalary(50_000_000);
  const before = estimateMonthlySalary(45_000_000);
  const insurance = now.pension + now.health + now.care + now.employment;
  for (const text of [
    `월 세전 급여 ${won(now.gross)}에서 ${won(now.gross - now.net)}을 떼고 ${won(now.net)}을 받습니다`,
    `4대 보험료 ${won(insurance)}`, `국민연금 ${won(now.pension)}, 건강보험 ${won(now.health)}, 장기요양보험 ${won(now.care)}, 고용보험 ${won(now.employment)}`,
    `세금 ${won(now.incomeTax + now.localTax)}`, `근로소득세 ${won(now.incomeTax)}, 지방소득세 ${won(now.localTax)}`,
    `${won(now.gross - before.gross)} 늘지만 실수령액은 ${won(now.net - before.net)} 늘어납니다`,
    `퇴직금을 포함해 5,200만원이면 13으로 나눈 ${52_000_000 / 13 / 10_000}만원이 월 급여`,
    ...[[30_000_000, '3,000만원은'], [50_000_000, '5,000만원은'], [100_000_000, '1억원은']].map(([pay, name]) => {
      const { gross, net } = estimateMonthlySalary(pay);
      return `${name} 약 ${(net / gross * 100).toFixed(1)}%`;
    }),
  ]) assert.ok(html.includes(text), text);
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

test('개인정보 안내에 구글 필수 문구와 쓰는 서비스, 문의처가 있다', async () => {
  const html = await readFile(new URL('../public/privacy/index.html', import.meta.url), 'utf8');
  for (const text of ['제3자 공급업체가 쿠키를 사용해 이전 방문 기록을 바탕으로 광고를 표시', 'Google과 파트너는 이 사이트 및 다른 사이트 방문 정보를 광고 제공에 사용', 'https://adssettings.google.com/', 'https://www.aboutads.info/choices/', 'https://policies.google.com/technologies/partner-sites', 'Cloudflare Web Analytics', 'mailto:monayo.app@gmail.com']) assert.ok(html.includes(text), text);
});
