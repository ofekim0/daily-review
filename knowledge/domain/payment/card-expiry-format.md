---
title: card-expiry-format
category: domain/payment
tags: [payment, card, validation, data-format]
status: 🔴
version: 공통
aliases: [카드 유효기간 형식, MMYY, YYMM, 유효기간, expiry date, 카드 만료일]
created: 2026-12-10
updated: 2026-12-10
verified: false
---

# 카드 유효기간 형식 (MMYY / YYMM)

## 한 줄 정의
카드 앞면의 유효기간은 **월/년(MM/YY)** 으로 표기되지만, 시스템 사이에서 주고받는 4자리 문자열은 **MMYY**일 수도 **YYMM**일 수도 있어 **반드시 상대 시스템의 규칙을 확인**해야 한다.

## 핵심 원리
- 카드 표기: `08/30` = 2030년 8월. 그 달의 **마지막 날까지** 유효하다.
- 전문·API 필드에서는 구분자 없이 4자리로 보내는 경우가 많다.
  - **MMYY**: `0830` (카드 표기 순서와 같음. 사용자 입력을 그대로 넘기기 쉬움)
  - **YYMM**: `3008` (정렬·비교가 쉬움. 일부 카드사·PG 전문 규격)
- 4자리 숫자만으로는 어느 형식인지 **항상 구분되지는 않는다.** `0830`은 YYMM이면 "30월"이라 MMYY임을 알 수 있지만, `1212`, `0809` 같은 값은 둘 다 그럴듯하다. 그래서 **명세 문구보다 실제 값(실측)과 상대 담당자의 확답**이 근거가 된다.
- 변환은 한곳(어댑터·변환 모듈)에서만 한다. 화면·저장소·외부 API가 각자 다른 형식이면 경계마다 변환이 흩어져 실수가 생긴다.
- 유효기간은 카드번호와 함께 민감한 카드 정보로 다룬다. 로그·에러 수집 도구에 그대로 남기지 않는다.

## 예시
```ts
// 입력: 사용자가 'MM/YY' 로 입력 → 외부 API 가 요구하는 형식으로 변환
type ExpiryFormat = 'MMYY' | 'YYMM';

function parseExpiry(input: string): { mm: string; yy: string } | null {
  const m = /^(\d{2})\/?(\d{2})$/.exec(input.trim());
  if (!m) return null;
  const [, mm, yy] = m;
  const month = Number(mm);
  if (month < 1 || month > 12) return null; // 13월 이상 거부
  return { mm, yy };
}

function toWire({ mm, yy }: { mm: string; yy: string }, format: ExpiryFormat) {
  return format === 'MMYY' ? `${mm}${yy}` : `${yy}${mm}`;
}

// 만료 여부: 유효기간 달의 "다음 달 1일" 이전까지 유효
function isExpired({ mm, yy }: { mm: string; yy: string }, now = new Date()) {
  const firstOfNextMonth = new Date(2000 + Number(yy), Number(mm), 1); // month 는 0부터 → mm 그대로 쓰면 다음 달
  return now >= firstOfNextMonth;
}
```

## 자주 하는 실수 / 주의점
- 명세에 "YYMM"이라고 적혀 있다고 믿고 구현 → 실제 응답·기존 데이터는 MMYY. 명세와 실측이 다르면 **문의해서 확답**을 받는다.
- 응답을 화면에 보여 줄 때와 요청을 보낼 때 형식이 다를 수 있다(조회는 YYMM, 등록은 MMYY 등). 필드마다 확인한다.
- 만료 판정을 "그 달 1일"로 해서 마지막 달에 결제가 거부된다.
- 2자리 연도 → 4자리 변환 시 세기 처리(`2000 +`)를 고정해 두면 장기적으로는 문제가 될 수 있으나, 카드 유효기간은 보통 발급 후 5년 이내라 실무상 `20YY`로 충분하다.
- 오류 메시지에 거부된 입력값이 섞여 돌아오는 API가 있다 → 그 메시지를 그대로 로그·에러 수집에 보내면 카드 정보가 남는다.

## 실무에서 마주친 맥락
- [[2026-12-08]] — 카드 납부 API 전환 명세와 실측값 대조 중 유효기간 형식 불일치 발견
- [[2026-12-09]] — 명세(YYMM)와 실측(MMYY)이 다른 유일한 "작업에 영향 있는" 항목으로 정리, 문의 문안 작성
- [[2026-12-10]] — 상대 시스템 담당자에게 MMYY가 맞다는 확답을 받고 변환 모듈 착수

## 복습 질문
- `0830`이 MMYY인지 YYMM인지 판단할 수 있는 근거는? `1212`라면?
- 유효기간이 `08/30`인 카드는 정확히 언제부터 만료인가?
- 형식 변환을 한곳에서만 해야 하는 이유는?

## 공식 문서
- https://www.iso.org (ISO/IEC 7813 — 카드 마그네틱 트랙 데이터의 유효기간은 YYMM. 표준 본문은 유료)
- https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/autocomplete (`cc-exp`, `cc-exp-month`, `cc-exp-year` 입력 힌트)
