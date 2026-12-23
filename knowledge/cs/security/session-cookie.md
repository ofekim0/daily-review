---
title: session-cookie
category: cs/security
tags: [security, session, cookie, authentication, httponly, samesite]
status: 🔴
version: 공통
aliases: [세션 쿠키, 서버 세션, 세션 ID, HttpOnly, Secure, SameSite, 기기 쿠키, 기억된 기기, remember device, 세션 저장소]
created: 2026-12-23
updated: 2026-12-23
verified: false
---

# 서버 세션과 세션 쿠키

## 한 줄 정의
**인증 기록은 서버가 보관하고, 브라우저에는 그 기록을 찾는 무작위 번호만 쿠키로 주는** 로그인 유지 방식.

## 핵심 원리
- **쿠키 값에는 뜻이 없다**: 쿠키는 `a8f3...` 같은 난수다. 누구인지, 언제 인증했는지, 무엇을 할 수 있는지는 서버 저장소에 있다.
- **흐름**: 인증 성공 → 서버가 난수를 만들고 `난수 → {사용자, 인증 시각, 만료}`를 저장 → `Set-Cookie`로 난수 전달 → 이후 브라우저가 자동으로 쿠키를 보냄 → 서버가 저장소에서 찾아 확인.
- **서버가 끊을 수 있다**: 저장소의 기록을 지우면 그 쿠키는 바로 무효다. 서명만 확인하는 토큰(→ [[jwt]])은 만료 전에 끊으려면 별도 장치가 필요하다.
- **서버가 여러 대이거나 서버리스면 공용 저장소가 필요하다**: 메모리에 두면 다음 요청이 다른 인스턴스로 갔을 때 찾지 못한다. DB나 Redis 같은 곳에 둔다.

### 쿠키 속성
| 속성 | 하는 일 | 막지 못하는 것 |
|---|---|---|
| `HttpOnly` | 자바스크립트가 쿠키를 읽지 못하게 함 | 악성 스크립트가 그 페이지에서 요청을 보내는 것 |
| `Secure` | HTTPS에서만 전송(localhost는 예외인 브라우저가 있음) | 서버 쪽 유출 |
| `SameSite=Lax` | 다른 사이트에서 시작된 POST 등에 쿠키를 붙이지 않음. 링크로 이동하는 GET에는 붙음 | 같은 사이트 안의 공격 |
| `Max-Age` | 브라우저가 쿠키를 지우는 시점 | **서버 쪽 만료.** 서버도 따로 확인해야 함 |

### "기억된 기기"와 "로그인 상태"는 다르다
- 하나의 값으로 둘을 겸하면, 오래 두어야 편한 값이 곧 오래가는 통행증이 된다. 둘로 나누면 편의와 보안을 함께 얻을 수 있다.

| | 기기 쿠키 | 세션 쿠키 |
|---|---|---|
| 뜻 | 이 브라우저에서 전에 본인인증을 했다 | 지금 확인을 통과했다 |
| 수명 | 김(예: 며칠) | 짧음(예: 30분) |
| 이것만으로 되는 일 | **간단한 확인 화면을 띄우는 것뿐** | 허용된 조회 |

- 기기 쿠키가 있으면 생년월일 같은 간단한 확인을 받고, 서버가 맞다고 판정하면 세션 쿠키를 준다. 결제수단 변경처럼 민감한 동작은 본인인증을 다시 받는다.
- 생년월일은 남이 알 수 있는 값이다. **기기 쿠키와 함께일 때만** 의미가 있고, 틀린 횟수도 서버가 세어야 한다.

## 예시
```ts
import { randomBytes } from 'node:crypto';

// 인증 성공 후: 기록은 서버에, 브라우저에는 난수만
async function startSession(res: Response, userId: string) {
  const id = randomBytes(32).toString('base64url');
  await store.set(`session:${id}`, { userId, scope: 'read', expiresAt: Date.now() + 30 * 60_000 });
  res.headers.append(
    'Set-Cookie',
    `sid=${id}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=1800`,
  );
}

// 요청마다: 만료와 대상까지 서버 기록으로 판단
async function requireSession(sid: string | undefined) {
  const session = sid ? await store.get(`session:${sid}`) : null;
  if (!session || session.expiresAt < Date.now()) throw new Error('UNAUTHENTICATED');
  return session;
}
```

## 자주 하는 실수 / 주의점
- **쿠키에 이름·권한을 그대로 저장**: 사용자가 바꿀 수 있다. 서명하거나 서버 기록을 본다.
- **세션이 있다는 것만 확인**: 세션의 사용자와 요청 대상(주문·계약 번호)이 맞는지도 봐야 한다. → [[idor]]
- **로그인 전후에 같은 세션 번호 사용(세션 고정)**: 공격자가 미리 심어 둔 번호로 피해자가 로그인할 수 있다. 인증에 성공하면 번호를 새로 발급한다.
- **HttpOnly면 안전하다고 단정**: 값을 훔치기 어려워질 뿐 XSS 자체를 막지는 않는다.
- **외부 인증 창을 다녀오면 쿠키가 없을 수 있음**: 다른 앱이나 인앱 브라우저로 넘어가면 쿠키 저장소가 달라질 수 있다. 실기기에서 확인한다.

## 실무에서 마주친 맥락
- [[2026-12-23]] — 본인인증 결과 번호를 브라우저에 며칠간 보관하던 구조를, 인증 생략 편의는 유지하면서 서버 기록과 무작위 쿠키로 바꾸는 방안 설계

## 복습 질문
- 쿠키 값이 난수뿐인데 서버는 어떻게 사용자를 아나?
- 기기 쿠키와 세션 쿠키를 하나로 합치면 어떤 문제가 생기나?
- `Max-Age`를 설정했는데도 서버에서 만료를 확인해야 하는 이유는?

## 공식 문서
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie
- https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
