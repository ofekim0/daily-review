---
title: shared-secret-header-auth
category: cs/security
tags: [security, authentication, server-to-server, api-key, header, secret]
status: 🔴
version: 공통
aliases: [서버 간 공유 비밀 헤더 인증, 공유 비밀 헤더, API 키 헤더, 서버 토큰 헤더, pre-shared key, service token, 서버 간 인증]
created: 2026-12-21
updated: 2026-12-21
verified: false
---

# 서버 간 공유 비밀 헤더 인증

## 한 줄 정의
두 서버가 **미리 나눠 가진 비밀 값**을 요청 헤더에 실어 보내고, 받는 서버가 그 값을 비교해 "우리 서버가 보낸 요청"임을 확인하는 가장 단순한 서버 간 인증 방식이다.

## 핵심 원리
- **언제 쓰나**: 사용자 로그인 세션이 없는 서버 호출.
  - 예: 외부 사이트가 결과를 보내는 콜백 라우트 → 우리 프론트 서버(Next.js API 라우트)가 백엔드에 "이력 상태 갱신" 요청. 사용자 토큰이 없으니 "프론트 서버라는 것"만 증명하면 된다.
- **구조**
  - 비밀 값은 양쪽 서버의 **환경변수**에만 둔다(브라우저 번들·저장소·코드에 넣지 않음). → [[environment-variables]]
  - 보내는 쪽: `X-Some-Server-Token: <비밀>` 헤더 첨부.
  - 받는 쪽: 헤더 값과 자기 환경변수 값을 비교, 다르면 401/403. → [[http-401-403]]
- **증명하는 것과 못 하는 것**
  - 증명: "비밀을 아는 쪽이 보냈다" (= 우리 서버).
  - 못 함: 어느 **사용자**를 대신한 요청인지, 요청 내용이 정당한지. 그래서 이 인증을 통과한 API는 받는 쪽에서 범위를 좁게 둔다(정해진 행 상태만 바꾸기 등).
- **비밀이 브라우저로 나가면 끝**: 브라우저에서 직접 부르는 API에 이 방식을 쓰면 누구나 개발자도구로 값을 본다. 반드시 서버 → 서버 호출에서만 쓴다.
- **더 강한 대안**: 요청마다 서명(HMAC, 시간·nonce 포함 → [[replay-attack]]), mTLS, 짧은 수명 토큰(OAuth client credentials), 네트워크 단 IP 허용 목록(→ [[api-gateway]])과 함께 쓰기.

## 예시
```ts
// 보내는 쪽 (서버 코드, 브라우저에서 실행되지 않음)
const serverHeaders = () =>
  process.env.SERVER_TOKEN ? { 'X-Server-Token': process.env.SERVER_TOKEN } : undefined;

await fetch(`${process.env.API_BASE}/logs/state`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json', ...serverHeaders() },
  body: JSON.stringify({ id, state: 'S' }),
});

// 받는 쪽 (Node) — 길이 노출·타이밍 차이를 줄이는 비교
import { timingSafeEqual } from 'node:crypto';
function isValidServerToken(received: string | undefined): boolean {
  const expected = process.env.SERVER_TOKEN;
  if (!expected || !received) return false;          // 설정 누락이면 차단 (fail-closed)
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
```

## 자주 하는 실수 / 주의점
- **환경변수가 없으면 헤더를 안 붙이고 그대로 호출**: 보내는 쪽은 괜찮지만, 받는 쪽이 "값이 없으면 통과"로 짜여 있으면 인증이 꺼진다. 받는 쪽은 설정 누락 시 차단해야 한다. → [[fail-closed]]
- **`NEXT_PUBLIC_` 접두사로 비밀을 둠**: 브라우저 번들에 들어간다.
- **git에 추적되는 env 파일에 비밀 값 저장**: 저장소 접근 권한이 있는 사람이면 누구나 값을 알게 되고, 히스토리에서 지우기도 어렵다. 배포 환경의 변수 설정으로 넣는다.
- **비밀을 로그에 출력**: 요청 헤더 전체를 로그로 찍으면 비밀이 남는다.
- **교체 계획 없음**: 비밀이 새면 양쪽을 동시에 바꿔야 한다. 두 값을 잠시 모두 허용하는 식의 교체 절차를 정해 둔다.
- **이 헤더 하나로 넓은 권한**: 통과하면 아무 데이터나 바꿀 수 있는 API는 위험하다. 엔드포인트별 허용 동작을 좁힌다.

## 실무에서 마주친 맥락
- [[2026-12-10]] — 인증 없이 열려 있던 이력 적재·상태 갱신 API를 서버 토큰 헤더로 보호. 비밀 값이 git 추적되는 env 파일에 들어간 점을 확인 사항으로 남김
- [[2026-12-15]] — 서버리스 발신 IP가 고정되지 않는 환경에서 IP 허용 목록과 키 인증을 함께 쓰는 방안 검토
- [[2026-12-21]] — 외부 화면 결과를 받는 콜백 라우트에서 같은 서버 토큰 헤더로 백엔드 이력 상태를 갱신하도록 구현

## 복습 질문
- 공유 비밀 헤더 인증은 "누가" 보냈는지를 어디까지 증명하나? 사용자 단위 권한을 대신할 수 있나?
- 받는 쪽에서 환경변수가 비어 있을 때 통과시키면 어떤 일이 생기나?
- 비밀이 노출됐다면 어떤 순서로 교체해야 서비스가 끊기지 않나?

## 공식 문서
- https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Authorization
- https://nodejs.org/api/crypto.html
