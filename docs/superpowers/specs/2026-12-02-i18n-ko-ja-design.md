# SyncGrid 한국어·일본어 페이지 추가 설계

- 작성일: 2026-12-02
- 대상: syncgrid.sinizlab.com (Next.js 16 App Router, vinext로 Cloudflare Workers에 배포)
- 참고 구현: `../sinizlab-home` (정적 빌드 사이트의 `/en`, `/ja` 다국어 처리)

## 1. 목적

홈과 가이드 페이지로 들어오는 검색 유입을 늘린다. 일본 사용자가 일본어로 검색했을 때 `/ja` 페이지가,
한국 사용자가 한국어로 검색했을 때 `/ko` 페이지가 검색 결과 상위에 노출되는 것이 목표다.

성공 기준은 다음과 같다.
- Google Search Console에서 `/ja/...`, `/ko/...` 페이지가 색인되고, 각 언어 페이지가 서로를 대체 페이지(hreflang)로 인식한다.
- 일본어·한국어 검색어로 `/ja`, `/ko` 페이지가 노출된다 (영어 페이지가 대신 노출되지 않는다).
- 기존 영어 페이지의 주소와 검색 순위는 변하지 않는다.

## 2. 범위

### 목표 (하는 것)
- `/ko`, `/ja` 아래에 홈, 가이드 목록, 가이드 상세 페이지를 추가한다.
  - `/ko`, `/ja` — 홈
  - `/ko/guides`, `/ja/guides` — 가이드 목록
  - `/ko/guides/<slug>`, `/ja/guides/<slug>` — 가이드 상세 (현재 3편 전부)
- 각 언어 페이지를 서버에서 해당 언어로 완성된 HTML로 렌더링한다.
- 검색엔진용 신호를 모두 갖춘다: `<html lang>`, 언어별 title·description, canonical, hreflang(`x-default` 포함), sitemap 대체 링크, `og:locale`.
- 헤더에 언어 전환 링크를 넣고, 브라우저 언어와 다른 페이지를 보는 방문자에게 안내 바를 띄운다.

### 비목표 (하지 않는 것)
- `/watch` 뷰어 화면은 번역하지 않는다. 영어 그대로 둔다.
- 개인정보처리방침(`/privacy`)은 번역하지 않는다. `/ko`, `/ja` 페이지의 푸터도 영어 `/privacy`로 연결한다.
- OG 이미지(`/og`)는 번역하지 않는다.
- 다른 언어는 추가하지 않는다. 다만 언어 목록을 한 곳에서 관리하여 나중에 추가하기 쉽게 만든다.

### 반목표 (이렇게 되면 기술적으로 동작하더라도 실패)
- 기존 영어 URL(`/`, `/guides`, `/guides/<slug>`, `/privacy`, `/watch`)이 바뀌거나 리다이렉트된다.
- 브라우저 언어나 IP에 따라 자동으로 다른 언어 페이지로 이동시킨다. 크롤러가 언어별 페이지를 수집하지 못하게 된다.
- `/en/...` 같은 중복 영어 주소가 생긴다.
- 번역 문구가 클라이언트 측에서 바뀌어, 서버가 보낸 초기 HTML에는 영어가 들어 있다.
- 다국어 처리 때문에 페이지마다 실행되는 Worker 코드(proxy/middleware)가 추가된다.
- 일본어·한국어 웹폰트 때문에 페이지 로드가 무거워진다.
- 일부만 번역된 페이지(영어 문단이 섞인 `/ja` 페이지)가 배포된다.

## 3. 제약

- Next.js 16과 vinext를 사용한다. 이 버전의 API는 학습 데이터와 다를 수 있으므로, 작업 전에
  `node_modules/next/dist/docs/01-app/02-guides/internationalization.md`와 관련 문서를 읽는다.
- vinext 지원 범위: route group, `generateStaticParams`, `dynamicParams`, Metadata API는 지원된다 (vinext README).
- 배포 설정([cloudflare.config.ts](../../../cloudflare.config.ts))은 `runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"]`이다. 페이지 요청은 모두 Worker가 렌더링한다. 이 설정은 이번 작업에서 바꾸지 않는다.
- 광고(AdSense)는 `(site)` 레이아웃 계열 페이지에서만 로드하고 `/watch`에서는 로드하지 않는다는 기존 규칙을 유지한다. `/ko`, `/ja` 페이지도 콘텐츠 페이지이므로 광고를 로드한다.
- `/watch`로 들어가는 링크는 계속 일반 `<a>`(전체 페이지 이동)로 둔다 ([AdSense.tsx](../../../src/components/AdSense.tsx) 주석 참고).
- 저장소에 테스트 프레임워크가 없다 (`package.json`에 test 스크립트 없음).

## 4. 검토한 방식

### A. 루트 레이아웃을 두 개로 나누는 방식 — **채택**
```
src/app/(en)/layout.tsx           <html lang="en">  기존 영어 페이지 + /watch
src/app/(intl)/[lang]/layout.tsx  <html lang={lang}>  ko·ja만 정적 생성
```
- 영어 URL이 그대로 유지된다.
- 요청마다 실행되는 추가 코드가 없다. 나중에 프리렌더 캐시(`staticAssetsAdapter`)를 붙이면 ko·ja 페이지도 정적 자산에서 바로 응답할 수 있다.
- 단점: 언어를 바꾸며 다른 루트 레이아웃으로 이동하면 페이지 전체를 새로 불러온다. 언어 전환은 드물어서 문제가 되지 않는다.

### B. 모든 페이지를 `app/[lang]` 아래로 옮기고 `proxy.ts`로 rewrite하는 방식 — 기각
- Next 공식 가이드의 구조다. 영어 주소에 접두사를 붙이지 않으려면 proxy가 `/guides`를 내부적으로 `/en/guides`로 rewrite해야 한다.
- 모든 페이지 요청과 RSC 요청에서 proxy가 실행된다. vinext에서는 middleware가 있으면 캐시를 붙여도 매 요청마다 middleware 단계가 남는다.
- 내부 경로 `/en/...`가 실제로 존재하게 되어, 막지 않으면 영어 콘텐츠의 중복 주소가 생긴다.
- 기각 사유: 반목표 두 가지(요청마다 추가 코드, 중복 영어 주소)에 걸린다.

### 함께 기각한 선택지
- **루트 레이아웃은 그대로 두고 `<html lang="en">` 고정 상태로 `/ko`, `/ja` 페이지만 추가:** 구현은 가장 쉽지만 `lang` 속성이 틀린다. Bing 등 일부 검색엔진은 이 속성을 언어 판단에 사용한다.
- **next-intl 등 i18n 라이브러리 도입:** 언어 3개에 문구 대부분이 정적이라 객체 사전으로 충분하다. 번들과 의존성만 늘어난다.

## 5. 설계

### 5.1 라우트 구조

```
src/app/
  (en)/
    layout.tsx                 루트 레이아웃: <html lang="en">, 폰트, globals.css, 공통 metadata
    (site)/
      layout.tsx               SiteHeader/SiteFooter/AdSenseScript (lang="en")
      page.tsx                 <HomePage lang="en" />
      guides/page.tsx          <GuidesIndexPage lang="en" />
      guides/[slug]/page.tsx   <GuidePage lang="en" slug=… />
      privacy/page.tsx         변경 없음 (영어 전용)
    watch/page.tsx             변경 없음
  (intl)/
    [lang]/
      layout.tsx               루트 레이아웃: <html lang={lang}>, generateStaticParams → ko, ja / dynamicParams = false
      page.tsx                 <HomePage lang={lang} />
      guides/page.tsx          <GuidesIndexPage lang={lang} />
      guides/[slug]/page.tsx   <GuidePage lang={lang} slug=… />
  og/route.tsx, robots.ts, sitemap.ts, ads.txt/route.ts, favicon.ico   위치 변경 없음
```

- 현재 [src/app/layout.tsx](../../../src/app/layout.tsx)는 `(en)/layout.tsx`로 옮긴다. `src/app/layout.tsx`는 없어진다.
- `[lang]` 레이아웃은 `(site)` 레이아웃이 하던 일(헤더, 푸터, AdSense 스크립트)도 함께 맡는다.
- 정적 세그먼트(`/guides`, `/watch`, `/privacy`)가 동적 세그먼트 `[lang]`보다 우선한다. `dynamicParams = false`이므로 `/foo` 같은 다른 경로는 404가 된다.
- 페이지 본문은 `src/components/pages/`의 공용 서버 컴포넌트로 추출하고, 영어 라우트와 ko·ja 라우트가 같은 컴포넌트를 `lang`만 바꿔서 사용한다. 마크업과 Tailwind 클래스는 현재 페이지에서 그대로 옮긴다.

### 5.2 언어 정의와 사전

```
src/i18n/
  locales.ts        LOCALES = ["en", "ko", "ja"], DEFAULT_LOCALE = "en",
                    isLocale(), localePath(lang, path)  // en → "/guides", ja → "/ja/guides"
                    언어별 메타 정보: 표시 이름(English/한국어/日本語), og locale(en_US/ko_KR/ja_JP), 날짜 형식
  dictionaries/
    en.ts, ko.ts, ja.ts   홈·가이드 목록·헤더·푸터·LandingStart·HeroPreview의 모든 문구
  dictionary.ts     getDictionary(lang)  // 서버 전용 (import "server-only")
src/content/
  guides.ts         Guide 타입과 영어 가이드 (현재 파일)
  guides.ko.ts, guides.ja.ts   같은 slug, 같은 구조의 번역본
```

- 사전은 JSON이 아니라 TypeScript 객체로 작성한다. `en.ts`의 타입을 기준으로 `ko.ts`, `ja.ts`가 `satisfies Dictionary`를 만족해야 하므로, 키가 빠지면 타입 검사에서 실패한다.
- 가이드 번역본은 영어판과 slug 집합이 같아야 한다. `getGuides(lang)`이 이를 검증하고, 빠진 slug가 있으면 빌드에서 실패하게 만든다 (일부만 번역된 페이지 배포 방지).
- 가이드 slug는 모든 언어에서 영어 slug를 그대로 쓴다. 예: `/ja/guides/watch-multiple-youtube-videos-at-once`.
- 사전 전체는 서버에서만 읽는다. 클라이언트 컴포넌트에는 필요한 문구만 props로 넘긴다.

### 5.3 클라이언트 컴포넌트
- [LandingStart.tsx](../../../src/components/LandingStart.tsx): placeholder, aria-label, 버튼 문구, 오류 메시지, "Up to N links", "Continue your last session (n videos)", "Open an empty viewer"를 props(`labels`)로 받는다. 복수형과 숫자가 들어가는 문구는 함수가 아니라 `{count}` 자리표시자가 있는 문자열로 넘기고 컴포넌트에서 치환한다 (함수는 서버→클라이언트 props로 넘길 수 없다).
- [HeroPreview.tsx](../../../src/components/HeroPreview.tsx): "Main camera", "Side angle", "Auto" 등 화면에 보이는 문구를 props로 받는다.
- 이동 대상은 그대로 `/watch`다 (뷰어는 영어).

### 5.4 헤더·푸터
- [SiteChrome.tsx](../../../src/components/SiteChrome.tsx)의 `SiteHeader`, `SiteFooter`가 `lang`을 받는다.
- 로고와 "Guides" 링크는 `localePath(lang, …)`로 같은 언어 페이지를 가리킨다. "Open viewer"는 `/watch`, "Privacy"는 `/privacy`를 가리킨다.
- 헤더에 언어 전환 링크(`EN · 한국어 · 日本語`)를 둔다. 각 링크는 현재 페이지의 다른 언어 버전으로 이동하며 `hreflang`, `lang` 속성을 가진다. 현재 언어는 `aria-current`로 표시한다.
  - 언어 전환 링크가 현재 경로를 알아야 하므로, 각 페이지가 자신의 언어별 주소 목록(`alternates`)을 계산해 헤더에 넘긴다. 레이아웃은 현재 경로를 알 수 없으므로, 헤더를 레이아웃이 아니라 페이지에서 렌더링하거나 언어 전환 링크만 클라이언트 컴포넌트(`usePathname`)로 만든다. **이 선택은 구현자가 정한다.** 다만 서버 HTML에 링크가 들어 있어야 한다.
- `PrivacyChoicesLink`(AdSense 동의 관리)는 그대로 둔다.

### 5.5 메타데이터와 검색 신호
페이지마다 `generateMetadata`에서 다음을 설정한다.
- `title`, `description`: 해당 언어 사전에서 가져온다.
- `alternates.canonical`: 자기 자신의 절대 주소 (`SITE_URL` 기준).
- `alternates.languages`: `{ en, ko, ja, "x-default": 영어 주소 }`.
- `openGraph.locale`과 `openGraph.alternateLocale`.
- 루트 레이아웃의 `verification`(Naver 사이트 인증)은 두 루트 레이아웃 모두에 넣는다.

[sitemap.ts](../../../src/app/sitemap.ts)는 홈, 가이드 목록, 가이드 상세를 언어별로 모두 나열하고, 각 항목에 `alternates.languages`를 넣는다. `/privacy`는 영어 항목 하나로 유지한다.

### 5.6 언어 안내 바
- sinizlab-home의 `public/js/lang.js` 동작을 클라이언트 컴포넌트로 옮긴다.
- 페이지의 hreflang 링크에서 언어별 주소를 읽고, `navigator.languages` 중 첫 번째로 지원하는 언어가 현재 페이지 언어와 다르면 헤더 아래에 안내 바를 띄운다.
- 문구: ko "이 페이지는 한국어로도 볼 수 있어요." / en "This page is also available in English." / ja "このページは日本語でもご覧いただけます。"
- 닫거나 언어 전환 링크를 누르면 `localStorage`의 `lang-hint` 키에 기록하고 다시 띄우지 않는다. `localStorage` 접근은 try/catch로 감싼다.
- 자동 이동은 하지 않는다.

### 5.7 폰트와 경량화
- 일본어·한국어 웹폰트를 추가하지 않는다. `lang`별 CSS로 Geist 뒤에 시스템 폰트를 지정한다.
  - ja: `"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", Meiryo, sans-serif`
  - ko: `"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif`
- 사전은 서버 전용이므로 클라이언트 번들이 늘지 않아야 한다. 작업 전후의 `_next/static` JS 합계를 비교해 확인한다.

### 5.8 번역
- 번역은 Claude가 작성한다. 직역이 아니라 해당 언어 사용자가 검색할 만한 표현을 제목, description, h1, h2에 넣는다.
  - ja 예: 「YouTube 複数 同時再生」「動画 同期 再生」「Twitch 同時視聴」
  - ko 예: 「유튜브 여러 영상 동시 재생」「영상 싱크 맞추기」「트위치 동시 시청」
- 제품 이름 SyncGrid, YouTube, Twitch는 번역하지 않는다. 단축키 이름(Space, F)도 그대로 둔다.
- 날짜는 `Intl.DateTimeFormat`으로 언어별 형식으로 표시한다 (예: ja `2026年11月28日`).
- 번역문은 사용자가 배포 전에 검토한다.

## 6. 검증

테스트 프레임워크가 없으므로 다음으로 검증한다.
- `npx tsc --noEmit`, `npm run lint`, `npm run build:vinext` 통과.
- 로컬 미리보기에서 각 URL의 응답 HTML을 받아 확인한다.
  - `/`, `/guides`, `/guides/<slug>`: 응답 200, `<html lang="en">`, 기존과 같은 내용.
  - `/ko`, `/ja`와 그 하위 가이드 페이지: 응답 200, 올바른 `lang`, 해당 언어 title, canonical, hreflang 4개(`en`, `ko`, `ja`, `x-default`).
  - `/en`, `/fr`, `/ja/privacy`, `/ja/watch`: 404.
  - `/watch`, `/privacy`, `/og`, `/sitemap.xml`, `/robots.txt`, `/ads.txt`: 기존과 같이 동작.
  - `/sitemap.xml`: 언어별 항목과 `xhtml:link` 대체 링크 포함.
- 초기 HTML(자바스크립트 실행 전)에 번역 문구가 들어 있는지 확인한다.
- 브라우저에서 언어 전환 링크, 안내 바, LandingStart 제출을 각 언어로 확인한다.
- 클라이언트 JS 합계가 작업 전과 비교해 크게 늘지 않았는지 확인한다.

## 7. 설계자가 정한 세부 사항 (검토 후 추가)
- **영어 전용 페이지의 언어 전환 링크:** `/privacy`처럼 ko·ja 버전이 없는 페이지에서는 언어 전환 링크가 각 언어의 홈(`/`, `/ko`, `/ja`)을 가리킨다. 이 페이지에는 hreflang 대체 링크를 넣지 않는다.
- **번역 가이드 안의 뷰어 버튼 이름:** 뷰어는 영어이므로 "Play all", "Layout" 같은 버튼 이름은 영어 그대로 쓰고, 이해를 돕는 경우에만 괄호 안에 번역을 덧붙인다. 예: ja 「Play all（すべて再生）」.
- **번역본의 날짜:** 번역 가이드의 `updated`와 sitemap의 `lastModified`는 영어판 날짜를 그대로 쓴다.
- **첫 단계는 구조 검증:** vinext가 루트 레이아웃 두 개와 `[lang]` 정적 생성을 지원하는지는 빌드해 봐야 알 수 있다. 계획의 첫 작업으로 번역 없이 라우트 구조만 옮기고, `npm run build:vinext`와 로컬 미리보기로 기존 영어 URL, `/ko`·`/ja` 응답, 404, `/og`, `/sitemap.xml`, `/robots.txt`, `/ads.txt`를 확인한다. 여기서 막히면 진행을 멈추고 방식을 다시 정한다.

## 8. 구현자에게 맡기는 부분
- 언어 전환 링크가 현재 경로를 얻는 방법 (5.4 참고).
- 공용 페이지 컴포넌트의 정확한 파일 이름과 props 형태.
- 404 처리: 루트 레이아웃이 둘이 되면 최상위 `not-found`가 어느 레이아웃을 쓰는지 Next 16·vinext 문서로 확인하고 맞춘다. 현재처럼 기본 404가 나오면 충분하다.
- 사전의 키 구조.
