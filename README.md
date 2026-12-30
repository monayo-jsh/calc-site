# monayo.app

Cloudflare Workers Static Assets로 배포하는 정적 도구 모음입니다. 포털은 [monayo.app](https://monayo.app/)에서 제공하며, Cloudflare 대시보드에서 `calc-site` Worker에 연결되어 있습니다. `main` 브랜치가 Git 배포에 연결되어 있습니다.

## 경로 구조

| 공개 경로 | 파일 | 용도 |
| --- | --- | --- |
| `/` | `public/index.html` | 도구 목록 |
| `/percentage/` | `public/percentage/index.html` | 퍼센트 계산기 |
| `/salary/` | `public/salary/index.html` | 2027년 연봉별 예상 실수령액 |
| `/severance/` | `public/severance/index.html` | 퇴직금과 퇴직소득세 예상액 |
| `/unemployment-benefit/` | `public/unemployment-benefit/index.html` | 실업급여 하루 금액과 지급일수, 총액 |
| `/annual-leave/` | `public/annual-leave/index.html` | 미사용 연차수당과 연차 일수 |
| `/weekly-holiday-pay/` | `public/weekly-holiday-pay/index.html` | 시급제 주휴수당과 주급 |
| `/loan/` | `public/loan/index.html` | 대출 상환액과 총이자, 회차별 상환표 |
| `/about/` | `public/about/index.html` | 사이트 소개와 문의처 |
| `/privacy/` | `public/privacy/index.html` | 개인정보 처리 안내 |

링크를 공유할 때 나오는 그림은 `public/og/`에 있고 원본은 `design/og.html`입니다. 도구를 추가하면 원본에 이름을 넣고 `#이름`을 붙여 1200×630 크기로 연 화면을 PNG로 저장합니다.

도구를 추가할 때 `public/<도구 경로>/index.html`을 만들고, 필요한 JS와 CSS도 해당 디렉터리 또는 `public/`에 둡니다. 이어서 모든 페이지의 위쪽 메뉴와 도구 목록·소개 페이지의 링크, 각 페이지의 canonical URL, `public/sitemap.xml`을 갱신합니다. Cloudflare Static Assets는 디렉터리의 `index.html`을 `/경로/`로 제공합니다. 공유 스타일은 `public/styles.css`에 둡니다.

## 로컬 확인과 배포

```sh
npm run check
npx wrangler dev
```

브라우저에서 `/`, `/percentage/`, `/salary/`, `/severance/`, `/unemployment-benefit/`, `/annual-leave/`, `/weekly-holiday-pay/`, `/loan/`, `/about/`, `/privacy/`를 확인합니다. 현재 Workers Builds의 Deploy command는 `npx wrangler deploy`이며, 빌드 단계는 필요하지 않습니다. 도메인 연결은 Cloudflare 대시보드의 Worker **Settings → Domains & Routes**에서 관리합니다. 새 도구마다 도메인이나 Worker를 추가할 필요는 없습니다.

## 2027년 실수령액 추정 기준

`public/salary/salary.js`는 월급(기본)·연봉, 비과세액, 본인 포함 부양가족수, 8~20세 자녀수를 입력받아 2027년 상반기 보험료 기준 월 실수령액을 추정합니다. 기본 비과세액은 월 20만원 또는 연 240만원이고, 퇴직금은 제외합니다. 비교표는 입력값과 무관하게 기본 조건을 유지합니다. 소득세는 2026년 2월 개정 간이세액표의 가족 1~11명 열과 1,000만원 초과 산식을 `withholding-2026.js`에 반영했습니다. 2027년 간이세액표가 개정되면 교체해야 합니다. 2027년 7월 국민연금 기준소득월액 상한의 변경 여부도 확정 후 확인해야 합니다. 고용보험료율은 [2026년 12월 29일 의결된 시행령](https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=20490)에 따라 근로자 부담 1.0%를 적용합니다. 실제 급여는 비과세 항목의 보험료 적용, 원천징수 선택, 연말정산 등에 따라 달라집니다.

입력·결과 항목은 [네이버 실수령액 계산기](https://search.naver.com/search.naver?query=%EC%8B%A4%EC%88%98%EB%A0%B9%EC%95%A1%20%EA%B3%84%EC%82%B0%EA%B8%B0)를 참고했습니다. 네이버의 현행 연도 계산값과 이 사이트의 2027년 추정값은 다를 수 있습니다.

## 퇴직금 계산 기준

`public/severance/severance.js`는 [고용노동부 퇴직금 계산기](https://www.moel.go.kr/retirementpayCal.do)의 식(1일 평균임금 × 30일 × 재직일수 ÷ 365)을 따릅니다. 입력받은 마지막 근무일의 다음 날을 퇴직일로 보고, 퇴직일 전 3개월의 실제 날짜 수로 평균임금을 구합니다. 1일 평균임금은 고용노동부 예시와 같이 전 단위로 올리고 퇴직금은 원 미만을 버립니다. 퇴직소득세는 [국세청 안내](https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?mi=6442&cntntsId=7880)의 근속연수공제·환산급여공제와 2023년 이후 기본세율을 적용하고 10원 미만을 버립니다. 세법이 바뀌면 `serviceDeduction`, `convertedDeductions`, `taxBands`를 고칩니다. DC형 퇴직연금, 중간정산, 평균임금 산정 제외 기간은 계산하지 않습니다.

## 실업급여 계산 기준

`public/unemployment-benefit/unemployment-benefit.js`는 [고용보험법](https://www.law.go.kr/법령/고용보험법) 제45조·제46조에 따라 퇴직 전 3개월 평균임금과 통상임금(월 고정급 ÷ 209 × 8) 중 큰 금액의 60%를 구하고 상한액과 하한액을 적용합니다. 하한액은 최저임금 × 하루 근무시간 × 80%입니다. 상한액은 2026년 68,100원이고, 2027년부터는 [2026년 12월 29일 의결된 시행령](https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=20490)에 따라 8시간 하한액의 103%입니다. 작성할 때 공포문이 없어 원 미만을 버린 70,534원으로 두었으니, 공포되면 시행령 제68조와 비교해 `LIMITS`를 고칩니다. 지급일수는 법 별표 1을 따릅니다. 마지막 근무일이 2026년이나 2027년일 때만 계산하며, 새해 최저임금이 고시되면 `LIMITS`에 추가합니다. 주 6일분 지급 개편안은 확정되면 반영하고, 2028년 1월 1일부터는 퇴직 전 1년 보수로 계산하도록 바꿔야 합니다. 고정급을 비우면 월급 전체를 고정급으로 봅니다. 주 15시간 미만 근로자의 통상임금, 일용근로자, 자영업자, 예술인, 노무제공자는 계산하지 않습니다.

## 연차수당 계산 기준

`public/annual-leave/annual-leave.js`는 월 통상임금 ÷ 209시간 × 8시간 × 남은 연차 일수로 계산하고 원 미만을 버립니다. 연차 일수는 [근로기준법](https://www.law.go.kr/법령/근로기준법) 제60조와 [고용노동부의 2021년 12월 행정해석](https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=13052)을 따라 1개월이나 1년을 채운 다음 날에도 재직 중일 때 생긴 것으로 봅니다. 입사일 기준이며 개근을 가정합니다. 회계연도 기준, 출근율 80% 미만, 주 40시간보다 짧은 근무는 계산하지 않습니다. 연차를 시간 단위로 나눠 쓰는 개정(법률 제21784호)은 2027년 6월 10일에 시행되므로, 그 뒤 본문의 안내 문장을 고칩니다.

## 주휴수당 계산 기준

`public/weekly-holiday-pay/weekly-holiday-pay.js`는 1주 소정근로시간 ÷ 5 × 시급으로 계산하고 원 미만을 버립니다. 15시간 미만은 0원이고 40시간까지만 받습니다. 하루 8시간을 넘는 시간은 소정근로시간이 아니므로(근로기준법 제2조제1항제8호·제50조) 빼고 입력하도록 안내합니다. 식은 [고용노동부 답변](https://www.moel.go.kr/minwon/fastcounsel/fastcounselView.do?inetDcssMngId=202207201029410171000)과 [대법원 2022다291153 판결](https://www.law.go.kr/LSW/precInfoP.do?precSeq=608507)을, 퇴직하는 주는 [2021년 8월 4일 행정해석](https://www.moel.go.kr/policy/policydata/view.do?bbs_seq=20210802167)을 따릅니다. 한 달 예상액은 365 ÷ 7 ÷ 12주를 곱하며 209시간으로 올리지 않습니다. 최저임금 `MINIMUM_WAGE`는 [2027년 고시](https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=19744) 값이므로 해마다 본문 예시와 함께 고칩니다. 주 6일 근무와 연장·야간·휴일근로수당은 계산하지 않습니다.

## 대출 이자 계산 기준

`public/loan/loan.js`는 한 달 이자를 남은 원금 × 연 이자율 ÷ 12로 계산하고 원 미만을 버립니다. 원리금균등은 월 상환액을 공식으로 구해 고정하고, 회차별 남은 원금도 공식으로 구해 끝자리 오차가 마지막 회차에 몰리지 않게 합니다. 거치 기간은 대출 기간에 포함하며 만기일시에는 적용하지 않습니다. 체증식은 2026년 12월에 조회한 한국주택금융공사 상환표 두 건(3억원 연 4.6% 480개월, 2억원 연 4% 360개월)의 2회차 금액과 증가액에서 거꾸로 구한 규칙으로 추정합니다. 시작 금액은 대출 금액 × 연 이자율 × 31 ÷ 365이고(두 표 모두 1월 1일 시작이라 31일이 고정값인지는 미확인, 표의 1회차는 51일치와 58일치 이자라 다름), 만기에 원금이 0원이 되도록 매달 같은 금액씩 늘립니다. 공사 표와 비교하면 총이자가 0.2~0.4% 적습니다. 여러 대출을 담으면 모두 같은 달에 시작한다고 보고 회차별로 더하며, 목록은 저장하지 않습니다. 변동금리, 날짜 수로 계산하는 이자, 부대 비용은 계산하지 않습니다. 중도상환수수료 설명은 [금융소비자 보호에 관한 법률](https://www.law.go.kr/법령/금융소비자보호에관한법률) 제20조제1항제4호나목을 따릅니다.

## 개인정보 안내

`public/privacy/index.html`은 실제로 쓰는 서비스만 적습니다. 지금은 Cloudflare(전송, 보안, Web Analytics)와 Google AdSense입니다. Web Analytics 코드는 저장소에 없고 Cloudflare가 페이지에 자동으로 넣으므로, 대시보드에서 끄거나 다른 분석·광고 서비스를 더하면 안내 본문과 적용일을 함께 고칩니다.

## AdSense 적용 준비

Google AdSense 게시자 ID `ca-pub-7500358538136546`의 확인 메타태그와 스크립트를 공개 HTML 페이지에 적용했습니다. 제공된 판매자 행은 `public/ads.txt`에서 제공합니다. 사이트 추가 및 심사 상태는 AdSense에서 확인합니다.

1. AdSense의 **Sites**에서 사이트를 추가하고 검토를 요청합니다.
2. [ads.txt](https://monayo.app/ads.txt)가 제공한 판매자 행을 반환하는지 확인합니다. 루트 도메인에서 별도 `ads.txt`를 운영한다면 [서브도메인 지침](https://support.google.com/adsense/answer/9785052)도 확인합니다.
3. 대상 지역에 필요한 동의 메시지는 AdSense **Privacy & messaging**에서 설정하고 실제 광고 사용에 맞게 개인정보 안내를 검토합니다.
4. 사이트 심사 상태를 확인합니다. 광고 노출은 AdSense 승인 상태에 따릅니다.

## 참고 문서

- [Cloudflare Workers Static Assets의 HTML 경로 처리](https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/)
- [Cloudflare Workers Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
- [AdSense 사이트 추가](https://support.google.com/adsense/answer/12169212)
- [AdSense Auto ads 설정](https://support.google.com/adsense/answer/9261307/)
- [AdSense 개인정보 처리 안내 요건](https://support.google.com/adsense/answer/1348695)
- [AdSense ads.txt 서브도메인 지침](https://support.google.com/adsense/answer/9785052)
