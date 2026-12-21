# calc-site

브라우저에서 실행되는 계산기 모음입니다. 현재 퍼센트 계산기를 제공합니다. 정적 파일은 `public/`에 두며, Cloudflare Workers Static Assets로 배포합니다.

현재 공개 주소: https://calc-site.monayo-jsh.workers.dev/

## 로컬 확인

```sh
npm run check
npx wrangler dev
```

`wrangler dev` 실행 시 브라우저에서 안내된 로컬 주소를 엽니다. `npx`가 Wrangler 설치를 요청할 수 있습니다.

## Cloudflare 자동 배포 연결

1. Cloudflare 대시보드의 **Workers & Pages**에서 Git 저장소 연결을 선택하고 `monayo-jsh/calc-site`를 연결합니다.
2. Worker 이름을 `calc-site`, 운영 브랜치를 `main`, 루트 디렉터리를 저장소 루트로 설정합니다. `wrangler.jsonc`의 이름과 같아야 합니다.
3. Build command는 비워 두고 Deploy command는 `npx wrangler deploy`로 설정합니다. 미리보기 빌드를 켜면 Preview command는 `npx wrangler preview`로 설정합니다.
4. 첫 배포가 성공하고 실제 공개 주소가 열리는지 확인합니다. 이후 `main`에 push하면 Workers Builds가 자동 배포합니다.

Git 연결과 빌드 명령은 Cloudflare 계정의 Workers Builds 설정에 저장되며 저장소의 `wrangler.jsonc`만으로 연결되지 않습니다.

## 검색 등록

운영 주소를 확정한 뒤 다음을 진행합니다.

1. `public/index.html`에 운영 주소를 사용한 canonical URL을 추가합니다.
2. `public/sitemap.xml`에 실제 공개 페이지의 절대 URL을 넣습니다. `public/robots.txt`에 `Sitemap: https://.../sitemap.xml`을 추가할 수 있습니다. 미리보기 URL은 넣지 않습니다.
3. Google Search Console에서 운영 주소의 소유권을 확인합니다. 맞춤 도메인은 DNS 방식, 그 외에는 가능한 경우 URL-prefix 방식의 HTML 파일 또는 메타 태그를 이용합니다.
4. 공개된 `/sitemap.xml`을 Search Console에 제출하고 색인 상태를 확인합니다.

## AdSense

계정과 운영 주소가 준비된 뒤 AdSense에서 사이트를 추가하고 발급된 소유권 확인 코드를 `public/index.html`의 `<head>`에 넣습니다. 승인 후 광고 설정을 적용합니다. AdSense에서 발급한 실제 `ads.txt` 내용을 `public/ads.txt`에 배치하고 공개 루트 주소에서 응답하는지 확인합니다. 광고 및 쿠키에 따른 데이터 처리 내용을 실제 운영 방식에 맞춰 개인정보 처리방침에 공개합니다. 게시자 ID나 `ads.txt` 내용을 임의로 만들어 넣지 않습니다.

검색 등록과 AdSense 심사는 색인이나 승인을 보장하지 않습니다. 계산기와 설명 콘텐츠를 늘리고 사용자가 쉽게 이동할 수 있도록 관리합니다.

## 참고 문서

- [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/get-started/)
- [Cloudflare Workers Builds 설정](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [Google 사이트맵 만들기](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [AdSense 사이트 추가](https://support.google.com/adsense/answer/12169212?hl=ko)
