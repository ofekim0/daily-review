---
title: proxy
category: framework/nextjs
tags: [nextjs, proxy, middleware, rewrites, request-body, upload]
status: 🔴
version: Next.js 16 (15 이하에서는 middleware라는 이름)
aliases: [Next.js proxy, Next.js middleware, 미들웨어, proxy.ts, middleware.ts, proxyClientMaxBodySize, 프록시 본문 한도, rewrites 프록시]
created: 2026-12-16
updated: 2026-12-16
verified: false
---

# Next.js proxy (구 middleware)

## 한 줄 정의
요청이 페이지·API 라우트에 도착하기 **전에** 먼저 실행되는 코드(`proxy.ts`). 요청을 보고 통과·리다이렉트·리라이트·차단하거나 헤더를 바꾼다. Next.js 16에서 `middleware`가 `proxy`로 이름이 바뀌었다.

## 핵심 원리
- **위치와 실행 시점**: 프로젝트 루트(또는 `src/`)의 `proxy.ts` 하나. `config.matcher`에 맞는 모든 요청에서 라우트보다 먼저 실행된다. 로그인 확인 후 리다이렉트, 경로 차단, 헤더 추가에 주로 쓴다.
- **이름 변경(16)**: `middleware.ts` → `proxy.ts`, 함수 이름 `middleware` → `proxy`, 설정 이름 `middlewareXxx` → `proxyXxx`. 옛 이름은 deprecated. 업그레이드 문서의 코드모드로 바꾼다.
- **런타임**: 15 이하 middleware는 기본 Edge 런타임(Node API 일부 불가)이었고, 16의 proxy는 Node.js 런타임에서 돈다.
- **요청 본문 버퍼링과 크기 한도**: proxy가 설정돼 있으면 Next 서버는 proxy와 라우트가 같은 본문을 읽을 수 있도록 **요청 본문을 메모리에 담아 둔다**. 이때 한도가 기본 **10MB**이고, `experimental.proxyClientMaxBodySize`(구 `middlewareClientMaxBodySize`)로 바꾼다.
  - 한도를 넘으면 본문이 잘린 채 다음 단계로 넘어가, 뒤쪽(rewrites로 연결된 백엔드 등)에서 연결 끊김(`socket hang up`)으로 실패한다. **백엔드 입장에서는 정상 요청이 도착하지 않아 호출 기록이 없다.**
  - 무제한으로 두지 않는 이유: 본문이 메모리에 쌓이므로 큰 요청 몇 개로 서버 메모리가 찰 수 있다. 실제 업로드 최대치에 여유를 둔 값으로 정하고, 화면에서도 같은 한도로 미리 안내한다.
- **rewrites와의 관계**: `next.config`의 `rewrites`로 `/api/*`를 외부 백엔드로 넘기는 구성(Next 서버가 중계)에서는, 브라우저 → Next 서버 → 백엔드 순서로 본문이 지나간다. 그 사이 층마다(Next 본문 한도, 앞단 nginx `client_max_body_size`, 백엔드 업로드 한도) 각자 한도가 있다. → [[was]]

## 예시
```ts
// src/proxy.ts (Next.js 16)
import { NextResponse, type NextRequest } from 'next/server';

export function proxy(req: NextRequest) {
  if (!req.cookies.get('session')) {
    return NextResponse.redirect(new URL('/login', req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ['/dashboard/:path*', '/api/:path*'] };
```
```js
// next.config.mjs — proxy가 있는 앱에서 큰 첨부를 받아야 할 때
export default {
  experimental: {
    // 기본 10MB. 실제 업로드 최대치 + 여유로 정하고, 화면 사전 안내 한도와 같은 값으로 맞춘다
    proxyClientMaxBodySize: '50mb',
  },
};
```

## 자주 하는 실수 / 주의점
- **"proxy는 인증만 하니까 업로드와 무관하다"고 생각**: matcher에 `/api`가 걸려 있으면 업로드 요청도 proxy를 지나고, 본문 한도가 적용된다.
- **메이저 업그레이드 뒤 새로 생긴 한도를 놓침**: 같은 코드라도 버전이 바뀌며 기본값·동작이 달라질 수 있다. 업그레이드 직후의 "갑자기 큰 파일만 실패" 같은 문의는 이런 기본값부터 의심한다. → [[regression-testing]]
- **옛 설정 이름을 계속 사용**: `middlewareClientMaxBodySize`는 deprecated. 바꿨는데 효과가 없으면 이름·위치(`experimental` 아래)부터 확인한다.
- **한도를 서버에만 올리고 화면 안내는 그대로**: 화면 사전 검사 한도와 서버 한도가 다르면, 사용자는 "화면은 통과했는데 저장 실패"를 겪는다. 한 상수로 맞춘다.
- **proxy에서 무거운 작업**: 모든 요청 앞에서 도므로 외부 호출·DB 조회를 넣으면 전체 응답이 느려진다.

## 실무에서 마주친 맥락
- [[2026-12-09]] — 프레임워크 업그레이드에서 middleware 런타임 변화와 경로 차단을 다룸
- [[2026-12-14]] — middleware/proxy로 특정 경로 접근을 막는 방식 검토
- [[2026-12-16]] — 메이저 업그레이드 직후 10MB 넘는 첨부를 올리는 저장만 실패하고 백엔드에 기록이 없던 장애의 원인으로 확인, 한도 상향·화면 사전 안내

## 복습 질문
- proxy가 설정된 앱에서 요청 본문 크기 한도가 생기는 이유는? 한도를 넘으면 백엔드 로그에는 어떻게 보이나?
- 본문 한도를 무제한으로 두면 어떤 위험이 있나?
- Next.js 16으로 올릴 때 `middleware.ts`와 관련 설정은 각각 무엇으로 바뀌나?

## 공식 문서
- https://nextjs.org/docs/app/api-reference/file-conventions/proxy
- https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites
- https://nextjs.org/docs/app/guides/upgrading/version-16
