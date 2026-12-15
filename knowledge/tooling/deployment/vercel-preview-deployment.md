---
title: vercel-preview-deployment
category: tooling/deployment
tags: [vercel, deployment, preview, production, build-log, branch]
status: 🔴
version: Vercel (2026-12 기준)
aliases: [Vercel 프리뷰 배포, preview deployment, 프리뷰 배포, 미리보기 배포, production deployment, 운영 배포]
created: 2026-12-15
updated: 2026-12-15
verified: false
---

# Vercel 프리뷰 배포

## 한 줄 정의
Git에 브랜치를 push하면 Vercel이 그 커밋으로 **운영과 분리된 임시 주소의 배포(Preview)** 를 자동으로 만들어, 머지 전에 실제 빌드·동작을 확인할 수 있게 하는 기능. 운영 브랜치(보통 main)에 머지되면 **Production 배포**가 만들어진다.

## 핵심 원리
- **환경 3종**: Local(개발 PC) / Preview(운영 브랜치가 아닌 브랜치·PR) / Production(운영 브랜치). 환경변수도 환경별로 따로 설정한다.
- **배포 = 커밋 단위**: 각 push마다 새 배포가 생기고 고유 주소를 받는다. 브랜치별 고정 별칭 주소도 생긴다.
- **같은 빌드 과정**: 프리뷰도 운영과 같은 방식으로 빌드되므로, **런타임 버전·빌드 오류·빌드 로그**를 운영 반영 전에 확인하는 용도로 쓸 수 있다.
- **확인 위치**: 대시보드 Deployments → 해당 배포 → Build Logs. GitHub 커밋 상태(status)에도 배포 결과가 붙는다.

## 예시
```text
1) 새 브랜치 push        → Preview 배포 생성 (https://<project>-git-<branch>-<team>.vercel.app 형태)
2) Build Logs 확인       → 빌드 성공, 런타임 버전 등 확인
3) PR → main 머지        → Production 배포 생성 (운영 도메인에 연결)
4) Production Build Logs 다시 확인
```
```bash
# 커밋의 배포 상태를 GitHub API로 확인 (일반 예시)
gh api repos/<owner>/<repo>/commits/<sha>/statuses --jq '.[] | [.context, .state] | @tsv'
```

## 자주 하는 실수 / 주의점
- **프리뷰 주소는 운영 도메인이 아님**: 출처(Origin) 허용 목록을 운영 도메인으로 좁히면 프리뷰에서는 상태 변경 API가 막힌다. 프리뷰에서 무엇을 테스트할 수 있는지 미리 정한다. → [[origin-header]]
- **프리뷰 접근 보호**: 프리뷰 주소가 외부에 열려 있으면 운영 전 코드·기능이 노출된다. 배포 보호(로그인 요구 등) 설정을 확인한다. 오래된 프리뷰 배포도 남아 있다.
- **환경변수 차이**: Preview와 Production 환경변수가 다르면 "프리뷰에서 됐다"가 운영 보장이 아니다.
- **프리뷰 확인 ≠ 운영 확인**: 머지 후 Production 배포 로그를 한 번 더 확인한다.
- **같은 저장소에서 여러 서비스 배포**: 한 빌드가 여러 도메인에 연결되면, 한 도메인용 변경이 다른 도메인에도 함께 나간다.

## 실무에서 마주친 맥락
- [[2026-12-04]] — 개발 브랜치 프리뷰가 어느 백엔드 주소를 부르는지 빌드 결과물로 확인
- [[2026-12-08]] — 문서 갱신 PR의 Vercel 배포 실패 확인 후 머지
- [[2026-12-15]] — Node 버전 변경 브랜치를 push해 프리뷰 빌드 로그에서 실제 버전을 확인한 뒤 운영에 머지, 운영 빌드 로그 재확인

## 복습 질문
- 프리뷰 배포와 운영 배포는 어떤 조건에서 각각 만들어지나?
- 출처 허용 목록을 운영 도메인만으로 좁히면 프리뷰에서 무엇이 달라지나?
- 프리뷰에서 확인했는데도 운영 배포 후 다시 확인해야 하는 이유는?

## 공식 문서
- https://vercel.com/docs/deployments
- https://vercel.com/docs/deployments/environments
