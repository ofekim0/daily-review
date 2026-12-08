---
title: idor
category: cs/security
tags: [security, authorization, idor, access-control]
status: 🔴
version: 공통
aliases: [IDOR, Insecure Direct Object Reference, 안전하지 않은 직접 객체 참조, URL 번호 바꿔서 남의 데이터 보기, 객체 단위 권한 검사 누락, BOLA]
created: 2026-12-08
updated: 2026-12-08
verified: false
---

# IDOR (Insecure Direct Object Reference)

## 한 줄 정의
요청에 들어온 ID(주소의 숫자, 쿼리 값 등)로 데이터를 꺼내면서 **"이 사람이 이 데이터를 볼 권한이 있는가"를 확인하지 않아**, ID만 바꾸면 남의 데이터에 접근되는 취약점.

## 핵심 원리
- 인증(누구인가)과 인가(무엇을 해도 되는가)는 별개다. 로그인을 했어도, 로그인을 안 했어도 **객체마다** 소유·권한 검사가 필요하다.
- 순번 ID(`/result/1001` → `/result/1002`)는 추측이 쉬워서 피해가 커진다. 하지만 추측하기 어려운 ID로 바꾸는 것은 **완화책일 뿐 해결책이 아니다**. 근본 해결은 서버에서 권한을 검사하는 것이다.
- 로그인 없이 열어야 하는 공개 링크(문자로 보내는 결과 링크 등)는 "링크 자체가 권한"이 된다. 따라서 링크에 추측 불가능하고 만료되는 토큰을 넣고, 서버가 그 토큰과 대상 객체가 일치하는지 확인해야 한다.
- 검사는 반드시 **서버**에서 한다. 프런트에서 버튼을 숨기는 것은 보안이 아니다.
- API 관점에서는 OWASP API Top 10의 BOLA(Broken Object Level Authorization)와 같은 문제다.

## 예시
```ts
// ❌ 취약: id만 있으면 누구의 상담이든 반환
app.get('/api/quotes/:id', async (req, res) => {
  const quote = await db.quote.findById(req.params.id);
  res.json(quote);
});

// ✅ 로그인 사용자: 소유자 조건을 쿼리에 포함
app.get('/api/quotes/:id', requireLogin, async (req, res) => {
  const quote = await db.quote.findOne({ id: req.params.id, ownerId: req.user.id });
  if (!quote) return res.status(404).end(); // 존재 여부도 흘리지 않음
  res.json(quote);
});

// ✅ 공개 링크: 추측 불가 토큰 + 만료 + 대상 일치 확인
app.get('/public/quotes/:token', async (req, res) => {
  const link = await db.shareLink.findOne({ token: req.params.token });
  if (!link || link.expiresAt < new Date()) return res.status(404).end();
  const quote = await db.quote.findById(link.quoteId);
  res.json(maskPersonalInfo(quote)); // 공개 화면은 필요한 필드만, 민감정보는 마스킹
});
```

## ID 링크 → 토큰 링크로 바꿀 때 함께 봐야 할 것
이미 ID가 든 링크가 고객에게 나가 있는 상태에서 토큰 방식으로 바꾸면, "보안 수정"과 "이미 나간 링크" 사이의 충돌을 처리해야 한다.
- **이미 나간 옛 링크**: 바로 막으면 고객이 받은 링크가 전부 깨진다. 흔한 방법은 "실제로 발송된 적 있는 (상담, 견적) 짝만 허용 목록에 넣고, 일정 기간 뒤 막는 것(유예)". 허용 목록을 만들 때 **모든 발송 경로**(문자, 알림톡 등)의 기록을 다 읽는지 확인해야 한다. 한 경로만 읽으면 다른 경로로 나간 링크가 배포 직후 깨진다.
- **토큰은 "누가 열 수 있는가"만 해결한다**: 링크를 정당하게 받은 사람에게 응답으로 무엇을 보여 줄지는 별개 문제다. 공개 응답에서 화면에 안 쓰는 민감 필드(주민번호 전체, 첨부 목록, 내부 메시지 등)를 빼는 작업은 토큰 전환과 따로 해야 한다.
- **링크를 다시 보낼 때**: 토큰 링크로 연 화면에는 주소에 ID가 없으므로, 재발송용 토큰을 만들 때 쓸 ID를 조회 응답에서 가져와야 한다. 이때 서버는 "이 토큰으로 연 사람이 다시 발급할 권한이 있는가"를 따로 검사해야 한다.
- **배포 순서**: 프론트(토큰 링크 생성)와 백엔드(토큰 발급·검증)가 함께 바뀌므로, 둘 중 하나만 먼저 나간 시간 동안 어떻게 동작하는지 정해 둬야 한다. → [[backward-compatible-deploy]]

## 자주 하는 실수 / 주의점
- "목록 API에는 권한 검사가 있으니 상세 API도 안전하다"고 가정한다. 상세·수정·삭제·다운로드 API마다 따로 검사해야 한다.
- 프런트 라우트 가드(로그인 안 하면 화면 이동)만 있고 API는 열려 있다. 공격자는 API를 직접 호출한다.
- 공개 링크에 DB 순번 ID를 그대로 쓴다.
- 응답에 화면에서 쓰지 않는 민감 필드(주민번호, 전화번호 등)까지 통째로 내려준다. 화면에 안 보여도 네트워크 탭에서는 보인다.
- 403과 404 중 무엇을 줄지: 남의 객체에 403을 주면 "그 ID가 존재한다"는 정보를 흘린다. 보통 404로 통일한다.

## 실무에서 마주친 맥락
- [[2026-12-04]] — 보안 점검 목록의 "로그인 없이 공개 상세 조회" 항목을 코드와 대조하며 범위 검사 부재를 확인
- [[2026-12-08]] — 고객에게 보내는 결과 링크를 ID 방식에서 토큰 방식으로 바꾸는 작업을 검토하며 옛 링크 유예·응답 축소·배포 순서를 정리

## 복습 질문
- ID를 UUID처럼 추측하기 어렵게 바꾸면 IDOR가 해결되는가? 왜 아닌가?
- 로그인 없이 열리는 결과 링크를 안전하게 만들려면 서버에서 무엇을 확인해야 하나?
- AI가 만든 상세 조회 API를 리뷰할 때 쿼리에서 무엇을 먼저 봐야 하나?

## 공식 문서
- https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html
- https://owasp.org/Top10/A01_2021-Broken_Access_Control/
