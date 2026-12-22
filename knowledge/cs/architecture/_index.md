# architecture

## 외부 API 연동
- 🔴 [[api-adapter-layer]]
- 🔴 [[api-gateway]]

## 마이그레이션
- 🔴 [[api-adapter-layer]]
- 🔴 [[backward-compatible-deploy]] (tooling/deployment)

## 접근 제어
- 🔴 [[api-gateway]]

## 발신 IP·고정 IP (서버리스)
- 🔴 [[api-gateway]]

## 서버 구성 (웹 서버·WAS·리버스 프록시)
- 🔴 [[was]]
- 🔴 [[tls-termination]] (cs/network)

## 운영 서버 설정 변경 (nginx·sudo)
- 🔴 [[was]]

## 장애 조사 (층별 로그·요청 크기 한도)
- 🔴 [[was]]
- 🔴 [[proxy]] (framework/nextjs)

## 서버 접속·컨테이너 로그 (SSH·docker logs)
- 🔴 [[was]]

## 서버 간 호출 인증
- 🔴 [[shared-secret-header-auth]] (cs/security)
- 🔴 [[api-gateway]]
