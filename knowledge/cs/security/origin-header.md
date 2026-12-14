---
title: origin-header
category: cs/security
tags: [security, http, header, csrf, origin, url-parsing]
status: 🔴
version: 공통
aliases: [Origin 헤더, Origin, 출처 검사, origin 검증, 허용 origin, CSRF 출처 확인]
created: 2026-12-14
updated: 2026-12-14
verified: false
---

# Origin 헤더

## 한 줄 정의
브라우저가 요청을 보낼 때 **"이 요청을 만든 페이지의 출처(scheme + host + port)"** 를 알려 주는 HTTP 요청 헤더. 서버는 이 값으로 "우리 사이트에서 온 요청인가"를 1차로 거를 수 있다.

## 핵심 원리
- **출처(origin) = 스킴 + 호스트 + 포트**. `https://shop.example.com:443` 처럼 경로는 포함하지 않는다.
- 브라우저는 다른 출처로 보내는 요청과, 같은 출처라도 `POST` 같은 요청에 `Origin`을 붙인다. 페이지의 자바스크립트는 이 헤더를 **바꿀 수 없다**(브라우저가 정하는 금지 헤더).
- 그래서 서버가 `Origin`이 허용 목록에 있는지 보면, **다른 사이트에 심어 둔 페이지가 사용자 브라우저를 이용해 보내는 위조 요청(CSRF)** 을 막을 수 있다.
- 하지만 `Origin`은 **브라우저가 지켜 주는 값**일 뿐이다. curl·스크립트처럼 브라우저 밖에서 보내는 요청은 아무 값이나 넣을 수 있다. 즉 "다른 사이트 페이지를 통한 공격"은 막지만, "공격자가 직접 보내는 요청"은 막지 못한다.

## 예시
```ts
// ❌ 문자열 포함 검사 — 우회 가능
const isAllowedBad = (origin?: string) => !!origin && origin.includes('example.com');
// 통과해 버리는 값: https://example.com.attacker.net, https://evilexample.com

// ✅ URL로 분해해 스킴·호스트를 정확히 비교
const ALLOWED_HOSTS = new Set(['example.com', 'www.example.com']);
const isAllowed = (origin?: string): boolean => {
  if (!origin) return false;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false; // 형식이 이상하면 거절
  }
  if (url.protocol !== 'https:') return false;
  return ALLOWED_HOSTS.has(url.hostname.toLowerCase());
};
```

## 자주 하는 실수 / 주의점
- **`includes` / `startsWith` / 정규식 끝 고정 누락**: 도메인 문자열이 "들어 있는지"만 보면 공격자가 그 문자열을 포함한 도메인을 사서 통과한다. 반드시 호스트를 분해해 **정확히 같은지**(또는 정확한 접미사인지) 비교한다.
- **하위 도메인 전체 허용(`endsWith('.example.com')`)**: 문자열 포함보다 안전하지만, 하위 도메인 중 하나라도 외부 서비스에 위임돼 있거나 방치된 DNS 기록이 있으면(하위 도메인 탈취) 그 출처에서 오는 요청도 통과한다. 꼭 필요한 호스트만 나열하는 편이 범위가 좁다.
- **Origin 검사를 인증·재전송 방지로 착각**: Origin은 브라우저 밖에서 위조된다. 인증값(토큰·인증 ID)만 있으면 누구나 호출할 수 있는 구조라면, Origin 검사로는 막히지 않는다. 그 경우 서버 세션에 묶기, 1회 사용, 짧은 만료가 필요하다.
- **Origin이 없는 요청 처리**: 일부 환경(오래된 브라우저, 같은 출처의 GET 등)은 Origin을 안 보낸다. "없으면 거절"인지 "없으면 통과"인지 의도를 정하고, 통과로 두면 우회 경로가 된다.
- **CORS와 혼동**: CORS는 브라우저가 **응답을 읽게 해 줄지** 정하는 규칙이고, 요청 자체는 서버에 이미 도달한다. 상태를 바꾸는 요청은 서버에서 직접 출처를 검사해야 한다.

## 실무에서 마주친 맥락
- [[2026-12-14]] — 보안 점검 조치 1차로, 서버 프록시의 출처 검사를 문자열 포함 검사에서 URL 분해 후 허용 호스트 비교로 교체(인증값 재사용 공격은 별도 2차 조치로 남김)

## 복습 질문
- `origin.includes('example.com')` 검사를 통과하는 공격자 도메인을 두 개 만들어 보라.
- Origin 검사로 막을 수 있는 공격과 막을 수 없는 공격은 각각 무엇인가?
- 하위 도메인 전체를 허용하면 어떤 위험이 생기나?

## 공식 문서
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Origin
- https://developer.mozilla.org/en-US/docs/Web/API/URL
- https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
