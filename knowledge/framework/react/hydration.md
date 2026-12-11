---
title: hydration
category: framework/react
tags: [react, ssr, hydration, useSyncExternalStore, nextjs]
status: 🔴
version: React 18+ (useSyncExternalStore는 18부터)
aliases: [하이드레이션, 수화, hydration mismatch, 하이드레이션 불일치, useSyncExternalStore, getServerSnapshot]
created: 2026-12-11
updated: 2026-12-11
verified: false
---

# 하이드레이션 (Hydration)

## 한 줄 정의
서버가 만든 HTML 위에 React가 브라우저에서 같은 컴포넌트를 한 번 더 실행해, 이벤트와 상태를 **붙이는** 과정. 이때 브라우저의 첫 렌더 결과는 서버 HTML과 같아야 한다.

## 핵심 원리
- 순서: 서버(또는 [[prerendering]])가 HTML 생성 → 브라우저가 HTML을 먼저 보여 줌 → JS 로드 → React가 컴포넌트를 다시 렌더해 기존 DOM과 맞춰 봄(하이드레이션) → 이후부터 일반 클라이언트 렌더.
- React는 하이드레이션 때 DOM을 새로 그리지 않고 **"서버 HTML이 내 결과와 같다"고 가정**하고 연결만 한다. 다르면 경고(hydration mismatch)가 나고, 그 부분을 클라이언트 결과로 다시 그리거나 엉뚱한 텍스트가 남을 수 있다.
- 불일치를 만드는 대표 원인: 렌더 중 `Date.now()`·`new Date()`, `Math.random()`, `window`·`localStorage` 읽기, 브라우저 언어·시간대에 따른 포맷.
- 해결 패턴: **하이드레이션까지는 서버와 같은 값**(보통 `null` → 자리표시)을 쓰고, 끝난 뒤 브라우저 값으로 다시 렌더한다.
  - `useEffect` + `useState`: 첫 렌더는 초깃값, effect에서 브라우저 값으로 set → 재렌더.
  - `useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)`: 서버 렌더와 하이드레이션 때는 `getServerSnapshot`, 그 뒤엔 `getSnapshot` 값을 쓴다. "서버 값과 브라우저 값이 다르다"는 의도가 코드에 드러난다.

## 예시
```tsx
'use client';
import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};            // 바뀜을 구독하지 않음(자정 넘김은 다루지 않음)
const getSnapshot = () => new Date().toLocaleDateString('sv-SE'); // 'YYYY-MM-DD' 문자열
const getServerSnapshot = () => null;        // 서버·하이드레이션 중에는 null

export function useToday(): string | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
```

## 자주 하는 실수 / 주의점
- **`getSnapshot`이 매번 새 객체를 반환한다**: `Object.is`로 비교하므로 `{ date }` 같은 새 객체면 무한 재렌더가 난다. 문자열·숫자 같은 원시값이나 캐시된 객체를 돌려준다.
- **`typeof window !== 'undefined'`로 분기해서 렌더한다**: 서버와 브라우저 첫 렌더가 달라져 오히려 불일치를 만든다.
- **`suppressHydrationWarning`으로 덮는다**: 경고만 숨길 뿐 값은 고쳐지지 않는다. 시각 표시처럼 정말 달라도 되는 텍스트 한 줄에만 쓴다.
- **자리표시 순간을 테스트가 잡는다**: 첫 화면은 항상 자리표시라, e2e에서 바로 단언하면 간헐 실패한다. 실제 콘텐츠가 나타날 때까지 기다린다.

## 실무에서 마주친 맥락
- [[2026-12-11]] — 사전 렌더링되는 홈의 카드 목록에 오늘 날짜가 필요해 `useSyncExternalStore`로 서버에서는 null, 브라우저에서만 날짜를 넣도록 구현

## 복습 질문
- 하이드레이션 때 브라우저 첫 렌더가 서버 HTML과 같아야 하는 이유는?
- `useSyncExternalStore`의 세 번째 인자 `getServerSnapshot`은 언제 쓰이나?
- 같은 목적을 `useEffect` + `useState`로 하면 무엇이 달라지나?

## 공식 문서
- https://react.dev/reference/react-dom/client/hydrateRoot
- https://react.dev/reference/react/useSyncExternalStore
