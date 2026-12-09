---
title: jwt
category: cs/security
tags: [security, authentication, token, jwt, access-token, refresh-token]
status: 🔴
version: 공통 (RFC 7519)
aliases: [JWT, JSON Web Token, 액세스 토큰, 리프레시 토큰, access token, refresh token, 토큰 폐기, token revoke]
created: 2026-12-09
updated: 2026-12-09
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

## 복습 질문
- JWT의 payload를 서명 키 없이 읽을 수 있는 이유는? 그러면 서명은 무엇을 보장하나?
- 로그아웃했는데도 이전 access token으로 API가 호출되는 이유와, 이를 막는 방법 두 가지는?
- `decode`와 `verify`는 각각 언제 써야 하나?

## 공식 문서
- https://datatracker.ietf.org/doc/html/rfc7519
- https://jwt.io/introduction
