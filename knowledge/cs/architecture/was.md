---
title: was
category: cs/architecture
tags: [architecture, was, web-server, reverse-proxy, nginx, deployment, logging, docker, ssh]
status: 🔴
version: 공통
aliases: [WAS, Web Application Server, 웹 애플리케이션 서버, 웹 서버, 리버스 프록시, reverse proxy, nginx, 프론트 서버, docker logs, 컨테이너 로그, nginx 설정 변경, nginx -t, SSH 접속]
created: 2026-12-16
updated: 2026-12-22
verified: false
---

# WAS (Web Application Server)와 웹 서버

## 한 줄 정의
**웹 서버**는 요청을 받아 정적 파일을 주거나 뒤로 넘기는 문지기(nginx 등)이고, **WAS**는 요청마다 코드를 실행해 응답을 만들어 내는 서버(Node로 도는 Next.js 서버, Tomcat 위 Spring 등)다.

## 핵심 원리
- **요청 경로 예시**: 브라우저 → (로드밸런서) → 웹 서버(nginx, 리버스 프록시) → WAS(Next.js 컨테이너) → 백엔드 API 서버 → DB.
  - 프론트도 Next.js처럼 서버에서 코드를 실행하면 그 서버가 곧 "프론트 WAS"다. 정적 파일만 올리는 SPA라면 WAS 없이 웹 서버(CDN)만 있을 수 있다.
- **웹 서버(리버스 프록시)가 하는 일**: HTTPS 처리, 도메인·경로별로 뒤쪽 서버에 나눠 주기, 정적 파일 제공, 요청 크기·시간 제한, 접근 로그 기록.
- **WAS가 하는 일**: 라우팅, 서버 렌더링, API 라우트 실행, 백엔드 중계, 애플리케이션 로그(console, 에러 스택) 출력.
- **"접속정보"의 의미**: 보통 서버 주소(IP)·SSH 계정·키, 그리고 컨테이너 이름·포트를 말한다. 로그를 보려면 이것이 필요하다.
- **로그가 층마다 다르다** — 장애 조사에서 가장 중요한 점.
  - 웹 서버: `access.log`(요청·상태코드), `error.log`(예: `client intended to send too large body`).
  - WAS: 컨테이너 로그(`docker logs <컨테이너>`), 앱의 에러 출력.
  - 백엔드: 자체 로그. **앞 층에서 막힌 요청은 백엔드 로그에 아예 없다.** "백엔드에 호출 기록이 없다" = 앞쪽(브라우저·웹 서버·WAS) 어딘가에서 끊겼다는 단서.
- **층마다 한도가 따로 있다**: 업로드 크기 한도 예 — nginx `client_max_body_size`(초과 시 413), Next.js 프록시 본문 한도(→ [[proxy]]), 백엔드 업로드 설정. 셋 중 가장 작은 값이 실제 한도다.

## WAS 서버 안의 docker 컨테이너와 로그 보기
- **WAS = 서버 컴퓨터, 앱 = 그 안의 컨테이너**: "WAS"라고 부르는 것은 보통 서버 한 대(IP·CPU·메모리·디스크)이고, 그 안에서 Next.js 같은 앱이 **docker 컨테이너**로 실행된다. 그래서 "WAS 로그 보기" = 서버에 SSH로 들어가 `docker logs`로 컨테이너 출력 보기.
- **접속 절차(일반적인 흐름)**
  1. `ssh 계정@서버IP` — 처음 접속이면 "호스트 키를 신뢰하겠냐"(`yes/no`)를 묻는다. 서버 지문이 맞다면 `yes`.
  2. 비밀번호 입력 — **보안상 화면에 아무것도 안 찍힌다**(`*`도 없음). 입력은 되고 있으니 그대로 치고 Enter. 붙여넣기도 된다.
  3. `docker ps`로 컨테이너 이름 확인 → `docker logs --since 2h <컨테이너> | grep <키워드>`.
- **컨테이너 로그는 재배포 때 사라질 수 있다**: 컨테이너를 지우고 새로 만드는 배포 방식이면 이전 로그도 함께 없어진다. 오래 남겨야 하는 로그는 파일·외부 수집 도구(→ [[sentry]])로 보낸다.
- **코드가 실패를 실패로 기록하지 않으면 로그도 없다**: 외부 서버가 502 같은 오류 응답을 줘도, 우리 코드가 그 응답을 그대로 넘기기만 하면 "실패" 로그가 남지 않는다. 연결 자체가 실패하거나 타임아웃이 나야 로그가 찍히는 구조라면, 로그보다 DB 호출 이력이 더 정확한 근거가 된다.
- **로그에 보이는 이상한 요청**: 인터넷에 열린 서버에는 취약점 자동 탐색 요청(존재하지 않는 경로, 깨진 헤더)이 늘 들어온다. 장애 시각·우리 기능 경로와 겹치는지로 관련 여부를 가린다.

## 운영 웹 서버(nginx) 설정을 안전하게 바꾸는 순서
1. **쓰는 곳이 없는지 먼저 확인**: 포트나 경로를 없앨 때는 코드 검색만으로 부족하다. 접근 로그(지난 며칠)와 현재 연결(`ss -tn`)까지 본다. 앞단 장비가 그 포트로 요청을 넘기고 있을 수 있다.
2. **백업**: `cp -p nginx.conf <백업 위치>`. `conf.d/` 안에 `.conf` 이름으로 두면 그 파일도 설정으로 읽히므로 다른 폴더에 둔다.
3. **새 파일을 따로 만들어 비교·검사**: `diff`로 바뀐 줄을 보고 `nginx -t -c <새 파일>`로 문법을 검사한다. **문법 통과는 동작이 맞다는 뜻이 아니다.**
4. **적용은 `systemctl reload nginx`**: 처리 중인 요청을 마치면서 새 설정으로 바꾼다. `restart`는 잠깐 끊길 수 있다.
5. **밖에서 확인하고, 이상하면 되돌리기**: 서버 안의 `curl`만 보지 말고 실제 주소로도 확인한다.
- **`sudo -i`**: 허용된 계정이 **자기 비밀번호**로 root 셸을 여는 명령. `su -`는 **root의 비밀번호**가 필요하다. root에서는 실수가 바로 반영되므로 끝나면 `exit`로 나온다.
- **`error_page 502 ...`의 범위**: 앱에 연결하지 못해 nginx가 직접 만든 오류에 적용된다. 앱이 스스로 응답한 404 화면은 그대로 나간다(`proxy_intercept_errors`를 켜야 바뀐다).

## 외부 서버 연결 실패 로그 읽기 (Node)
| 오류 | 뜻 | 의심할 곳 |
|---|---|---|
| ConnectTimeoutError | 정해진 시간 안에 연결 자체를 못 함 | 상대 서버 다운, 방화벽, 네트워크 |
| HeadersTimeoutError | 연결은 됐지만 응답이 시작되지 않음 | 상대 서버의 처리 지연 |
| other side closed / ECONNRESET | 도중에 연결이 끊김 | 상대 서버 재시작, 중간 장비의 차단 |

- 한 주소로만 실패했다는 사실이 곧 "상대 잘못"은 아니다. 원래 그 주소로만 나가는 서버라면 **우리 쪽 출구 문제와 구분되지 않는다.**

## 예시
```nginx
# 웹 서버(nginx)가 프론트 WAS(Next.js, 3000번)로 넘기는 설정 예
server {
  listen 443 ssl;
  server_name app.example.com;

  client_max_body_size 50m;       # 이 층의 업로드 한도 (넘으면 413)

  location / {
    proxy_pass http://127.0.0.1:3000;   # 뒤쪽 WAS
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }
}
```
```bash
# 층별 로그 보기 (예)
tail -f /var/log/nginx/error.log          # 웹 서버
docker logs --since 1h front-app          # 프론트 WAS 컨테이너
```

## 자주 하는 실수 / 주의점
- **웹 서버와 WAS를 같은 것으로 생각**: 413을 nginx가 줬는지 WAS가 줬는지에 따라 고칠 곳이 다르다. 오류 문구·응답 헤더(`Server: nginx`)로 어느 층인지 먼저 가린다.
- **한 층의 한도만 올림**: nginx만 올리고 WAS 한도를 그대로 두면(또는 반대) 여전히 실패한다.
- **로그 접근 경로를 장애 때 처음 찾음**: 서버 접속 정보·로그 위치·모니터링(Sentry 등) 활성 여부를 평소에 확인해 둔다. → [[sentry]]
- **WAS 로그에 개인정보 출력**: 요청 본문을 그대로 찍으면 첨부·개인정보가 로그 파일에 남는다.

## 실무에서 마주친 맥락
- [[2026-12-16]] — 배서 첨부 저장 실패 문의에서 "프론트 WAS 로그를 보라"는 요청을 받고 웹 서버·WAS·백엔드 층을 구분해 원인(프론트 WAS 본문 한도)을 좁힘
- [[2026-12-21]] — 외부 계산 서버 일시 장애 조사 중 운영 프론트 WAS에 SSH로 접속해 docker 컨테이너 로그를 확인, 502가 로그에 남지 않는 이유와 깨진 요청의 관련성 판단
- [[2026-12-22]] — 보안 점검 조치로 운영 웹 서버의 미사용 포트 삭제·에러 페이지·파일 권한을 백업, 문법 검사, 외부 확인 순서로 적용. 외부 서버 통신 실패는 오류 종류별로 집계해 원인 범위를 좁힘

## 복습 질문
- 웹 서버와 WAS는 각각 무슨 일을 하나? Next.js 서버는 어느 쪽인가?
- "백엔드에 호출 기록이 없다"는 말은 문제 위치에 대해 무엇을 알려 주나?
- 업로드 한도가 nginx 50MB, WAS 10MB, 백엔드 100MB라면 실제 한도는? 초과 시 어디 로그를 봐야 하나?
- 외부 서버가 502를 줬는데 WAS 로그에 아무것도 없다. 가능한 이유는?
- `nginx -t`가 통과했는데도 서비스가 멈출 수 있는 경우는?

## 공식 문서
- https://docs.nginx.com/nginx/admin-guide/web-server/reverse-proxy/
- https://nginx.org/en/docs/http/ngx_http_core_module.html#client_max_body_size
- https://developer.mozilla.org/en-US/docs/Glossary/Proxy_server
- https://docs.docker.com/reference/cli/docker/container/logs/
