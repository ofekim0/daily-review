---
title: tls-termination
category: cs/network
tags: [network, https, tls, redirect, reverse-proxy, port, waf]
status: 🔴
version: 공통
aliases: [TLS 종료, SSL 종료, SSL offloading, http→https 리다이렉트, HTTPS 리다이렉트, 80 포트와 443 포트, X-Forwarded-Proto, 무한 리다이렉트]
created: 2026-12-22
updated: 2026-12-23
verified: false
---

# TLS 종료 (TLS Termination)와 HTTPS 리다이렉트

## 한 줄 정의
브라우저가 보낸 HTTPS 암호를 **어느 장비가 풀어 주는가**를 정하는 것. 보통 맨 앞 장비(WAF·로드밸런서·웹 서버)가 풀고, 그 뒤로는 HTTP로 넘긴다.

## 핵심 원리
- **포트는 서버마다 따로 있다**: 80은 HTTP, 443은 HTTPS의 기본 포트다. 요청이 장비 두 대를 거치면 "80 포트"도 두 개다. 어느 장비의 80인지 말하지 않으면 대화가 어긋난다.

  | 위치 | 80 포트의 역할(예) |
  |---|---|
  | 앞단 장비 | HTTP로 온 사용자를 HTTPS(443)로 보낸다 |
  | 뒤쪽 웹 서버 | 앞단이 암호를 푼 요청을 받아 앱으로 넘긴다 |

- **요청 경로 예시**: 브라우저 —(HTTPS, 443)→ 앞단 장비(암호 해제) —(HTTP, 80)→ 웹 서버 —(HTTP, 3000)→ 앱. 브라우저 주소창은 HTTPS인데 웹 서버 설정에는 80만 있는 것이 정상일 수 있다.
- **리다이렉트는 "전달"이 아니다**: 서버가 301·307·308과 `Location: https://...`를 응답하면 **브라우저가 새로 요청**한다. 서버가 요청을 뒤로 넘기는 프록시(→ [[was]])와 다르다.
- **무한 리다이렉트가 생기는 이유**: 앞단이 암호를 풀어 넘기면 뒤쪽 서버에는 모든 요청이 HTTP로 보인다. 뒤쪽에서 "80으로 오면 전부 HTTPS로 보내라"고 하면, HTTPS로 다시 온 요청도 또 HTTP로 보여 끝없이 돈다.
- **원래 프로토콜은 헤더로 안다**: 앞단이 `X-Forwarded-Proto: https`를 붙여 주면 뒤쪽 서버가 구분할 수 있다. 앞단이 실제로 붙이는지 먼저 확인해야 한다.
- **도메인과 IP는 다르게 처리될 수 있다**: 리다이렉트 규칙이 특정 도메인에만 걸려 있으면 `http://<IP>/`는 그대로 열린다. nginx는 맞는 `server_name`이 없으면 그 포트의 **기본 서버**(`default_server`, 없으면 첫 번째 블록)로 처리한다.
- **IP 접속은 `https://<IP>`로 보내도 해결되지 않는다**: 인증서는 보통 도메인 이름으로 발급되므로 IP로 접속하면 이름이 맞지 않아 브라우저가 경고한다. 접속을 끊거나 **도메인의 https 주소**로 보낸다. `http://<IP>`만 막으면 `https://<IP>`는 남으므로 둘 다 확인한다.
- **TLS 버전도 암호를 푸는 곳에서 정한다**: "TLS 1.0/1.1을 막아라"는 지적은 443을 받는 장비에서 고친다. 443 설정이 없는 뒤쪽 웹 서버를 고쳐도 달라지지 않는다.

## 예시
```nginx
# ❌ 앞단이 TLS를 풀어 주는 구조에서 쓰면 무한 리다이렉트
server {
  listen 80;
  return 308 https://$host$request_uri;
}

# ✅ 앞단이 X-Forwarded-Proto를 붙여 줄 때: 원래 HTTP였던 요청만 보낸다
server {
  listen 80;
  server_name app.example.com;
  if ($http_x_forwarded_proto = "http") {
    return 308 https://$host$request_uri;
  }
  location / { proxy_pass http://127.0.0.1:3000; }
}

# ✅ 도메인이 아닌 접속(IP 직접 접속)은 응답 없이 끊는다
server {
  listen 80 default_server;
  server_name _;
  return 444;
}
```
```bash
# 추측하지 말고 응답을 직접 본다
curl -sI http://app.example.com/login   # 3xx + Location: https://... 인가?
curl -sI http://203.0.113.10/login      # IP로도 같은가?
openssl s_client -connect app.example.com:443 -tls1_1   # 옛 버전이 연결되나?
```

## 자주 하는 실수 / 주의점
- **"80은 리다이렉트용이니 닫아도 된다"**: 뒤쪽 웹 서버의 80은 실제 서비스 통로일 수 있다. 닫으면 서비스가 멈춘다.
- **IP 접속을 바로 차단**: 앞단 장비의 상태 확인(health check)이나 모니터링이 IP로 접속할 수 있다. 로그에서 누가 쓰는지 먼저 본다.
- **설정을 보지 않은 장비를 단정**: 접속 결과로 "앞에 무언가 있다"까지는 알 수 있지만, 어떤 장비가 어떻게 처리하는지는 담당자나 설정으로 확인할 일이다. 보고할 때 확인한 것과 추정한 것을 나눈다.
- **HSTS로 IP 접속까지 해결된다고 생각**: HSTS는 HTTPS로 받은 응답에서만 적용되고, IP 주소에는 적용되지 않는다.
- **구간이 안전하다고 단정**: 앞단 뒤쪽은 평문 HTTP다. 내부망이라도 요구 수준에 따라 그 구간까지 암호화해야 할 수 있다.

## 실무에서 마주친 맥락
- [[2026-12-22]] — 보안 점검에서 "IP로 접속하면 HTTPS로 넘어가지 않는다"는 지적을 받고, 앞단 장비와 웹 서버의 80 포트 역할을 구분해 고칠 위치를 판단
- [[2026-12-23]] — 옛 TLS 차단은 이미 적용된 것을 다시 확인하고, IP 직접 접속은 차단하거나 도메인 https 주소로 보내는 방안을 정리

## 복습 질문
- `http://<IP>`를 `https://<IP>`로 리다이렉트하면 왜 브라우저 경고가 뜨나?
- 브라우저는 HTTPS로 접속했는데 웹 서버 설정에는 80만 있다. 어떻게 가능한가?
- 뒤쪽 웹 서버에서 80 전체를 HTTPS로 돌리면 왜 무한 리다이렉트가 생기나?
- TLS 1.0을 막으라는 요청을 받으면 어느 장비를 먼저 확인해야 하나?

## 공식 문서
- https://nginx.org/en/docs/http/configuring_https_servers.html
- https://nginx.org/en/docs/http/request_processing.html
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Forwarded-Proto
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security
