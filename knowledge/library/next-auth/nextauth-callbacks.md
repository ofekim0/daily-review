---
title: nextauth-callbacks
category: library/next-auth
tags: [next-auth, authjs, authentication, session, jwt, callbacks]
status: 🔴
version: NextAuth v5 (Auth.js) beta, JWT 세션 전략 기준. v4도 콜백 구조는 같음
aliases: [NextAuth 콜백, Auth.js callbacks, jwt 콜백, session 콜백, events.signOut, useSession, getSession, auth()]
created: 2026-12-10
updated: 2026-12-10
verified: false
---

# NextAuth 콜백 (jwt · session · events)

## 한 줄 정의
NextAuth가 세션을 만들고 꺼낼 때 끼어들 수 있는 함수들. **`jwt` 콜백은 "쿠키에 무엇을 저장할지"**, **`session` 콜백은 "화면에 무엇을 보여 줄지"**, **`events`는 "일이 일어난 뒤 부가 작업"**을 정한다.

## 핵심 원리
- **JWT 세션 전략**에서 NextAuth는 세션 정보를 서버 DB가 아니라 **암호화된 쿠키**(NextAuth 자체 JWT, `AUTH_SECRET`으로 암호화)에 담는다. 이 쿠키는 브라우저가 열어 볼 수 없다.
  - 백엔드가 준 access/refresh 토큰(별개의 JWT)도 보통 이 쿠키 안에 넣어 둔다. "백엔드 JWT"와 "NextAuth 쿠키 토큰"은 서로 다른 것이다.
- **`jwt({ token, user, trigger })`** — 서버에서만 실행.
  - 최초 로그인 때 `user`가 들어온다 → 여기서 반환한 객체가 쿠키에 저장된다.
  - 이후 세션을 읽을 때마다 다시 불린다 → access 만료를 확인하고 재발급하는 코드를 흔히 여기에 둔다.
  - 반환값이 곧 다음 쿠키 내용이다. 단, **쿠키를 다시 쓸 수 있는 요청**(라우트 핸들러 `/api/auth/session` 등)에서만 저장된다. 서버 컴포넌트의 `auth()` 호출처럼 응답 쿠키를 쓸 수 없는 곳에서는 바뀐 값이 버려지고 다음에 또 계산된다.
- **`session({ session, token })`** — 쿠키 토큰에서 **클라이언트에 내보낼 모양**을 만든다. 여기서 반환한 것이 `useSession()`·`getSession()`·`auth()`의 결과다. 쿠키에 없는 값을 꺼낼 수는 없으므로, 필요한 값은 먼저 `jwt` 콜백에서 토큰에 넣어 둬야 한다.
- **`events.signOut` 등** — 반환값이 흐름에 영향을 주지 않는 알림용. 로그아웃이 여러 곳(`signOut()` 호출부)에서 일어나도 **한 곳**에서 부가 작업(예: 백엔드에 토큰 폐기 요청)을 할 수 있다.
- **클라이언트에서 세션 읽기**
  - `useSession()`: React 상태. 페이지 로드·창 포커스 복귀 등 정해진 때만 갱신된다 → 오래 열어 둔 화면에서는 **값이 낡을 수 있다**.
  - `getSession()`: 호출할 때마다 `/api/auth/session`을 요청 → 서버에서 `jwt` 콜백이 돌아 필요하면 재발급까지 한 **최신 값**을 받는다.

## 예시
```ts
// auth.config.ts (개념 예시)
export default {
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // 최초 로그인: 백엔드 토큰 + 화면용 정보를 쿠키에 저장
        const profile = await fetchProfile(user.accessToken); // 실패하면 undefined
        return { ...token, accessToken: user.accessToken, refreshToken: user.refreshToken, profile };
      }
      if (isExpired(token.accessToken)) {
        return refresh(token); // 새 access 로 교체한 토큰을 반환 → 쿠키 갱신
      }
      return token;
    },
    async session({ session, token }) {
      // 쿠키 토큰 → 화면용 모양. accessToken 처럼 클라이언트에 줄 것만 고른다
      return { ...session, user: { ...session.user, ...(token.profile ?? {}) }, accessToken: token.accessToken };
    },
  },
  events: {
    async signOut(message) {
      // 로그아웃이 어디서 일어나든 여기 한 곳에서 서버에 폐기 요청
      if ('token' in message && message.token) await revoke(message.token.refreshToken);
    },
  },
};

// 클라이언트: 오래 열린 화면에서 토큰을 외부로 넘길 때는 최신 값을 다시 받는다
const latest = await getSession();
const token = latest?.accessToken ?? session?.accessToken;
```

## 자주 하는 실수 / 주의점
- **`session` 콜백에서 값이 안 보인다** → `jwt` 콜백에서 토큰에 넣지 않았다. 두 콜백은 "저장 → 꺼내기" 순서다.
- **`jwt` 콜백 안의 느린 `await`**: 이 콜백은 세션을 읽을 때마다 실행될 수 있다. 외부 API 호출을 넣으면 로그인·페이지 응답이 그만큼 늦어지고, 실패 처리가 없으면 로그인 자체가 막힌다. 타임아웃과 "실패해도 계속" 처리를 둔다.
- **`auth()`(서버 컴포넌트)에서 토큰을 갱신해도 저장되지 않는다** → 재시도 시각 같은 상태를 토큰에 기록해 두는 설계는 쿠키가 저장되지 않는 경로에서 효과가 없다.
- **`session` 콜백에 refresh 토큰까지 내보냄** → 클라이언트 JS에서 읽힌다. 화면에 필요한 것만 내보낸다.
- **`useSession` 값을 그대로 외부(앱 브리지, 다른 서버)에 넘김** → 만료된 토큰일 수 있다. 직전에 `getSession()`으로 다시 받는다.
- `events`에서 던진 예외·지연이 로그아웃 체감 속도에 영향을 줄 수 있다. 부가 작업은 타임아웃을 짧게 두고 실패를 삼킨다.

## 실무에서 마주친 맥락
- [[2026-12-09]] — 로그아웃 시 서버 토큰 폐기 요청을 `events.signOut` 한 곳에 넣어 로그아웃 호출부를 고치지 않음
- [[2026-12-10]] — 토큰 payload에서 개인정보를 빼기 위해 사용자 정보를 별도 API로 받아 쿠키 토큰에 보관하고 session 콜백에서 기존 필드명으로 합침, 웹뷰 다운로드에 넘기는 토큰을 `getSession()`으로 최신화

## 복습 질문
- `jwt` 콜백과 `session` 콜백은 각각 언제 실행되고, 반환값은 어디로 가나?
- 서버 컴포넌트에서 `auth()`를 호출할 때 `jwt` 콜백이 토큰을 바꾸면 그 값은 저장되나? 그게 왜 문제가 될 수 있나?
- `useSession()` 값과 `getSession()` 값이 다를 수 있는 상황은?

## 공식 문서
- https://authjs.dev/reference/nextjs#callbacks
- https://authjs.dev/guides/refresh-token-rotation
- https://next-auth.js.org/configuration/callbacks
