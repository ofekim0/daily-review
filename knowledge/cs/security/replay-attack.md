---
title: replay-attack
category: cs/security
tags: [security, authentication, replay, nonce, session, one-time-token]
status: 🔴
version: 공통
aliases: [재전송 공격, 리플레이 공격, replay, 인증값 재사용, 1회용 토큰, nonce, 서버 세션 바인딩]
created: 2026-12-15
updated: 2026-12-15
verified: false
---

# 재전송 공격 (Replay Attack)

## 한 줄 정의
한 번 정상적으로 쓰인 인증값(토큰·인증 ID·서명된 요청)을 **가로채거나 주워서 그대로 다시 보내** 원래 사용자인 척하는 공격.

## 핵심 원리
- 서버가 "이 값이 유효한가"만 보고 **"이 값을 누가, 언제, 몇 번째로 쓰는가"를 보지 않으면**, 값을 가진 사람은 누구나 같은 요청을 다시 만들 수 있다. 값 자체가 통행증이 된다.
- 막는 방법은 값에 **제약을 붙이는 것**이다. 보통 아래를 섞어 쓴다.
  - **1회 사용(one-time)**: 서버가 사용 기록을 남겨 두 번째 사용을 거절한다.
  - **짧은 만료**: 발급·인증 시각을 서버가 기록하고 일정 시간이 지나면 거절한다. 시각은 반드시 **서버가 잰 값**이어야 한다(클라이언트가 보낸 시각은 조작 가능).
  - **바인딩**: 값을 특정 세션·기기·요청 대상에 묶는다. 다른 브라우저(쿠키 없음)나 다른 대상(다른 건 번호)으로 보내면 거절한다.
  - **nonce(사전 발급 난수)**: 서버가 먼저 난수를 발급하고, 인증 결과가 그 난수와 짝이 맞을 때만 인정한다. 서버가 발급하지 않은 흐름에서 생긴 인증값은 받지 않는다.
- 핵심 구조 변화는 **"클라이언트가 인증값을 들고 다니며 매번 제시" → "서버가 인증 상태를 들고 있고 클라이언트는 세션 식별자만 제시"** 이다. 인증값은 한 번 교환한 뒤 서버 안에서만 쓴다.

## 예시
```ts
// ❌ 인증 결과 ID를 브라우저에 오래 보관하고, 요청마다 다시 보내 서버가 외부 인증 서버에 재조회
//    → ID가 새면 누구든, 어느 PC에서든, 기간 내 몇 번이든 같은 사람으로 통과
await fetch('/api/apply', { method: 'POST', body: JSON.stringify({ authId: localStorage.getItem('authId'), ...form }) });

// ✅ 서버 세션에 묶고 1회 교환 (개념 예시)
// 1) 인증 시작 전: 서버가 nonce 발급 → 세션에 저장
// 2) 인증 완료 후: 클라이언트가 authId 제출 → 서버가 검증
async function exchange(session: Session, authId: string, nonce: string) {
  if (session.nonce !== nonce) throw new Error('발급하지 않은 흐름');
  if (await usedAuthIds.has(authId)) throw new Error('이미 사용된 인증');
  const result = await verifyWithProvider(authId); // 외부 인증 서버 조회
  await usedAuthIds.add(authId);                    // 1회 사용 기록
  session.identity = result;                        // 이후 요청은 세션만 본다
  session.certifiedAt = Date.now();                 // 만료 판단용 시각은 서버가 기록
}
```

## 자주 하는 실수 / 주의점
- **응답에서 민감값을 빼는 것 = 재전송 방지로 착각**: 응답 필드를 줄이면 노출은 줄지만, 인증값을 다시 보내 요청이 통과하는 구조는 그대로다.
- **출처 검사(Origin)·Referer로 막았다고 판단**: 브라우저 밖에서 보내는 요청은 헤더를 마음대로 넣는다. → [[origin-header]]
- **우리 서버만 막고 다른 경로를 남김**: 같은 인증값을 받는 **다른 서버 API**(직접 호출 가능한 백엔드)가 있으면 그쪽으로 재전송된다. 값을 받는 모든 경로를 나열해 확인한다.
- **"인증 생략(재인증 면제)" 정책이 인증값 재사용 위에 서 있는 경우**: 재전송을 막으면 생략 정책도 같이 다시 설계해야 한다. 순서를 거꾸로 하면 정상 사용자가 매번 인증을 다시 하게 된다.
- **만료 시각을 클라이언트 값으로 판단**: localStorage에 저장한 시각, 요청 본문의 시각은 조작 가능하다.

## 실무에서 마주친 맥락
- [[2026-12-14]] — 보안 점검에서 본인인증 결과 ID만으로 다른 PC에서도 호출이 통과한다는 지적을 받음(1차 조치로는 막히지 않음을 확인)
- [[2026-12-15]] — 인증 결과 ID를 브라우저에 장기 보관해 매 요청 재사용하던 구조를, 서버 세션 + 사전 nonce + 1회 교환으로 바꾸는 대안을 설계하고 독립 점검을 받음(다른 서버 직접 호출 경로가 남는다는 지적)

## 복습 질문
- 인증 결과 ID를 응답에서 빼지 않고도, 그 ID를 "1회용"으로 만들려면 서버에 무엇을 저장해야 하나?
- nonce는 1회 사용 기록과 무엇이 다른가? 각각 어떤 공격을 막나?
- 만료 판단에 쓰는 시각을 왜 서버가 기록해야 하나?

## 공식 문서
- https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- https://developer.mozilla.org/en-US/docs/Glossary/Nonce
- https://owasp.org/www-community/attacks/
