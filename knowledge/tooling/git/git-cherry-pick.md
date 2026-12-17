---
title: git-cherry-pick
category: tooling/git
tags: [git, cherry-pick, branch, release]
status: 🔴
version: 공통
aliases: [git cherry-pick, 체리픽, 특정 커밋만 반영, 필요한 커밋만 운영 반영, 커밋 골라 옮기기]
created: 2026-12-17
updated: 2026-12-17
verified: false
---

# git cherry-pick

## 한 줄 정의
다른 브랜치에 있는 **특정 커밋의 변경 내용만** 골라 현재 브랜치에 새 커밋으로 다시 적용하는 명령.

## 핵심 원리
- merge는 "브랜치 전체 이력"을 합치고, cherry-pick은 "커밋 하나(또는 몇 개)의 diff"만 복사한다.
- 복사된 커밋은 **내용은 같아도 해시가 다른 새 커밋**이다. 부모 커밋이 다르기 때문이다. 그래서 같은 수정이 develop과 main에 각각 다른 해시로 존재하게 된다.
- 쓰는 상황: 개발 브랜치(develop)에 아직 운영에 내보내면 안 되는 다른 작업이 섞여 있을 때, **내 수정만 운영 브랜치(main)로** 보내고 싶을 때. 운영 기준 새 브랜치를 만들고 필요한 커밋만 cherry-pick한 뒤 PR을 연다.
- 여러 커밋은 오래된 것부터 순서대로 적용한다. 범위는 `A^..B`(A 포함 B까지).
- 충돌이 나면 merge와 같이 해결하고 `git cherry-pick --continue`, 포기하려면 `--abort`.

## 예시
```bash
# develop에 섞인 다른 작업 없이, 내 PR의 커밋 3개만 main으로
git fetch origin
git switch -c fix/some-bug-main origin/main     # 운영 기준 새 브랜치
git log --oneline origin/develop                # 옮길 커밋 해시 확인
git cherry-pick a1b2c3d e4f5g6h i7j8k9l         # 오래된 것부터

# 옮긴 결과가 develop 쪽 PR과 같은지 확인 (내용 비교)
git diff origin/main..HEAD --stat
git push -u origin fix/some-bug-main            # → main 대상 PR

# 충돌 시
git status                    # 충돌 파일 확인 후 수정
git add <파일>
git cherry-pick --continue    # 또는 git cherry-pick --abort
```

## 자주 하는 실수 / 주의점
- **의존하는 커밋을 빼먹는 것**: 옮긴 커밋이 develop에만 있는 다른 커밋(함수 추가, 파일 이동 등)에 기대고 있으면 main에서 빌드가 깨진다. 옮긴 뒤 반드시 타입 검사·테스트·빌드를 돌린다.
- **merge 커밋을 그대로 cherry-pick**하려다 오류. merge 커밋은 `-m 1` 옵션이 필요하고 의도와 다른 결과가 나오기 쉬우므로, 보통 PR 안의 일반 커밋들을 옮긴다.
- 해시가 달라 **나중에 develop→main 전체 머지 때 같은 변경이 두 번 나타나 보이거나 충돌**할 수 있다. 내용이 같으면 git이 대부분 알아서 처리하지만, 그 사이 같은 줄을 또 고쳤으면 충돌한다.
- cherry-pick을 습관적으로 쓰면 어떤 수정이 어디에 들어갔는지 추적이 어려워진다. PR 설명에 "develop PR #N의 커밋 a1b2c3d 등을 옮김"처럼 원본을 적어 둔다. `git cherry-pick -x`는 커밋 메시지에 원본 해시를 자동으로 남긴다.

## 실무에서 마주친 맥락
- [[2026-12-14]] — 필요한 커밋만 운영 브랜치에 반영하는 방법으로 처음 등장
- [[2026-12-17]] — 개발 브랜치에 운영 미반영 작업이 섞여 있어, 버그 수정 PR의 커밋만 운영 기준 브랜치로 옮겨 PR

## 복습 질문
- merge와 cherry-pick은 무엇을 가져오는지가 어떻게 다른가?
- cherry-pick한 커밋의 해시가 원본과 다른 이유는?
- cherry-pick으로 운영 PR을 만든 뒤 반드시 확인해야 할 것은 무엇인가?

## 공식 문서
- https://git-scm.com/docs/git-cherry-pick
