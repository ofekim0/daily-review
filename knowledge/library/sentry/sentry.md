---
title: sentry
category: library/sentry
tags: [sentry, error-monitoring, nextjs, instrumentation, observability]
status: 🔴
version: @sentry/nextjs 10 / Next.js 15+ (App Router)
aliases: [Sentry, 에러 모니터링, 오류 수집, error tracking, @sentry/nextjs, onRequestError]
created: 2026-12-09
updated: 2026-12-09
verified: false
---

# Sentry (에러 모니터링)

## 한 줄 정의
운영 중 앱에서 난 오류를 자동으로 모아 스택 트레이스·요청 정보와 함께 대시보드로 보내 주는 에러 모니터링 서비스와 SDK.

## 핵심 원리
- **DSN**: 오류를 보낼 프로젝트 주소. SDK를 `Sentry.init({ dsn })`으로 초기화해야 수집이 시작된다. **init이 안 되면 `captureException` 등은 아무 일도 하지 않는다(no-op).** 그래서 "켜고 끄기"는 보통 init을 할지 말지(또는 `enabled` 옵션)로 결정한다.
- **Next.js는 코드가 도는 곳이 셋**이라 init도 셋이다.
  - 브라우저: `instrumentation-client.ts`
  - Node 서버: `sentry.server.config.ts`
  - Edge 런타임: `sentry.edge.config.ts`
  - 서버·엣지 설정은 Next.js의 `instrumentation.ts`의 `register()`에서 `process.env.NEXT_RUNTIME`에 따라 불러온다.
- **`onRequestError`**: Next.js 15부터 생긴 훅. `instrumentation.ts`에서 `export const onRequestError = Sentry.captureRequestError`로 두면 서버 컴포넌트·route handler·middleware(proxy)에서 난 오류가 Sentry로 간다.
- **`withSentryConfig`**: `next.config`를 감싸서 빌드 때 소스맵 업로드, 번들러(webpack) 자동 계측, `tunnelRoute`(광고 차단기 회피용으로 오류를 자기 도메인 경로로 보낸 뒤 Sentry로 전달) 등을 설정한다.
- 메이저 버전이 바뀌면 설정 위치가 자주 바뀐다(예: v10에서 import 경로가 `@sentry/nextjs/config`로, 일부 옵션이 `webpack.*` 아래로 이동). 값이 같아도 옛 위치는 경고 후 다음 메이저에서 제거된다.

## 예시
```ts
// instrumentation.ts
import * as Sentry from '@sentry/nextjs';

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') await import('./sentry.server.config');
  if (process.env.NEXT_RUNTIME === 'edge') await import('./sentry.edge.config');
}

export const onRequestError = Sentry.captureRequestError;
```
```ts
// sentry.server.config.ts — 환경 변수로 켜고 끈다
import * as Sentry from '@sentry/nextjs';

if (process.env.SENTRY_ENABLED === 'true') {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    tracesSampleRate: 0.1, // 성능 추적은 일부만
  });
}
```

## 자주 하는 실수 / 주의점
- **런타임 하나만 init**: 브라우저만 설정하면 서버 오류는 하나도 안 모인다. 반대도 마찬가지.
- **외부망이 막힌 환경**: 서버가 Sentry로 보내는 요청이 실패·지연되면(`tunnelRoute` 504 등) 테스트를 방해할 수 있다. 이런 환경에서는 init 자체를 꺼 둔다.
- **꺼 두고 잊음**: 비활성화한 환경의 오류는 기록이 남지 않는다. 누가 언제 왜 껐는지 남긴다.
- **개인정보 전송**: 요청 본문·헤더·사용자 정보가 이벤트에 포함될 수 있다. `sendDefaultPii`, `beforeSend`로 거른다.
- **번들러 변경**: 자동 계측이 특정 번들러(webpack)를 전제로 하는 경우, 번들러를 바꾸면 계측이 조용히 빠질 수 있다.

## 실무에서 마주친 맥락
- [[2026-12-08]] — 외부망 차단 후 개발 서버의 오류 전송이 실패해 개발 환경에서 Sentry를 끔
- [[2026-12-09]] — 프레임워크 메이저 업그레이드에 맞춰 SDK를 올리면서 런타임별 init 위치와 설정 옵션 위치가 바뀐 것을 반영

## 복습 질문
- Next.js 앱에서 Sentry init이 세 곳에 필요한 이유는?
- init을 하지 않은 상태에서 `Sentry.captureException()`을 부르면 어떻게 되나?
- `onRequestError` 훅이 없으면 어떤 오류가 수집되지 않나?

## 공식 문서
- https://docs.sentry.io/platforms/javascript/guides/nextjs/
- https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation
