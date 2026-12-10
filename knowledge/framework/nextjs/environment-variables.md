---
title: environment-variables
category: framework/nextjs
tags: [nextjs, env, build, deploy, vercel]
status: 🔴
version: Next.js 13+ (Pages Router·App Router 공통)
aliases: [환경변수, env, NEXT_PUBLIC, .env.local, 빌드 타임 환경변수]
created: 2026-12-04
updated: 2026-12-10
verified: false
---

# 환경변수 (Next.js)

## 한 줄 정의
코드 밖에서 환경(로컬·개발·운영)마다 다른 값을 주입하는 방법. Next.js에서 `NEXT_PUBLIC_` 값은 **빌드할 때 브라우저 코드에 문자열로 박힌다**.

## 핵심 원리
- **서버 전용 변수**(`API_SECRET` 등): 서버에서 `process.env`로 읽는다. 브라우저로 나가지 않는다.
- **`NEXT_PUBLIC_` 변수**: 빌드 시 `process.env.NEXT_PUBLIC_X` 자리가 실제 값으로 치환된다(인라인). 그래서
  - 배포 후 환경변수만 바꿔서는 반영되지 않는다 → **다시 빌드(재배포)** 해야 한다.
  - 비밀 값을 넣으면 누구나 JS 파일에서 볼 수 있다.
- 로드 순서(우선순위 높은 순): `.env.$(NODE_ENV).local` → `.env.local` → `.env.$(NODE_ENV)` → `.env`. `.env.local`은 git에 올리지 않는다.
- 배포 플랫폼(예: Vercel)은 환경(Production / Preview / Development)별·브랜치별로 값을 따로 줄 수 있다. 어떤 브랜치 빌드에 어떤 값이 들어갔는지가 곧 "그 배포가 어느 서버를 부르는가"를 결정한다.

### 어떤 .env 파일이 git에 올라가나
- Next.js 기본 `.gitignore`는 `.env*.local`만 제외한다. `.env`, `.env.development`, `.env.production`은 **프로젝트가 따로 막지 않으면 git에 추적**되고, 팀원 모두가 같은 값을 받는다.
- 그래서 관례는: 공개돼도 되는 기본값(주소 등)은 추적되는 파일에, **비밀 값은 `.env.local`이나 배포 플랫폼의 환경 변수 설정**에 둔다. 추적되는 파일에 비밀 값을 넣으면 저장소에 접근할 수 있는 모든 사람(그리고 히스토리)에 남는다. 지워도 이전 커밋에는 남아 있으므로 노출됐다면 값을 교체해야 한다.
- 어떤 파일이 추적되는지는 `git ls-files | grep env`로 확인한다.

### 서버 간 비밀 값 읽기
- 서버 전용 비밀(`NEXT_PUBLIC_` 아님)은 서버 코드에서만 읽는다. **모듈 최상단이 아니라 호출 시점에 읽고, 없으면 기존 동작**으로 두면 env가 아직 설정되지 않은 환경에서도 깨지지 않는다.
- 값의 따옴표: `KEY="abc"`와 `KEY=abc`는 같은 값으로 읽힌다. 값에 공백·`#`이 있거나 여러 줄일 때만 따옴표가 의미가 있다. `$`는 다른 변수를 참조하는 것으로 해석될 수 있어(dotenv-expand) 그대로 쓰려면 `\$`로 이스케이프한다.

## 예시
```ts
// 서버 전용 비밀: 호출 시점에 읽고, 없으면 헤더를 보내지 않는다
const serverAuthHeaders = () =>
  process.env.SERVER_SHARED_TOKEN ? { 'X-Server-Token': process.env.SERVER_SHARED_TOKEN } : {};
```

```ts
// endpoints.ts
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'https://api.example.com';

// 빌드 후 브라우저 JS (개념)
// const API_URL = "https://dev-api.example.com" ?? "https://api.example.com";
```
배포된 사이트가 실제로 어느 주소를 부르는지는 **F12 → Network 탭**의 요청 URL이나, 빌드된 JS 파일에서 주소 문자열을 검색해 확인한다.

## 자주 하는 실수 / 주의점
- 배포 설정에서 값을 바꾸고 "왜 안 바뀌지?" → 재빌드 안 함. 기존 빌드 재사용(redeploy) 방식은 새 값·브랜치 전용 값을 적용하지 않을 수 있다.
- 값이 들어간 것과 그 주소가 **실제로 살아 있는지**는 별개다(도메인이 DNS에 없으면 연결 실패).
- 로컬 `.env.local`이 운영 주소를 가리키고 있으면, 로컬 테스트가 운영 서버를 건드린다.
- 기본값(`??`)을 운영 주소로 두면 변수 누락이 조용히 운영 호출로 이어진다.
- "env는 git에 안 올라간다"고 생각하고 `.env.production`에 비밀 값을 넣음 → `.local`이 아니면 추적될 수 있다.
- 상대 서버의 env 파일이 여러 개(`.env.dev`, `.env.dev2` …)면, **내 환경이 실제로 붙는 서버**(API 주소)가 어느 파일을 쓰는지 확인하고 그 값을 맞춘다.

## 실무에서 마주친 맥락
- [[2026-12-04]] — 개발계 배포가 개발 서버를 부르는지 확인하다가 빌드 시 고정되는 주소와 DNS 미등록 문제를 구분함
- [[2026-12-10]] — 서버 간 호출용 공유 토큰을 프론트 env에 추가하면서, 어느 env 파일이 git에 추적되는지와 개발·운영 값을 어느 상대 서버 설정에서 가져올지 확인

## 복습 질문
- `NEXT_PUBLIC_` 변수를 바꾼 뒤 재배포하지 않으면 왜 반영되지 않나?
- 배포된 사이트가 어느 API 서버를 부르는지 코드 저장소 없이 확인하는 방법은?
- 비밀 키를 `NEXT_PUBLIC_`로 넣으면 어떤 문제가 생기나?
- `.env.local`과 `.env.production` 중 비밀 값을 둘 곳은? 그 이유는?

## 공식 문서
- https://nextjs.org/docs
- https://vercel.com/docs/environment-variables
