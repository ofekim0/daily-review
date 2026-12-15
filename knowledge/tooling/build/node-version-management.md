---
title: node-version-management
category: tooling/build
tags: [nodejs, build, nvmrc, engines, docker, vercel, security-update]
status: 🔴
version: Node.js 24 LTS 기준
aliases: [Node.js 버전 관리, Node 버전 고정, .nvmrc, engines.node, Docker 베이스 이미지 태그, 런타임 버전, Node 보안 업데이트]
created: 2026-12-15
updated: 2026-12-15
verified: false
---

# Node.js 버전 관리

## 한 줄 정의
"이 프로젝트는 어떤 Node 버전으로 돌아가는가"를 **여러 곳(.nvmrc, package.json engines, Docker 이미지, 호스팅 설정)** 이 각자 정하므로, 버전을 올릴 때는 **실제 런타임을 정하는 곳**을 찾아 바꾸고 배포 결과에서 확인하는 일.

## 핵심 원리
- 버전을 적는 곳마다 **영향 범위가 다르다**.

| 위치 | 누가 읽나 | 실제 운영 런타임을 정하나 |
|---|---|---|
| `.nvmrc` | 개발자 PC의 nvm·fnm, 일부 CI·호스팅 | 호스팅이 읽는 경우에만 |
| `package.json` `engines.node` | npm(경고), 일부 호스팅(메이저 선택) | 호스팅이 읽는 경우, 보통 **메이저만** |
| Dockerfile `FROM node:24-alpine` | 이미지 빌드 | **예 (컨테이너 배포)** |
| 호스팅 프로젝트 설정 (Node.js Version) | 플랫폼 빌드·함수 | **예 (서버리스·PaaS)** |

- **부동 태그**: `node:24-alpine`, `engines: "24.x"` 처럼 메이저만 적으면 "빌드 시점의 최신 24.x"가 들어간다. 패치 버전은 **다시 빌드(재배포)해야** 바뀐다. 코드 변경이 없어도 재빌드가 필요한 이유다.
- **보안 권고 대응 순서**: ① 영향 범위(예: 24.x 중 24.24.0 미만) 확인 → ② 런타임을 정하는 곳 파악 → ③ 수정·재빌드 → ④ **빌드 로그나 실행 환경에서 `node -v`로 실제 버전 확인**. ④가 없으면 "올렸다"는 추측일 뿐이다.

## 예시
```jsonc
// package.json — 빌드 로그에 실제 패치 버전을 남기는 방법
{
  "engines": { "node": "24.x" },          // 메이저만 고정
  "scripts": { "build": "node -v && next build" }
}
```
```dockerfile
# 부동 태그: 빌드할 때마다 최신 24.x (캐시된 옛 이미지가 쓰일 수 있음)
FROM node:24-alpine
# 정확 고정: 재현성은 높지만 보안 패치 때마다 직접 올려야 함
FROM node:24.24.0-alpine
```
```bash
# 캐시된 베이스 이미지 대신 최신 태그를 받아 빌드
docker build --pull -t app .
```

## 자주 하는 실수 / 주의점
- **`.nvmrc`만 고치고 끝냄**: 개발자 PC 버전만 바뀌고 운영은 그대로일 수 있다. 운영 런타임을 정하는 곳을 따로 확인한다.
- **재빌드 없이 끝냄**: 부동 태그·메이저 지정은 재빌드해야 새 패치가 들어온다.
- **빌드 캐시**: 빌드 머신에 예전 베이스 이미지가 남아 있으면 `--pull` 없이 옛 패치 버전이 그대로 들어갈 수 있다.
- **잊힌 배포 경로**: 오래된 설정 파일(예: 예전 PaaS용 설정에 남은 옛 런타임 지정)이 아직 쓰이는지 확인하지 않으면 취약 버전이 남는다.
- **로그 표기 범위**: 플랫폼 로그가 `24.x`처럼 메이저만 보여 주면 실제 패치 버전은 알 수 없다. 직접 `node -v`를 찍는다.

## 실무에서 마주친 맥락
- [[2026-12-14]] — Node.js 보안 업데이트 권고에 따라 `.nvmrc`를 올리고, 컨테이너 배포는 베이스 이미지 부동 태그라 재빌드로 반영됨을 확인, 운영 반영 PR은 해당 커밋만 골라 별도 구성
- [[2026-12-15]] — 서버리스 호스팅 프로젝트의 Node 버전을 올리며 빌드 스크립트에 `node -v`를 넣어 프리뷰·운영 빌드 로그에서 실제 패치 버전을 확인

## 복습 질문
- `engines.node: "24.x"` 인 프로젝트에서 보안 패치 버전을 반영하려면 무엇을 해야 하나?
- Docker 베이스 이미지를 부동 태그로 쓸 때와 정확 버전으로 고정할 때의 장단점은?
- "버전을 올렸다"를 확인했다고 말하려면 어떤 증거가 있어야 하나?

## 공식 문서
- https://nodejs.org/en/about/previous-releases
- https://docs.npmjs.com/cli/v10/configuring-npm/package-json#engines
- https://github.com/nvm-sh/nvm
- https://docs.docker.com/build/building/best-practices/
- https://vercel.com/docs/functions/runtimes/node-js
