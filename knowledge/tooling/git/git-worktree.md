---
title: git-worktree
category: tooling/git
tags: [git, worktree, branch, workflow]
status: 🔴
version: 공통 (Git 2.5+)
aliases: [git worktree, 워크트리, 작업 트리 여러 개, 브랜치 동시 체크아웃]
created: 2026-12-10
updated: 2026-12-10
verified: false
---

# git worktree

## 한 줄 정의
저장소 하나(`.git`)에 **작업 폴더를 여러 개** 붙여서, 서로 다른 브랜치를 동시에 체크아웃해 두는 기능.

## 핵심 원리
- 보통은 폴더 하나에 브랜치 하나다. 다른 브랜치를 보려면 `stash`하거나 커밋하고 `checkout`해야 한다.
- `git worktree add <경로> <브랜치>`는 새 폴더를 만들고 그 브랜치를 체크아웃한다. **커밋·브랜치·원격 정보는 원래 저장소와 공유**하고, 작업 파일·인덱스(스테이징)·HEAD만 폴더마다 따로 가진다.
  - 그래서 `clone`을 새로 하는 것보다 빠르고, 한쪽에서 만든 커밋을 다른 폴더에서 바로 `cherry-pick`할 수 있다.
- **같은 브랜치는 두 worktree에서 동시에 체크아웃할 수 없다**(기본 동작). 한 브랜치를 두 곳에서 고치다 꼬이는 것을 막는다.
- `node_modules`, `.env.local`처럼 git이 추적하지 않는 파일은 새 worktree에 **없다**. 의존성 설치와 로컬 env 복사가 따로 필요하다.
- 다 쓰면 `git worktree remove <경로>`로 지운다. 폴더만 지우면 git에 기록이 남으므로 `git worktree prune`으로 정리한다.

## 예시
```bash
# 현재 폴더는 feature/a 작업 중. 손대지 않고 release 브랜치에 같은 수정을 넣고 싶다
git worktree add ../app-release release/1.x
cd ../app-release
git cherry-pick <feature/a의 커밋>
pnpm install && pnpm test
git push

# 버전 비교: 기준 브랜치를 다른 폴더에 띄워 포트를 나눠 동시에 실행
git worktree add ../app-base main
(cd ../app-base && pnpm dev -p 3001) &
pnpm dev -p 3002

# 정리
git worktree list
git worktree remove ../app-release
```

## 자주 하는 실수 / 주의점
- 새 worktree에서 바로 실행했는데 실패 → `node_modules`·로컬 env가 없다.
- 지운 줄 알았던 worktree 때문에 "이미 체크아웃된 브랜치" 오류 → `git worktree list`로 확인 후 `remove`/`prune`.
- 임시 폴더(예: OS temp)에 만든 worktree에 커밋하지 않은 작업을 두고 잊으면 유실된다. 작업이 끝나면 커밋·푸시 여부를 확인하고 지운다.
- dev 서버 여러 개를 동시에 띄우면 메모리를 많이 쓴다. 필요한 만큼만 띄운다.
- worktree는 "다른 폴더"일 뿐 같은 저장소다. 한쪽에서 `git branch -D`, `git gc` 등을 하면 다른 worktree에도 영향이 있다.

## 실무에서 마주친 맥락
- [[2026-12-04]] — 다른 브랜치 작업을 건드리지 않고 별도 폴더에서 확인
- [[2026-12-09]] — 같은 수정 커밋을 다른 기준 브랜치 2개에 각각 적용, 업그레이드 전후 버전을 따로 띄워 수치 재현
- [[2026-12-10]] — 업그레이드 전후 dev 서버를 다른 포트로 동시에 띄워 회귀 비교, 점검용 변이 시험을 임시 worktree에서만 수행

## 복습 질문
- `git worktree add`와 `git clone`을 새로 하는 것의 차이는? 무엇을 공유하고 무엇을 따로 갖나?
- 같은 브랜치를 두 worktree에서 체크아웃하려 하면 어떻게 되나? 왜 그렇게 막아 두었을까?
- 새 worktree에서 앱이 실행되지 않을 때 먼저 확인할 두 가지는?

## 공식 문서
- https://git-scm.com/docs/git-worktree
