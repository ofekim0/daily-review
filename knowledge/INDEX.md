# 개념 색인

새 개념을 만들기 전에 반드시 여기서 이름과 별칭을 확인합니다.
형식: `- [[개념명]] — 별칭1, 별칭2 — 대분류/기술명`

## cs
- [[api-adapter-layer]] — API 어댑터, 응답 변환 계층, adapter pattern, anti-corruption layer — cs/architecture
- [[api-gateway]] — API 게이트웨이, GW, 단일 진입점, IP 허용 목록, 출발지 IP 접근 제어, 발신 IP, 고정 IP, Static IPs — cs/architecture
- [[fail-closed]] — fail-closed, fail-open, fail-secure, 판정 불가 차단, 실패 시 차단, 안전한 실패 — cs/security
- [[http-401-403]] — 401, 403, Unauthorized, Forbidden, 인증 만료 처리 — cs/network
- [[idor]] — IDOR, Insecure Direct Object Reference, 안전하지 않은 직접 객체 참조, BOLA, 객체 단위 권한 검사 — cs/security
- [[jwt]] — JWT, JSON Web Token, 액세스 토큰, 리프레시 토큰, 토큰 폐기, refresh token rotation, 자동로그인 — cs/security
- [[origin-header]] — Origin 헤더, 출처 검사, origin 검증, 허용 origin, CSRF 출처 확인 — cs/security
- [[postmessage]] — postMessage, window.opener, 팝업 결과 전달, 콜백 HTML, 창 간 메시지, message 이벤트 — cs/browser
- [[race-condition]] — 경쟁 상태, 레이스 컨디션, 동시 요청, 중복 요청, 요청 합치기, 중복 클릭 방지 — cs/concurrency
- [[replay-attack]] — 재전송 공격, 리플레이 공격, 인증값 재사용, 1회용 토큰, nonce, 서버 세션 바인딩, SMS 인증 ticket, OTP 우회, 인증 유효시간, step-up 재인증 — cs/security
- [[request-timeout]] — 요청 타임아웃, HTTP 타임아웃, 접속 타임아웃, connect timeout, 응답 타임아웃, AbortSignal.timeout, fetch 타임아웃, http.Agent, keepAlive — cs/network
- [[secret-management]] — 비밀값 관리, 시크릿 관리, 저장소에 커밋된 비밀값, 토큰 폐기, 키 교체, secret rotation, .npmrc 토큰, GitHub Secrets, 서명 키 교체 — cs/security
- [[sensitive-data-masking]] — 민감정보 마스킹, 민감정보 응답 최소화, 카드번호 마스킹, PAN masking, data minimization, excessive data exposure — cs/security
- [[session-cookie]] — 세션 쿠키, 서버 세션, 세션 ID, HttpOnly, Secure, SameSite, 기기 쿠키, 기억된 기기, remember device, 세션 저장소 — cs/security
- [[shared-secret-header-auth]] — 서버 간 공유 비밀 헤더 인증, 서버 토큰 헤더, API 키 헤더, pre-shared key, service token — cs/security
- [[sso]] — SSO, Single Sign-On, 싱글 사인온, 키 방식 로그인 — cs/security
- [[tls-termination]] — TLS 종료, SSL 종료, http→https 리다이렉트, 80 포트와 443 포트, X-Forwarded-Proto, 무한 리다이렉트 — cs/network
- [[was]] — nginx 설정 변경, nginx 업그레이드, SSH 접속, WAS, Web Application Server, 웹 애플리케이션 서버, 웹 서버, 리버스 프록시, nginx, docker logs, 컨테이너 로그 — cs/architecture
- [[web-storage]] — sessionStorage, localStorage, 웹 스토리지, 탭 저장소, 새로고침 상태 유지, 모듈 변수 수명 — cs/browser
- [[x-forwarded-for]] — X-Forwarded-For, XFF, X-Real-IP, 클라이언트 IP, 프록시 뒤 IP — cs/network

## language
- [[discriminated-union]] — 판별 유니온, tagged union, 타입 좁히기, narrowing, in 연산자 좁히기, 타입 가드 — language/typescript

## framework
- [[environment-variables]] — 환경변수, env, NEXT_PUBLIC, .env.local — framework/nextjs
- [[hydration]] — 하이드레이션, hydration mismatch, 하이드레이션 불일치, useSyncExternalStore, getServerSnapshot — framework/react
- [[prerendering]] — 사전 렌더링, 정적 렌더링, SSG, ISR, 정적 셸, static shell — framework/nextjs
- [[proxy]] — Next.js proxy, Next.js middleware, 미들웨어, proxy.ts, proxyClientMaxBodySize, 프록시 본문 한도 — framework/nextjs

## library
- [[nextauth-callbacks]] — NextAuth 콜백, Auth.js callbacks, jwt 콜백, session 콜백, events.signOut, useSession, getSession — library/next-auth
- [[sentry]] — Sentry, 에러 모니터링, 오류 수집, error tracking, onRequestError — library/sentry

## tooling
- [[backward-compatible-deploy]] — 하위 호환 배포, 배포 시차 대응, 배포 순서, expand-contract, parallel change — tooling/deployment
- [[branch-strategy]] — 브랜치 전략, git 브랜치 동기화, develop→main 반영, git flow, 배포 브랜치 — tooling/git
- [[docker-layer-cache]] — Docker 레이어 캐시, 도커 빌드 캐시, CI 빌드 속도, 이미지 빌드 속도, 멀티 스테이지 빌드 — tooling/build
- [[git-cherry-pick]] — git cherry-pick, 체리픽, 특정 커밋만 반영, 커밋 골라 옮기기 — tooling/git
- [[git-worktree]] — git worktree, 워크트리, 브랜치 동시 체크아웃 — tooling/git
- [[mcp]] — MCP, Model Context Protocol, MCP 서버, 커넥터, 도구 연동 — tooling/ai-tools
- [[node-version-management]] — Node.js 버전 관리, .nvmrc, engines.node, Docker 베이스 이미지 태그, 런타임 버전, Node 보안 업데이트 — tooling/build
- [[regression-testing]] — 회귀 테스트, regression test, 업그레이드 전후 비교, 동작 불변 확인 — tooling/testing
- [[vercel-preview-deployment]] — Vercel 프리뷰 배포, preview deployment, 미리보기 배포, 운영 배포 — tooling/deployment

## domain
- [[card-expiry-format]] — 카드 유효기간 형식, MMYY, YYMM, expiry date, 카드 만료일, 유효기간 마스킹 — domain/payment
