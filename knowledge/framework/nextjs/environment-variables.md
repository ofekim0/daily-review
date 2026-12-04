---
title: environment-variables
category: framework/nextjs
tags: [nextjs, env, build, deploy, vercel]
status: 🔴
version: Next.js 13+ (Pages Router·App Router 공통)
aliases: [환경변수, env, NEXT_PUBLIC, .env.local, 빌드 타임 환경변수]
created: 2026-12-04
updated: 2026-12-04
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

## 예시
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

## 실무에서 마주친 맥락
- [[2026-12-04]] — 개발계 배포가 개발 서버를 부르는지 확인하다가 빌드 시 고정되는 주소와 DNS 미등록 문제를 구분함

## 복습 질문
- `NEXT_PUBLIC_` 변수를 바꾼 뒤 재배포하지 않으면 왜 반영되지 않나?
- 배포된 사이트가 어느 API 서버를 부르는지 코드 저장소 없이 확인하는 방법은?
- 비밀 키를 `NEXT_PUBLIC_`로 넣으면 어떤 문제가 생기나?

## 공식 문서
- https://nextjs.org/docs
- https://vercel.com/docs/environment-variables
