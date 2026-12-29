# tools.monayo.app

Cloudflare Workers Static Assets로 배포하는 정적 도구 모음입니다. 현재 공개 주소는 [tools.monayo.app](https://tools.monayo.app/)이며, Cloudflare 대시보드에서 `calc-site` Worker에 연결되어 있습니다. `main` 브랜치가 Git 배포에 연결되어 있습니다.

## 경로 구조

| 공개 경로 | 파일 | 용도 |
| --- | --- | --- |
| `/` | `public/index.html` | 도구 목록 |
| `/percentage/` | `public/percentage/index.html` | 퍼센트 계산기 |
| `/salary-2027/` | `public/salary-2027/index.html` | 2027년 연봉별 예상 실수령액 |
| `/privacy/` | `public/privacy/index.html` | 개인정보 처리 안내 |

도구를 추가할 때 `public/<도구 경로>/index.html`을 만들고, 필요한 JS와 CSS도 해당 디렉터리 또는 `public/`에 둡니다. 이어서 도구 목록 링크, 각 페이지의 canonical URL, `public/sitemap.xml`을 갱신합니다. Cloudflare Static Assets는 디렉터리의 `index.html`을 `/경로/`로 제공합니다. 공유 스타일은 `public/styles.css`에 둡니다.

## 로컬 확인과 배포

```sh
npm run check
npx wrangler dev
```

브라우저에서 `/`, `/percentage/`, `/salary-2027/`, `/privacy/`를 확인합니다. 현재 Workers Builds의 Deploy command는 `npx wrangler deploy`이며, 빌드 단계는 필요하지 않습니다. 도메인 연결은 Cloudflare 대시보드의 Worker **Settings → Domains & Routes**에서 관리합니다. 새 도구마다 도메인이나 Worker를 추가할 필요는 없습니다.

## 2027년 실수령액 추정 기준

`public/salary-2027/salary.js`는 월급(기본)·연봉, 비과세액, 본인 포함 부양가족수, 8~20세 자녀수를 입력받아 2027년 상반기 보험료 기준 월 실수령액을 추정합니다. 기본 비과세액은 월 20만원 또는 연 240만원이고, 퇴직금은 제외합니다. 비교표는 입력값과 무관하게 기본 조건을 유지합니다. 소득세는 2026년 2월 개정 간이세액표의 가족 1~11명 열과 1,000만원 초과 산식을 `withholding-2026.js`에 반영했습니다. 2027년 간이세액표가 개정되면 교체해야 합니다. 2027년 7월 국민연금 기준소득월액 상한과 고용보험료율의 변경 여부도 확정 후 확인해야 합니다. 실제 급여는 비과세 항목의 보험료 적용, 원천징수 선택, 연말정산 등에 따라 달라집니다.

입력·결과 항목은 [네이버 실수령액 계산기](https://search.naver.com/search.naver?query=%EC%8B%A4%EC%88%98%EB%A0%B9%EC%95%A1%20%EA%B3%84%EC%82%B0%EA%B8%B0)를 참고했습니다. 네이버의 현행 연도 계산값과 이 사이트의 2027년 추정값은 다를 수 있습니다.

## AdSense 적용 준비

현재 게시자 ID가 없으므로 광고 스크립트와 `ads.txt`는 배포하지 않습니다. Google AdSense 계정에서 실제 ID와 승인 정보를 받은 뒤 다음 순서로 적용합니다.

1. AdSense의 **Sites**에 사이트를 추가하고 제공되는 소유권 확인 방법을 선택합니다. 발급된 `ca-pub-…` 값을 사용합니다.
2. 광고를 표시할 각 HTML 페이지의 `<head>`에 AdSense가 제공한 코드를 넣습니다. Auto ads를 사용한다면 도구 목록과 각 도구 페이지에 적용합니다. 확인용 메타 태그만 사용할 경우 AdSense가 제공한 태그를 그대로 넣습니다.
3. AdSense가 제공한 정확한 내용을 `public/ads.txt`에 저장하고 `https://tools.monayo.app/ads.txt` 응답을 확인합니다. `monayo.app`의 루트 도메인에서 별도로 `ads.txt`를 운영한다면 Google의 서브도메인 지침도 확인합니다.
4. 광고를 켜는 배포에서 `public/privacy/index.html`의 “현재 광고 코드가 없습니다” 문구를 지우고, 실제 사용 중인 광고 공급업체와 쿠키 안내를 확인합니다. 대상 지역에 필요한 동의 메시지는 AdSense **Privacy & messaging**에서 설정합니다.
5. 사이트 심사와 `ads.txt` 상태를 확인합니다. 광고 노출은 AdSense의 승인 상태에 따릅니다.

게시자 ID를 임의로 만들어 넣거나 비어 있는 `ads.txt`를 게시하지 않습니다.

## 참고 문서

- [Cloudflare Workers Static Assets의 HTML 경로 처리](https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/)
- [Cloudflare Workers Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
- [AdSense 사이트 추가](https://support.google.com/adsense/answer/12169212)
- [AdSense Auto ads 설정](https://support.google.com/adsense/answer/9261307/)
- [AdSense 개인정보 처리 안내 요건](https://support.google.com/adsense/answer/1348695)
- [AdSense ads.txt 서브도메인 지침](https://support.google.com/adsense/answer/9785052)
