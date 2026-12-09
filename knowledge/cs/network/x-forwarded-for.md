---
title: x-forwarded-for
category: cs/network
tags: [network, http, header, proxy, nginx, ip, security]
status: 🔴
version: 공통
aliases: [X-Forwarded-For, XFF, X-Real-IP, 클라이언트 IP, 프록시 뒤 IP, Forwarded 헤더, 사용자 IP 전달]
created: 2026-12-09
updated: 2026-12-09
verified: false
---

# X-Forwarded-For

## 한 줄 정의
요청이 프록시(nginx, 로드밸런서 등)를 거칠 때 **원래 요청한 사용자의 IP를 뒤쪽 서버에 알려 주는 HTTP 헤더.**

## 핵심 원리
- 프록시를 거치면 뒤쪽 서버가 보는 접속 주소(소켓의 remote address)는 사용자 IP가 아니라 **바로 앞 프록시의 IP**다. 그래서 프록시가 헤더로 원래 주소를 적어 넘긴다.
- 형식: `X-Forwarded-For: <client>, <proxy1>, <proxy2>` — 각 프록시는 **자기가 직접 받은 접속 주소를 맨 뒤에 덧붙인다.**
  - nginx의 `$proxy_add_x_forwarded_for` = "들어온 XFF 값 + , + 내가 본 접속 주소"
  - `X-Real-IP`는 보통 nginx가 `$remote_addr`(자기가 본 접속 주소) 하나만 넣는 헤더다.
- **앞쪽 값은 사용자가 마음대로 넣을 수 있다.** 사용자가 `X-Forwarded-For: 1.2.3.4`를 붙여 보내면 nginx는 그 뒤에 진짜 주소를 덧붙인다 → `1.2.3.4, <진짜 IP>`.
- 따라서 믿을 수 있는 값은 **내가 관리하는 프록시가 덧붙인 오른쪽 끝 값들뿐**이다. 신뢰하는 프록시가 1개면 맨 끝 값이 그 프록시가 본 실제 접속 주소다.
- **서버가 대신 호출하는 구조**(브라우저 → 웹 서버(BFF) → API 서버)에서는 API 서버가 보는 IP가 웹 서버 IP 하나로 고정된다. 로그인 실패 잠금·IP 속도 제한·접속 이력이 사용자별로 동작하려면, 웹 서버가 받은 사용자 IP를 API 호출 헤더로 다시 넘겨야 한다.
- 표준화된 대체 헤더는 `Forwarded: for=...`(RFC 7239)지만, 실무에서는 XFF가 더 널리 쓰인다.

## 예시
```ts
// 웹 서버(BFF)가 API를 대신 호출할 때 사용자 IP 전달
function clientIp(req: Request): string | undefined {
  const xff = req.headers.get('x-forwarded-for') ?? '';
  // 신뢰하는 프록시가 1개라고 가정: 맨 끝 값만 사용 (앞쪽은 위조 가능)
  const last = xff.split(',').map((s) => s.trim()).filter(Boolean).pop();
  return last || req.headers.get('x-real-ip')?.trim() || undefined;
}

const ip = clientIp(request);
await fetch(`${API_URL}/login`, {
  headers: { ...(ip ? { 'X-Forwarded-For': ip } : {}) },
});
```
```nginx
# 앞단 nginx 설정 예
proxy_set_header X-Real-IP       $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
```

## 자주 하는 실수 / 주의점
- **맨 앞 값을 사용자 IP로 믿음**: 공격자가 헤더를 넣어 매번 다른 IP처럼 보이게 하면 IP 기반 잠금·속도 제한을 우회한다.
- **프록시 개수를 모르고 "맨 끝"을 씀**: 프록시가 2단(로드밸런서 → nginx)이면 맨 끝은 로드밸런서 IP다. 몇 단을 거치는지 인프라 설정으로 확인해야 한다.
- **앞단 프록시가 헤더를 안 붙이는 경우**: 코드가 XFF를 기대해도 인프라에서 안 넣으면 값이 비고, 대체(`X-Real-IP`)도 없으면 전달이 안 된다. 코드만 보고는 알 수 없고 실제 요청 헤더나 프록시 설정을 확인해야 한다.
- **API 서버가 XFF를 그대로 믿음**: 웹 서버를 거치지 않고 API를 직접 부를 수 있다면 누구나 XFF를 위조할 수 있다. API 서버는 "신뢰하는 프록시에서 온 요청일 때만" XFF를 쓴다(예: Express의 `trust proxy` 설정).

## 실무에서 마주친 맥락
- [[2026-12-09]] — 로그인 실패 잠금 기능을 위해 웹 서버가 로그인·SSO API를 대신 호출할 때 사용자 IP를 헤더로 넘기는 사전 작업을 점검

## 복습 질문
- `X-Forwarded-For: 1.2.3.4, 5.6.7.8`에서 어느 값을 믿을 수 있나? 그 이유는?
- 브라우저 → 웹 서버 → API 서버 구조에서 API 서버가 보는 IP는 무엇이고, 그게 왜 로그인 잠금에 문제가 되나?
- 앞단 nginx가 XFF를 붙이는지 코드만으로 확인할 수 없는 이유는?

## 공식 문서
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/X-Forwarded-For
- https://nginx.org/en/docs/http/ngx_http_proxy_module.html
- https://datatracker.ietf.org/doc/html/rfc7239
