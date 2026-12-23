# security

## 인증
- 🔴 [[jwt]]
- 🔴 [[replay-attack]]
- 🔴 [[session-cookie]]
- 🔴 [[sso]]

## 세션·쿠키 (HttpOnly·SameSite·기억된 기기)
- 🔴 [[session-cookie]]
- 🔴 [[web-storage]] (cs/browser)

## 비밀값 보관·폐기·교체
- 🔴 [[secret-management]]
- 🔴 [[shared-secret-header-auth]]
- 🔴 [[environment-variables]] (framework/nextjs)

## 토큰 관리 (발급·갱신·폐기)
- 🔴 [[jwt]]

## 개인정보 보호
- 🔴 [[jwt]]
- 🔴 [[card-expiry-format]]
- 🔴 [[sensitive-data-masking]]

## 응답 최소화·마스킹 (카드번호 등)
- 🔴 [[sensitive-data-masking]]
- 🔴 [[card-expiry-format]] (domain/payment)

## 서버 간 호출 인증 (공유 비밀·서버 토큰)
- 🔴 [[shared-secret-header-auth]]
- 🔴 [[api-gateway]] (cs/architecture)

## 창 간 메시지 검증 (postMessage origin·source)
- 🔴 [[postmessage]] (cs/browser)

## 인가 (권한 검사)
- 🔴 [[idor]]
- 🔴 [[fail-closed]]

## 판정 불가·오류 시 정책 (fail-closed / fail-open)
- 🔴 [[fail-closed]]

## 공개 링크·토큰
- 🔴 [[idor]]

## 요청 출처 검증 (CSRF)
- 🔴 [[origin-header]]

## 재전송 방지 (1회 사용·nonce·서버 세션)
- 🔴 [[session-cookie]]
- 🔴 [[replay-attack]]
- 🔴 [[origin-header]]

## 인증 유효시간·민감 동작 재인증
- 🔴 [[replay-attack]]
- 🔴 [[fail-closed]]
- 🔴 [[web-storage]] (cs/browser)

## SMS 인증번호(OTP)·1회용 ticket
- 🔴 [[replay-attack]]

## 자동로그인·refresh token rotation
- 🔴 [[jwt]]
- 🔴 [[race-condition]] (cs/concurrency)

## 접근 제어 (IP·서비스 단위)
- 🔴 [[api-gateway]] (cs/architecture)
