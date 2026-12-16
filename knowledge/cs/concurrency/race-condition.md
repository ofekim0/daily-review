---
title: race-condition
category: cs/concurrency
tags: [concurrency, async, promise, race-condition, deduplication, double-click]
status: 🔴
version: 공통
aliases: [경쟁 상태, 레이스 컨디션, 동시 요청, 중복 요청, 요청 합치기, in-flight dedup, 중복 클릭 방지]
created: 2026-12-16
updated: 2026-12-16
verified: false
---

# 경쟁 상태 (Race Condition)

## 한 줄 정의
여러 작업이 같은 자원(상태·토큰·DB 행)을 **거의 동시에** 다룰 때, 결과가 **어느 쪽이 먼저 끝나느냐**에 따라 달라지는 버그.

## 핵심 원리
- 자바스크립트는 단일 스레드지만 `await` 지점마다 다른 코드가 끼어든다. "읽기 → (await) → 쓰기" 사이에 다른 호출이 같은 값을 읽으면 경쟁 상태가 생긴다.
- 프론트에서 흔한 모양 세 가지:
  1. **같은 요청이 두 번 나감**: 버튼 연타, 두 곳(주기 타이머·페이지 이동 훅)이 같은 갱신을 따로 호출.
  2. **늦게 온 응답이 최신 값을 덮음**: 검색어 A → B 순서로 요청했는데 A 응답이 늦게 와서 화면이 A 결과가 됨.
  3. **1회용 값의 이중 사용**: refresh token·인증 ticket처럼 서버가 한 번만 받는 값을 두 요청이 동시에 쓰면 두 번째는 거절된다 → 정상 사용자가 로그아웃.
- 대응은 "어떤 순서로 끝나도 결과가 같게" 만드는 것이다.
  - **진행 중 요청 공유(합치기)**: 같은 키의 요청이 진행 중이면 새로 보내지 않고 **그 Promise를 같이 기다린다**. 응답이 오면 비운다.
  - **잠금 플래그**: `useRef` 플래그로 진행 중이면 무시(중복 클릭). `useState`는 다음 렌더 전까지 값이 안 바뀌어 같은 이벤트 루프 내 연타를 못 막는다.
  - **최신 요청만 반영**: 요청마다 번호를 붙이거나 `AbortController`로 이전 요청을 취소.
  - **서버에서 보장**: 중복 저장은 결국 서버(유니크 제약, 1회 사용 기록)가 막아야 한다. 프론트 방지는 사용자 경험용이다.

## 예시
```ts
// 진행 중 요청 공유: 같은 토큰으로 동시에 불리면 요청은 한 번만
let inflight: { key: string; promise: Promise<Tokens> } | null = null;

function refreshOnce(refreshToken: string): Promise<Tokens> {
  if (inflight?.key === refreshToken) return inflight.promise;

  const promise = fetch('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  })
    .then((r) => (r.ok ? r.json() : Promise.reject(r)))
    .finally(() => {
      if (inflight?.promise === promise) inflight = null; // 내 요청일 때만 비운다
    });

  inflight = { key: refreshToken, promise };
  return promise;
}

// 중복 클릭 방지: ref는 즉시 바뀐다
const sendingRef = useRef(false);
async function onSend() {
  if (sendingRef.current) return;
  sendingRef.current = true;
  try { await send(); } finally { sendingRef.current = false; }
}
```

## 자주 하는 실수 / 주의점
- **합친 요청의 실패도 공유된다**: 첫 요청이 실패하면 기다리던 호출 모두 실패를 받는다. 실패 처리(로그아웃 등)가 호출부마다 중복 실행되지 않는지 본다.
- **모듈 전역 변수의 범위**: 브라우저에서는 탭 하나 안에서만 공유된다(다른 탭은 별도). 서버 코드(SSR)에서 모듈 전역에 요청 상태를 두면 **다른 사용자 요청끼리 섞일 수 있다**.
- **`finally`에서 무조건 비우기**: 그 사이 새 요청이 들어와 교체됐다면 남의 요청을 지운다. "내 Promise일 때만" 비운다.
- **디바운스로 해결했다고 착각**: 시간 간격만 늘릴 뿐 느린 네트워크에서는 여전히 겹친다.
- **"1회용이 아니니 괜찮다"**: 지금은 서버가 같은 값을 여러 번 받아도, 보안 강화로 1회용(rotation)이 되는 순간 버그가 된다. → [[jwt]], [[replay-attack]]

## 실무에서 마주친 맥락
- [[2026-12-09]] — 동시 요청에서 카운터 갱신이 겹치는 문제를 다룸
- [[2026-12-16]] — 고객 자동로그인이 두 군데에서 같은 refresh token으로 동시에 나갈 수 있어, 진행 중 요청을 하나로 합침. SMS 발송 버튼 중복 클릭은 ref 플래그로 방지

## 복습 질문
- 단일 스레드인 자바스크립트에서 경쟁 상태가 생기는 지점은 어디인가?
- 중복 클릭 방지에 `useState` 대신 `useRef`를 쓰는 이유는?
- refresh token이 1회용으로 바뀌면 동시 갱신 요청 두 개는 어떤 결과가 되나? 프론트에서 어떻게 막나?

## 공식 문서
- https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise
- https://developer.mozilla.org/en-US/docs/Web/API/AbortController
- https://react.dev/learn/synchronizing-with-effects#fetching-data
