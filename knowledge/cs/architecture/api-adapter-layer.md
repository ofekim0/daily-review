---
title: api-adapter-layer
category: cs/architecture
tags: [architecture, adapter, bff, proxy, migration]
status: 🔴
version: 공통
aliases: [API 어댑터, 응답 변환 계층, adapter pattern, anti-corruption layer, 교체 대비 변환 모듈]
created: 2026-12-11
updated: 2026-12-17
verified: false
---

# API 어댑터 계층 (응답 변환 계층)

## 한 줄 정의
외부 API의 요청·응답 형식을 우리 코드가 기대하는 형식으로 **한 곳에서** 바꿔 주는 계층. 외부 API가 바뀌어도 이 계층만 고치면 호출부는 그대로 둘 수 있다. 서버 종류가 아니라 **책임 단위**(코드 모듈)이므로, 어디에 두든 성립한다.

## 핵심 원리
- 어댑터 패턴의 API 버전: "호환되지 않는 인터페이스를 감싸 기대하는 인터페이스로 맞춘다."
- **BFF와는 축이 다르다**: 어댑터는 "변환 책임을 한 곳에 모은다"는 역할이고, [[bff]](Backend For Frontend)는 "프론트 전용 서버를 따로 둔다"는 배치 단위다. BFF는 변환 외에도 여러 API 응답 합치기, 세션·토큰 보관, 키 숨기기 등을 맡는다. 반대로 응답을 그대로 넘기기만 하는 프록시에는 어댑터가 없다.
- 놓을 수 있는 자리
  - **BFF·프록시 안의 모듈**(이번 사례): 브라우저 코드는 BFF 형식만 알고, 외부 형식은 BFF 안에 갇힌다
  - **백엔드의 외부 연동 모듈**: DDD의 anti-corruption layer. 외부 모델이 도메인 모델로 새어 들어오지 않게 막는다
  - **클라이언트 매퍼**(`api/mappers.ts` 등): 서버를 고칠 수 없을 때
  - 고르는 기준: 브라우저가 외부 형식을 몰라야 하거나, 비밀 값(API 키)·민감한 진단 정보가 있으면 서버 쪽에 둔다
- 하는 일 네 가지
  1. **요청 조립**: 경로·메서드·쿼리/본문 위치, 필드 이름·형식(쉼표 문자열 → 배열 등)
  2. **응답 변환**: 필드 이름, 날짜 형식, 단건 ↔ 배열, 감싸는 구조
  3. **결과 코드 매핑**: 외부 코드 → 내부 코드. 표에 없는 코드는 "알 수 없음"으로 모아 따로 감시
  4. **비정상 응답 정리**: 결과 코드가 없는 응답(게이트웨이 403 빈 본문, 서버 500, HTML 오류 페이지)도 죽지 않고 하나의 오류 코드로 내린다
- API 교체(마이그레이션) 때는 "새 API를 부르고 → 옛 형식으로 변환"하는 어댑터를 먼저 만들고, 스위치(환경변수 등)로 옛/새 경로를 고른다. 이렇게 하면 호출부 변경 없이 되돌리기 쉽다([[backward-compatible-deploy]]).

## 예시
```ts
type LegacyBody = { code: string; message: string; list?: unknown };

const CODE_MAP: Record<string, string> = { S2000: '100', E4040: '404' };

export function toLegacy(httpStatus: number, raw: unknown): { body: LegacyBody; diag?: string } {
  const r = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const code = typeof r.resultCode === 'string' ? r.resultCode : '';
  if (!code) {
    // 결과 코드 없음 — 형태만 진단으로 남기고 값은 남기지 않는다
    return { body: { code: '902', message: `no result code (HTTP ${httpStatus})` }, diag: `HTTP ${httpStatus}` };
  }
  const mapped = CODE_MAP[code] ?? '999';      // 표 밖 코드는 한 곳으로
  return mapped === '100'
    ? { body: { code: mapped, message: '', list: Array.isArray(r.data) ? r.data : [r.data].filter(Boolean) } }
    : { body: { code: mapped, message: String(r.resultMsg ?? '') }, diag: `code=${code}` };
}
```

## 자주 하는 실수 / 주의점
- **오류 사유 문구를 그대로 로그로 보낸다**: 입력 검증 실패 사유에 요청 값(카드번호, 식별값)이 섞여 오는 API가 있다. 어댑터에서 "값"과 "형태(키 이름·HTTP 상태)"를 구분해, 값이 들어갈 수 있는 것은 로그·모니터링으로 내보내지 않는다.
- **진단 정보까지 전부 버린다**: 반대로 모두 버리면 운영 장애 때 원인을 구분할 단서가 없다. 값이 없는 진단은 남길 수 있게 나눠 둔다.
- **HTTP 오류에서 예외를 던진다**: 기본 설정의 HTTP 클라이언트는 4xx·5xx에서 throw한다. 본문으로 변환하려면 상태 코드와 무관하게 응답을 받고(예: axios `validateStatus`), 응답 자체가 없는 실패(타임아웃·연결 거부)만 예외로 둔다.
- **호출부 곳곳에서 변환한다**: 형식 차이를 화면마다 처리하면 다음 교체 때 다시 전부 고쳐야 한다. 한 모듈에 모은다.

## 실무에서 마주친 맥락
- [[2026-12-08]] — 백엔드 응답 형식이 달라질 때 프록시에서 변환하는 계층 검토
- [[2026-12-11]] — 결제 연동 API가 기능코드 분기 방식에서 REST 방식으로 바뀌어, 프록시(BFF) **안에** 요청 조립·응답 변환 모듈을 두고 env 스위치로 전환

## 복습 질문
- 어댑터 계층과 BFF는 무엇이 다른가? 둘 중 하나만 있는 경우를 각각 들 수 있나?
- 외부 API 형식 변환을 브라우저 코드가 아니라 서버 프록시에 두는 이유는?
- 결과 코드 매핑표에 없는 코드가 오면 어떻게 처리해야 하나?
- 오류 응답의 "사유"를 로그에 남길 때 무엇을 구분해야 하나?

## 공식 문서
- https://refactoring.guru/design-patterns/adapter
- https://samnewman.io/patterns/architectural/bff/
- https://martinfowler.com/bliki/StranglerFigApplication.html
