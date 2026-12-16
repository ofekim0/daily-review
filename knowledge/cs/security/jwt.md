---
title: jwt
category: cs/security
tags: [security, authentication, token, jwt, access-token, refresh-token]
status: 🔴
version: 공통 (RFC 7519)
aliases: [JWT, JSON Web Token, 액세스 토큰, 리프레시 토큰, access token, refresh token, 토큰 폐기, token revoke]
created: 2026-12-09
updated: 2026-12-16
verified: false
---

# JWT (JSON Web Token)

## 한 줄 정의
서버가 서명한 JSON 데이터를 문자열 하나(`header.payload.signature`)로 담은 토큰. 서버는 저장소를 찾지 않고 **서명만 검사해서** 누가 보낸 요청인지 믿는다.

## 핵심 원리
- **구조**: 점(`.`)으로 나뉜 세 부분.
  - header: 서명 알고리즘 (`{"alg":"HS256"}`)
  - payload: 담고 싶은 정보(claim). `sub`(사용자), `exp`(만료 시각, 초 단위 Unix 시간), `iat`(발급 시각), `jti`(토큰 고유 ID) 등
  - signature: header+payload를 비밀 키로 서명한 값
- **서명이지 암호화가 아니다.** header와 payload는 Base64URL 인코딩일 뿐이라 **누구나 디코딩해서 읽을 수 있다.** 서명은 "내용이 바뀌지 않았다"만 보장한다. → payload에 주민번호·전화번호 같은 개인정보를 넣으면 안 된다.
- **상태가 없다(stateless).** 서버는 발급한 토큰 목록을 기억하지 않는다. 그래서 **만료 전에 강제로 무효화(폐기)하기 어렵다.** 로그아웃해도 토큰 문자열을 가진 사람은 `exp`까지 계속 쓸 수 있다.
- 이를 줄이는 일반적인 구성:
  - **access token**: 수명이 짧다(분 단위). API 호출에 쓴다.
  - **refresh token**: 수명이 길다(일 단위). access가 만료되면 새 access를 받는 데만 쓴다.
  - 폐기가 필요하면 서버에 상태를 둔다: refresh 토큰을 DB에 저장해 두고 로그아웃 때 삭제(또는 폐기 표시), access는 `jti` 차단 목록(denylist)이나 사용자별 토큰 버전으로 막는다. 즉 "완전한 stateless"를 일부 포기하는 것이다.
### 개인정보는 토큰 밖으로: 사용자 정보 API
- 토큰에는 **식별자(`sub`)와 권한 판단에 필요한 최소 정보만** 넣고, 이름·전화번호처럼 화면 표시용 정보는 **로그인한 본인 정보를 돌려주는 API**(`GET /me` 류)로 따로 받는 것이 일반적이다. OpenID Connect의 **UserInfo 엔드포인트**가 같은 패턴이다(ID 토큰은 최소 claim, 나머지는 access token으로 UserInfo 조회).
- 받은 정보를 어디에 둘지가 다음 문제다. 브라우저 저장소에 평문으로 두면 토큰에서 뺀 의미가 줄어든다. 서버(BFF·Next 서버)가 받아 **암호화된 세션 쿠키**나 서버 세션에 보관하고, 화면에는 필요한 필드만 내보내는 방식이 흔하다.
- 이 API가 실패해도 로그인은 유지되게(타임아웃·재시도 간격·기존 값 유지) 설계해야 한다. 표시용 정보 하나 때문에 로그인이 막히면 안 된다.
- 기존 화면이 토큰 필드명을 직접 읽고 있다면, 새 API 응답을 **같은 필드명**으로 합쳐 내보내면 화면을 고치지 않고 전환할 수 있다. 배포는 "API 추가 → 프론트 전환 → 토큰에서 제거" 순서([[backward-compatible-deploy]]).

### 자동로그인: 고정 식별값이 아니라 refresh token으로
- "다시 로그인 없이 토큰 재발급"을 **사용자 고정 식별값**(주민번호 기반 CI, 회원 ID 등)만 받고 해 주면, 그 값을 아는 누구나 토큰을 받는다. 식별값은 바뀌지 않고 여러 곳에 저장·전달되므로 비밀이 아니다.
- 재발급은 서버가 발급한 **refresh token**으로만 한다. 만료되면(예: 14일) 본인인증부터 다시 — 의도된 불편이다.
- **refresh token rotation**: 재발급 때마다 새 refresh token을 주고 옛것은 무효화(1회용). 탈취된 토큰의 수명을 줄이지만, **같은 토큰으로 동시에 두 번 재발급을 요청하면 두 번째가 거절**돼 정상 사용자가 로그아웃된다. 진행 중 재발급 요청을 하나로 합쳐야 한다. → [[race-condition]]
- 전환 배포는 서버가 잠시 옛 방식·새 방식을 둘 다 받게 하고 프론트를 바꾼 뒤 옛 방식을 닫는다. → [[backward-compatible-deploy]]

- **decode vs verify**: 라이브러리의 `decode`는 서명을 확인하지 않고 payload만 읽는다. 받은 토큰을 믿어도 되는지 판단할 때는 반드시 `verify`(서명·만료 검사)를 써야 한다.

## 예시
```ts
import jwt from 'jsonwebtoken';

const SECRET = process.env.JWT_SECRET!;

// 발급: payload에는 식별자만, 개인정보는 넣지 않는다
const access = jwt.sign({ sub: 'user-123', jti: crypto.randomUUID() }, SECRET, { expiresIn: '15m' });

// 읽기만 (서명 확인 X) — 누가 만들었든 읽힌다
jwt.decode(access); // { sub: 'user-123', jti: '...', iat: ..., exp: ... }

// 검증 (서명·만료 확인 O) — 요청을 믿을지 판단할 때는 이것
try {
  const payload = jwt.verify(access, SECRET);
} catch {
  // 위조·만료 → 401
}

// 로그아웃 시 폐기: 서버에 상태를 둔다
async function logout(refreshToken: string, accessJti: string, accessExp: number) {
  await db.refreshTokens.delete({ token: hash(refreshToken) }); // refresh 재사용 차단
  await denylist.set(accessJti, accessExp);                     // 남은 수명 동안 access 차단
}
```

## 자주 하는 실수 / 주의점
- **payload에 개인정보 저장**: "토큰이니까 안전하겠지" → 브라우저 저장소·로그·네트워크 어디서든 디코딩된다.
- **로그아웃 = 쿠키 삭제로 끝**: 클라이언트에서 지워도 토큰 자체는 살아 있다. 탈취된 토큰은 만료까지 유효하다.
- **refresh 토큰을 요청 본문·URL에 담아 로그에 남김**: 서버 요청 로그가 본문이나 쿼리를 그대로 기록하면 토큰이 로그 파일에 평문으로 쌓인다. 무엇이 로그에 남는지 먼저 확인한다.
- **`decode` 결과로 권한 판단**: 서명 검사 없이 payload의 role을 믿으면 위조 토큰을 받아들인다.
- **만료 판단 단위 혼동**: `exp`는 초, `Date.now()`는 밀리초.

## 실무에서 마주친 맥락
- [[2026-12-09]] — 보안 점검 과제로 "로그아웃 후에도 토큰이 유효한 문제"와 "토큰 payload의 개인정보 제거" 작업플랜을 검토하고, 로그아웃 시 서버에 토큰 폐기를 요청하는 프론트 작업에 착수
- [[2026-12-10]] — 토큰 payload의 개인정보를 빼기 위해 사용자 정보 API로 받아 서버 측 암호화 쿠키에 보관하는 프론트 작업([[nextauth-callbacks]]), access 수명 단축에 맞춰 낡은 토큰이 외부로 넘어가는 경로 보완
- [[2026-12-16]] — 고정 식별값만으로 고객 토큰이 발급되던 자동로그인을 저장된 refresh token 기반으로 바꾸고, 동시 재발급 요청을 하나로 합침

## 복습 질문
- JWT의 payload를 서명 키 없이 읽을 수 있는 이유는? 그러면 서명은 무엇을 보장하나?
- 로그아웃했는데도 이전 access token으로 API가 호출되는 이유와, 이를 막는 방법 두 가지는?
- `decode`와 `verify`는 각각 언제 써야 하나?
- 자동로그인을 사용자 고정 식별값으로 처리하면 왜 위험한가? refresh token rotation을 켜면 프론트는 무엇을 조심해야 하나?
- 토큰에서 이름·전화번호를 뺐을 때 화면은 그 값을 어디서 받아야 하나? 받은 값은 어디에 보관하는 게 좋은가?

## 공식 문서
- https://datatracker.ietf.org/doc/html/rfc7519
- https://jwt.io/introduction
- https://openid.net/specs/openid-connect-core-1_0.html (5.3 UserInfo Endpoint)
