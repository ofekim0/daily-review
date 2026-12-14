---
title: sso
category: cs/security
tags: [security, authentication, sso, one-time-token]
status: 🔴
version: 공통
aliases: [SSO, Single Sign-On, 싱글 사인온, 통합 로그인, 키 방식 로그인, 일회용 키 로그인]
created: 2026-12-04
updated: 2026-12-14
verified: false
---

# SSO (Single Sign-On)

## 한 줄 정의
한 시스템에서 로그인한 사용자를 다른 시스템이 **비밀번호를 다시 묻지 않고**, 믿을 수 있는 증표(토큰·키)로 로그인시키는 방식.

## 핵심 원리
- 시스템 A(출발지)와 시스템 B(도착지)가 **같은 신뢰 지점**을 공유한다. 보통 "증표를 발급하는 곳"과 "증표를 검증하는 곳"이 같은 저장소나 같은 서명 키를 본다.
- 일회용 키 방식의 흐름:
  1. A의 프런트가 로그인 토큰으로 A의 서버에 키를 요청한다.
  2. A의 서버가 토큰에서 사용자를 확인하고, 공용 발급처에서 키를 받아 돌려준다(키는 저장소에 기록됨).
  3. A의 프런트가 `B/sso?key=...` 로 이동한다.
  4. B의 서버가 저장소에서 키를 찾아 검증하고(유효 시간·사용 여부), 자기 세션을 만든다.
- **ID만 넘기는 방식(bypass)과의 차이**: `?id=사번`은 누구나 URL을 조작해 남의 ID로 들어갈 수 있다. 키 방식은 서버만 발급할 수 있고 짧게·한 번만 쓰이므로 조작이 어렵다.
- 키의 안전성 조건: 추측 불가(충분히 긴 난수), 짧은 만료, 1회 사용, 발급자와 사용자의 일치.
- **브라우저에서 암호화한 ID는 키가 아니다**: 프런트 코드에 들어 있는 고정 암호화 키(와 IV)로 사용자 ID를 암호화해 넘기는 방식은, 번들을 열면 키가 보이므로 누구나 임의 ID의 값을 만들 수 있다. 결국 `?id=사번` 방식과 같은 수준이다. 증표는 반드시 **서버가 발급**하고(서명 또는 저장소 기록), 만료·1회 사용을 서버가 검사해야 한다.
- **발급처와 검증처가 같은 저장소를 보는지**: 발급처가 운영 저장소에만 키를 기록하면, 개발 환경의 도착지 서버는 개발 저장소에서 찾으므로 키를 못 찾는다. 환경별로 어디에 기록하고 어디서 찾는지 짝을 확인한다.

## 예시
```ts
// 출발지 프런트: 서버에 키를 받아 도착지로 이동
async function openPartnerApp(token: string) {
  const res = await fetch('/api/sso-key', {
    method: 'POST',
    headers: { Authorization: token },
  });
  if (!res.ok) throw new Error('키 발급 실패');
  const { key } = await res.json();
  window.location.href = `https://partner.example.com/sso?key=${encodeURIComponent(key)}`;
}

// 도착지 서버(개념)
async function ssoLogin(key: string) {
  const row = await db.findKey(key);           // 같은 저장소를 봐야 함
  if (!row || row.used || row.expiresAt < Date.now()) throw new Unauthorized();
  await db.markUsed(key);
  return createSession(row.userId);
}
```

## 자주 하는 실수 / 주의점
- **발급 환경과 검증 환경 불일치**: 운영에서 발급한 키를 개발 서버가 개발 DB에서 찾으면 "키 없음"이 된다. 코드가 맞아도 환경 조합이 틀리면 실패한다.
- 키를 URL 쿼리로 넘기므로 브라우저 기록·서버 로그에 남는다 → 1회 사용·짧은 만료가 필수.
- 세션이 만료되면 도착지는 스스로 재로그인할 수 없다(키가 없음). 출발지로 돌려보내 새 키를 받게 해야 한다.
- 키 실패 사유(무효·만료·차단)를 오류코드로 구분해 사용자에게 보여 주지 않으면 "알 수 없는 오류"만 남는다.

## 실무에서 마주친 맥락
- [[2026-12-04]] — 앱에서 다른 서비스로 진입할 때 ID 전달 방식을 일회용 키 방식으로 전환
- [[2026-12-14]] — 보안 점검에서 프런트 번들의 고정 키로 ID를 암호화해 SSO URL을 만드는 방식이 지적됨, 키 발급·검증 저장소 구조 재확인

## 복습 질문
- `?id=사용자ID` 로 로그인시키는 방식이 왜 위험한가?
- 키를 발급한 서버와 검증하는 서버가 서로 다른 DB를 보면 어떤 일이 생기나?
- 도착지에서 세션이 만료되면 왜 출발지로 돌려보내야 하나?
- 브라우저에서 고정 키로 암호화한 ID를 넘기는 방식이 왜 `?id=` 방식과 다를 바 없나?

## 공식 문서
- https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
- https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
