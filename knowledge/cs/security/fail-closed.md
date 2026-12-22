---
title: fail-closed
category: cs/security
tags: [security, authorization, error-handling, policy]
status: 🔴
version: 공통
aliases: [fail-closed, fail-open, fail-secure, fail-safe, 판정 불가 차단, 실패 시 차단, 실패 시 통과, 안전한 실패]
created: 2026-12-17
updated: 2026-12-22
verified: false
---

# fail-closed (실패 시 차단)

## 한 줄 정의
보안 검사가 **"맞다/틀리다"를 판정할 수 없을 때**(재료 부족, 외부 조회 실패, 예외) 기본값을 **차단**으로 두는 정책. 반대로 통과시키는 정책을 fail-open이라 한다.

## 핵심 원리
- 검사 결과는 둘이 아니라 셋이다: **일치(match) / 불일치(mismatch) / 판정 불가(indeterminate)**. 코드 리뷰에서 가장 먼저 볼 것은 세 번째 경우가 어느 쪽으로 흘러가는지다.
- `if (result === 'mismatch') block()`처럼 **나쁜 경우만 골라 막는** 코드는 판정 불가를 자동으로 통과시킨다(fail-open). `if (result !== 'match') block()`처럼 **좋은 경우만 통과**시켜야 fail-closed다.
- 공격자는 판정 불가 상태를 일부러 만들 수 있다. 예: 대조할 값이 비어 있는 데이터를 골라 요청하기, 외부 검증 서버가 느릴 때를 노리기. 그래서 권한·인증 검사에서 fail-open은 "검사가 없는 것"과 같아지기 쉽다.
- fail-closed의 대가는 **정상 사용자가 막히는 것**이다. 데이터 품질이 나쁘면 차단이 늘어난다. 이 비용을 줄이는 방법은 "통과로 바꾸기"가 아니라 아래와 같다.
  - **노출이 없는 경우만 좁게 예외 처리**: 결과가 0건이라 내보낼 것이 없으면 그대로 빈 결과를 준다.
  - **판정 재료를 고친다**: 빈 값이 오는 원인(데이터 미비, 연동 누락)을 근본에서 메운다.
  - **차단 빈도를 기록한다**: 사유 코드만 로그·모니터링에 남겨(개인정보 제외) 정상 사용자 영향의 크기를 잰다.
- 가용성이 더 중요한 곳(예: 화재 시 출입문 개방, 모니터링 서버 장애 시 서비스 계속)은 fail-open이 맞을 수 있다. **무엇을 지키는 검사인지**에 따라 고른다. 남의 데이터를 막는 검사라면 기본은 fail-closed다.

## 예시
```ts
type Verdict = 'match' | 'mismatch' | 'indeterminate';

function judgeOwner(rows: { name?: string; birth?: string }[], me: { name: string; birth: string }): Verdict {
  const row = rows.find((r) => r.name && r.birth);
  if (!row) return 'indeterminate';               // 대조할 재료가 없음
  return row.name === me.name && row.birth === me.birth ? 'match' : 'mismatch';
}

async function handler(req, res) {
  const upstream = await fetchOrders(req.body.orderKey);

  // ① 오류 응답도 그대로 넘기지 않는다 — 판정 전이므로 본문에 목록이 실려 있어도 내보내지 않음
  if (upstream.code !== 'OK') return res.json({ code: upstream.code, message: upstream.message });

  // ② 좁은 예외: 0건이면 내보낼 것이 없으므로 빈 결과
  if (upstream.rows.length === 0) return res.json({ code: 'OK', rows: [] });

  // ③ fail-closed: match만 통과
  const verdict = judgeOwner(upstream.rows, req.user);
  if (verdict !== 'match') {
    log.warn('owner check blocked', { verdict });  // 값은 남기지 않고 사유만
    return res.status(403).json({ code: 'FORBIDDEN' });
  }
  res.json(upstream);
}
```

## 자주 하는 실수 / 주의점
- `=== 'mismatch'`로만 막는 조건문. 세 번째 값이 생기는 순간 구멍이 된다. 리뷰할 때 `!== 'match'`인지 본다.
- `try { verify() } catch { /* 무시하고 진행 */ }` — 검증 중 예외가 나면 통과되는 전형적인 fail-open.
- 같은 데이터를 보는 **경로가 여러 개**인데 한 경로만 fail-closed로 바꾸는 것. 다른 경로(다른 API, 다른 단계의 조회)가 여전히 판정 불가를 통과시키면 우회로가 남는다.
- 오류 응답을 "그대로 전달"하는 코드. 하위 서버가 오류 코드와 함께 데이터를 실어 보내는 경우가 있어서, 판정 전 응답은 코드·메시지만 골라 내보내야 안전하다.
- 정상 사용자가 막힌다는 이유로 정책을 통째로 fail-open으로 바꾸는 것. 이전에 그렇게 완화했다가 실제 공격이 재현된 사례가 흔하다. 예외는 "노출이 없는 경우"로만 좁힌다.
- 차단 시점: 여러 단계로 된 화면에서 판정 결과를 늦게 반영하면, 앞 단계(동의 접수 등)가 이미 저장된 뒤에 막혀 데이터가 어중간하게 남는다. 가능하면 **되돌리기 어려운 동작 전에** 막는다.
- **재시도해도 풀리지 않는 차단**: 판정 재료(예: 인증 시각)가 외부에서 아예 오지 않으면, "다시 인증해 주세요"라고 안내해도 같은 이유로 또 거절되어 사용자가 갇힌다. 배포 전에 재료가 항상 오는지 확인하고, 배포 후 차단 횟수를 본다.
- **값이 없을 때의 비교 결과**: 자바스크립트에서 `Date.now() - undefined > 한도`는 `NaN` 비교라 `false`, 즉 "초과 아님"으로 통과한다. 시간을 비교하기 전에 값이 숫자인지 먼저 확인한다.
- **같은 재료라도 동작마다 정책이 다를 수 있다**: 조회는 통과시키고 변경은 막는 식이면, 왜 다른지 코드에 적어 둔다.

## 실무에서 마주친 맥락
- [[2026-12-17]] — 하위 시스템이 소유 확인 없이 응답하는 조회에서, 중간 계층의 본인 대조가 판정 불가일 때 통과시키던 정책을 차단으로 되돌리고 예외(0건)·오류 응답·차단 시점을 조정
- [[2026-12-22]] — 본인인증 시각을 알 수 없으면 결제수단 변경을 거절하도록 하고, 시각이 계속 누락될 때 정상 사용자가 재인증을 반복하는 위험을 배포 전 확인 사항으로 남김

## 복습 질문
- 검사 결과가 match/mismatch/indeterminate 세 가지일 때, fail-open 코드와 fail-closed 코드는 조건문이 어떻게 다른가?
- fail-closed로 정상 사용자가 막힐 때, 정책을 fail-open으로 바꾸지 않고 비용을 줄이는 방법 세 가지는?
- 판정 전 단계에서 하위 서버의 오류 응답을 그대로 전달하면 왜 위험한가?

## 공식 문서
- https://owasp.org/www-community/Fail_securely
- https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html
