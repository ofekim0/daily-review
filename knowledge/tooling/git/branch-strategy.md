---
title: branch-strategy
category: tooling/git
tags: [git, branch, release, deployment]
status: 🔴
version: 공통
aliases: [브랜치 전략, git 브랜치 동기화, main→develop 동기화, develop→main 반영, git flow, 배포 브랜치, 개발·운영 브랜치 분리]
created: 2026-12-17
updated: 2026-12-17
verified: false
---

# 브랜치 전략 (develop·main 분리)

## 한 줄 정의
개발 서버용 브랜치(develop)와 운영용 브랜치(main)를 나눠 두고, **어떤 변경을 언제 어느 브랜치에 어떤 경로로 넣을지** 정한 규칙.

## 핵심 원리
- 흔한 구조: 작업 브랜치(feature/fix) → develop에 머지(개발 서버 배포·검증) → main에 반영(운영 배포).
- main에 넣는 방법은 크게 둘이다.
  1. **develop → main 일괄 머지**: 간단하지만, develop에 있는 **모든 작업**(남의 것, 아직 검증 안 된 것 포함)이 같이 운영으로 간다.
  2. **작업 브랜치 → main PR 각각**(또는 main 기준 cherry-pick): 운영에 나갈 것을 하나씩 고를 수 있다. 대신 같은 변경이 두 브랜치에 각각 들어가 관리할 PR이 늘어난다. → [[git-cherry-pick]]
- 작업 브랜치를 **어디서 따느냐**가 중요하다. develop에서 따면 develop의 다른 작업을 끌고 다녀 main PR에 남의 변경이 섞인다. main에 바로 갈 수정은 main(origin/main)에서 딴다.
- 두 브랜치는 시간이 지나면 어긋난다(main에만 들어간 핫픽스, develop에만 있는 미배포 기능). 그래서 주기적으로 **main → develop 동기화**를 해 둬야 다음 반영 때 충돌과 "모르는 diff"가 줄어든다.
- 배포 순서가 있는 변경(서버가 먼저 나가야 하는 프론트 변경 등)은 브랜치 전략만으로 해결되지 않는다. 머지 시점을 서버 배포에 맞춰야 한다. → [[backward-compatible-deploy]]

## 예시
```bash
# 1) main으로 바로 갈 수정: 운영 기준에서 브랜치를 딴다
git switch -c fix/login-bug origin/main
# ...작업·커밋...
gh pr create --base main      # 운영 PR
gh pr create --base develop   # 같은 브랜치로 개발 서버 PR (충돌 없으면)

# 2) develop과 main이 얼마나 다른지 먼저 본다
git log --oneline origin/main..origin/develop    # develop에만 있는 커밋
git log --oneline origin/develop..origin/main    # main에만 있는 커밋

# 3) 머지 뒤 "바뀐 파일이 왜 이렇게 많지?" — 내 커밋 말고 무엇이 섞였는지
git log --oneline --no-merges <이전 main>..origin/main
```

## 자주 하는 실수 / 주의점
- develop에서 브랜치를 따서 main PR을 올림 → 남의 미배포 작업까지 운영에 나간다. PR의 커밋 목록을 꼭 확인한다.
- "develop → main 한 번에"를 습관처럼 쓰는 것. develop에 검증 안 된 작업이 하나라도 있으면 같이 나간다. 일괄 머지 전에 `origin/main..origin/develop` 목록을 전부 확인한다.
- 머지 후 GitHub "Files changed"가 예상보다 많을 때 당황하는 것. 두 브랜치의 차이(다른 사람이 main·develop 한쪽에만 넣은 작업)가 비교 기준에 따라 함께 보이는 경우가 많다. 커밋 단위로 누가 넣은 것인지 확인하면 된다.
- 두 PR(develop용·main용)에 같은 커밋이 실려 있는데 한쪽만 머지하고 잊는 것. 반영 상태를 표로 관리하면 좋다.
- 같은 파일의 다른 부분을 각자 지운 두 브랜치를 develop에서 합치면 충돌이 난다. 충돌 해결 결과가 두 의도를 모두 지키는지(둘 다 지운 결과인지) 확인한다.

## 실무에서 마주친 맥락
- [[2026-12-04]] — main→develop 동기화 필요성으로 처음 등장
- [[2026-12-15]] — 운영·개발 브랜치 어긋남 정리
- [[2026-12-17]] — 보안 수정 여러 건을 운영에 넣을 때 develop→main 일괄 반영 대신 main PR을 각각 머지하기로 정하고, 머지 후 diff에 다른 작업이 섞여 보인 이유를 확인

## 복습 질문
- develop→main 일괄 머지와 main PR 개별 머지의 장단점은?
- main에 바로 나갈 수정 브랜치는 어디서 따야 하고, 그 이유는?
- 두 브랜치가 얼마나 다른지 확인하는 git 명령은?

## 공식 문서
- https://git-scm.com/book/en/v2/Git-Branching-Branching-Workflows
- https://docs.github.com/en/get-started/using-github/github-flow
