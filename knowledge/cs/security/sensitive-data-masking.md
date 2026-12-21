---
title: sensitive-data-masking
category: cs/security
tags: [security, privacy, masking, data-minimization, api-response, payment]
status: 🔴
version: 공통
aliases: [민감정보 마스킹, 민감정보 응답 최소화, 카드번호 마스킹, PAN masking, data minimization, 과도한 데이터 노출, excessive data exposure]
created: 2026-12-21
updated: 2026-12-21
verified: false
---

# 민감정보 마스킹과 응답 최소화

## 한 줄 정의
카드번호·주민번호 같은 민감정보는 **화면에서 가리는 것이 아니라, 브라우저로 내려가는 응답에서부터 빼거나 가려야** 한다. 응답에 원문이 있으면 화면 마스킹은 보안이 아니라 장식이다.

## 핵심 원리
- **화면 마스킹 ≠ 데이터 마스킹**
  - 화면에서 `1234 **** **** 5678`로 보여도 API 응답 JSON에 16자리가 있으면 개발자도구 Network 탭에서 그대로 보인다.
  - 공격자는 화면이 아니라 API를 직접 부른다. 다른 취약점(인증 우회, [[idor]])과 결합되면 남의 원문까지 얻는다.
- **어디서 가리나 — 브라우저에 닿기 전 마지막 서버**
  - 브라우저 → BFF(우리 서버) → 내부 GW/백엔드 구조라면, BFF가 받는 내부 응답은 브라우저에서 보이지 않는다. 그래서 BFF나 그보다 앞(GW)에서 가리면 원문이 브라우저로 나가지 않는다.
  - 가장 좋은 것은 **원천(원문을 가진 시스템)에서 아예 안 내려 주는 것**. 중간 단계가 많을수록 원문이 로그·캐시에 남을 기회가 늘어난다.
- **마스킹 규칙의 관례**: 카드번호(PAN)는 업계 관례상 앞 6자리(카드사 식별 BIN)·뒤 4자리까지만 보여 줄 수 있다. 유효기간·CVC는 더 민감하게 다룬다.
- **원문이 없어지면 화면 흐름이 바뀐다** — 마스킹은 보안 작업이지만 기능 변경을 부른다.
  - "기존 값 미리 채우기": 원문이 없으니 가린 값만 보여 주고, 고치면 처음부터 다시 입력.
  - "같은 카드인지 비교": 브라우저는 비교할 원문이 없으니 **서버가 판정**하고 결과 코드로 알려 준다.
  - "기존 값 그대로 다시 보내기": 원문 대신 **빈 값/생략 = 서버에 저장된 값 사용**이라는 약속을 서버와 맞춘다.
- **응답 최소화(data minimization)**: 화면에 안 쓰는 필드는 애초에 응답에 넣지 않는다. "프론트가 알아서 안 보여 주겠지"는 OWASP API Top 10의 *Broken Object Property Level Authorization*(구 Excessive Data Exposure)에 해당한다.

## 예시
```ts
// ❌ 서버가 원문을 내려 주고 화면에서만 가림
// 응답: { cardNo: "1234567812345678", expiry: "0830" }
const display = (cardNo: string) => cardNo.slice(0, 4) + ' **** **** ' + cardNo.slice(-4);

// ✅ 응답을 만드는 서버(BFF 등)에서 가려서 내려 줌
function maskPan(pan: string): string {
  const digits = pan.replace(/\D/g, '');
  if (digits.length < 13) return '*'.repeat(digits.length);
  return digits.slice(0, 6) + '*'.repeat(digits.length - 10) + digits.slice(-4);
}
function toClientCard(raw: { cardNo: string; expiry: string }) {
  return {
    cardNo: maskPan(raw.cardNo),          // "123456******5678"
    expiry: raw.expiry.slice(0, 2) + '**' // 연도 가림 "08**" (정책에 따라 아예 제외)
  };
}

// ✅ 원문을 모르는 상태에서 "번호는 그대로, 유효기간만 변경" 요청
// 약속: cardNo 를 빈 값으로 보내면 서버가 저장된 번호를 유지한다
await api.changeCard({ cardNo: '', expiry: '0931', company: 'A카드' });
```

## 자주 하는 실수 / 주의점
- **가린 값을 그대로 다시 전송**: `123456******5678`을 접수 API에 보내면 저장값이 망가진다. 가린 값이 요청에 섞이지 않는지 확인한다.
- **가린 값과 새 입력이 섞임**: 가린 칸을 일부만 고치면 화면의 앞4·뒤4 숫자가 새 번호에 섞일 수 있다. 고치기 시작하면 칸을 통째로 비우는 편이 안전하다.
- **원문을 다른 경로로 다시 흘림**: 응답은 가렸는데 로그·에러 수집(Sentry)·브라우저 저장소(localStorage)·URL 쿼리에 원문이 남는 경우.
- **배포 순서**: 원천(GW)이 먼저 가리기 시작하면, 원문을 전제로 한 구 프론트가 깨진다. 동시 배포하거나 양쪽 형식을 모두 받도록 만든다. → [[backward-compatible-deploy]]
- **이중 마스킹**: 이미 가려진 값을 다시 가리는 함수에 넣어도 자릿수·모양이 유지되는지 확인한다.

## 실무에서 마주친 맥락
- [[2026-12-17]] — 조회 응답에 카드번호 전체가 담겨 내려가는 보안 점검 지적 정리, 기획 대안 검토
- [[2026-12-21]] — 원천 시스템이 카드번호(앞6·뒤4)·유효기간(연도)을 가려 내리는 변경에 맞춰 미리 채움·동일 카드 판정·재전송 흐름을 재설계

## 복습 질문
- 화면에서 카드번호를 가렸는데 왜 보안 점검에서 지적받았나? 공격자는 무엇을 보나?
- BFF 구조에서 "BFF에서 가리면 충분하다"고 말할 수 있는 근거는? 원천에서 가리는 것이 더 나은 이유는?
- 원문이 없어진 뒤 "같은 카드인지 확인"과 "번호는 그대로 두고 유효기간만 변경"은 각각 어떻게 구현하나?

## 공식 문서
- https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/
- https://cheatsheetseries.owasp.org/
- https://www.pcisecuritystandards.org/
