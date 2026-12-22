---
title: docker-layer-cache
category: tooling/build
tags: [docker, build, cache, ci, github-actions, dockerfile]
status: 🔴
version: Docker BuildKit
aliases: [Docker 레이어 캐시, 도커 빌드 캐시, CI 빌드 속도, 이미지 빌드 속도, build cache, 멀티 스테이지 빌드]
created: 2026-12-22
updated: 2026-12-22
verified: false
---

# Docker 레이어 캐시

## 한 줄 정의
Dockerfile의 각 명령 결과를 저장해 두고, **재료가 그대로면 다시 실행하지 않고 재사용**하는 기능.

## 핵심 원리
- Dockerfile은 위에서 아래로 한 줄씩 실행되고, 줄마다 결과(레이어)가 쌓인다.
- **한 줄이 바뀌면 그 줄부터 아래는 전부 다시 실행된다.** 그래서 순서가 속도를 정한다. 잘 안 바뀌는 것을 위에, 자주 바뀌는 것을 아래에 둔다.
- 캐시를 쓸지 판단하는 기준
  - `COPY`: 복사할 **파일 내용**이 같은가
  - `RUN`: **명령 문자열**과 앞 단계가 같은가. 명령이 받아 오는 외부 내용이 바뀌었는지는 모른다.
- **의존성 설치와 소스 복사를 나누는 이유**: 잠금 파일만 먼저 복사해 설치하면, 소스만 고친 커밋에서는 설치 단계를 건너뛴다. 소스를 먼저 전부 복사하면 글자 하나만 바꿔도 설치부터 다시 한다.
- **내 PC에서는 빠른데 CI에서는 느린 이유**: CI가 매번 새 가상 머신에서 돌면 이전 캐시가 없다. Dockerfile 순서가 좋아도 처음부터 빌드한다. 캐시를 외부(GitHub Actions 캐시, 이미지 저장소)에 저장하고 불러오도록 따로 설정해야 한다.
- **캐시로 줄지 않는 시간도 있다**: 소스가 바뀌면 앱 빌드 자체는 매번 실행된다. 이 시간이 대부분이라면 "PR마다 이미지를 꼭 만들어야 하나"를 먼저 따진다.

## 예시
```dockerfile
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml ./        # 잠금 파일이 그대로면
RUN corepack enable pnpm && pnpm i --frozen-lockfile   # 여기까지 재사용

FROM node:24-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .                                   # 소스가 바뀌면 여기부터 다시 실행
RUN corepack enable pnpm && pnpm build
```
```yaml
# GitHub Actions: 캐시를 외부에 저장하고 불러오기
- uses: docker/setup-buildx-action@v3
- uses: docker/build-push-action@v6
  with:
    context: .
    push: ${{ github.event_name != 'pull_request' }}  # PR에서는 올리지 않음
    cache-from: type=gha
    cache-to: type=gha,mode=max   # 중간 단계(deps, builder)의 레이어까지 저장
```

## 자주 하는 실수 / 주의점
- **멀티 스테이지인데 최종 단계만 캐시**: 기본값(`mode=min`)은 최종 이미지의 레이어만 저장한다. 시간이 오래 걸리는 설치 단계는 중간 단계에 있으므로 `mode=max`가 필요하다.
- **`.dockerignore`가 없음**: `.git`, 로그, 로컬 `node_modules`까지 `COPY . .` 대상이 되어, 관계없는 변경에도 캐시가 깨지고 전송량이 늘어난다.
- **캐시 때문에 보안 업데이트가 안 들어감**: `RUN apk upgrade`는 명령이 그대로라 예전 결과를 재사용한다. 베이스 이미지도 로컬에 있는 것을 쓸 수 있다. 업데이트가 목적이면 `--pull`이나 `--no-cache`로 빌드하고 결과 버전을 확인한다(→ [[node-version-management]]).
- **비밀값을 `COPY`나 `ARG`로 넣음**: 나중 줄에서 지워도 이전 레이어나 빌드 기록에 남을 수 있다. BuildKit의 secret 마운트를 쓴다.
- **PR에서 이미지 빌드를 빼면서 검증까지 빠짐**: 속도를 위해 뺀다면 lint·타입 검사·앱 빌드는 PR에 남긴다. Dockerfile 자체의 오류는 머지 후에야 드러난다는 점도 감안한다.

## 실무에서 마주친 맥락
- [[2026-12-08]] — PR 검사와 배포가 느린 이유를 조사하며 프론트와 백엔드의 이미지 빌드 방식을 비교
- [[2026-12-15]] — PR마다 이미지 빌드와 업로드까지 해서 6~7분이 걸리는 구성을 확인하고, 줄일 때의 위험을 검토

## 복습 질문
- `COPY . .`를 의존성 설치보다 위에 두면 왜 느려지나?
- 같은 Dockerfile인데 내 PC에서는 빠르고 CI에서는 느린 이유는?
- 캐시가 보안 업데이트를 막는 상황은 어떤 경우인가?

## 공식 문서
- https://docs.docker.com/build/cache/
- https://docs.docker.com/build/cache/optimize/
- https://docs.docker.com/build/ci/github-actions/cache/
