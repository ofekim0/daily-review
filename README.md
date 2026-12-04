# daily-review

평일 오후 4시 30분, 지난 정리 이후의 업무를 Claude Code가 수집해서 **업무 일지**와 **개념 지식 베이스**를 정리합니다.

## 설치 (Windows)

필요한 것: Node.js, Git, Claude Code (`claude` 명령)

1. 이 폴더를 원하는 위치에 둡니다. 예: `C:\Users\<나>\daily-review`
2. PowerShell을 열고 폴더로 이동한 뒤 실행합니다.
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\install.ps1
   ```
   설치 스크립트가 하는 일: `config.json`·`inbox.md` 생성, git 초기화, `~/.claude/commands/daily-review.md` 설치, 작업 스케줄러 등록(평일 16:30)
3. `config.json`의 `repos`에 수집할 회사 레포 경로를 적습니다.
   - `gitAuthorEmail`을 비워 두면 전역 `git config user.email`을 씁니다.
   - `maxNewConcepts`(하루 새 개념 한도)를 바꾸면 `install.ps1 -NoTask`를 다시 실행합니다.
4. 아무 프로젝트에서 Claude Code를 열고 `/daily-review`로 첫 실행을 해 봅니다.
   - 다른 프로젝트 폴더에서 실행하면 daily-review 폴더에 파일을 쓸 때 권한 확인이 뜰 수 있습니다. 허용하면 됩니다. 자동 실행은 daily-review 폴더에서 돌기 때문에 확인 없이 진행됩니다.
5. (선택) 개인 GitHub private 레포 연결
   ```powershell
   git remote add origin https://github.com/<계정>/daily-review.git
   git push -u origin main
   ```
   연결해 두면 정리할 때마다 자동으로 push합니다. `logs/`, `inbox.md`, `config.json`은 `.gitignore`에 들어 있어 올라가지 않습니다.

## 동작 방식

```
16:30 작업 스케줄러
  └─ run-daily.ps1
       └─ claude -p "/daily-review"   (허용 도구: 읽기·쓰기·node·git만)
            1. collect.mjs  → 지난 체크포인트 이후 수집 → .cache/digest.md
            2. logs/ 일지 작성 (작업한 날짜 기준)
            3. knowledge/ 개념 생성·보강 (INDEX.md로 중복 확인, 하루 최대 3개)
            4. inbox 비우기 → git commit/push
            5. collect.mjs --finish → 체크포인트 갱신
       └─ 완료 알림 (윈도우 토스트)
```

- **수집 대상**: 설정한 레포의 내 커밋, 커밋 안 된 변경, Claude Code 세션 기록(`~/.claude/projects`), `inbox.md`
- **체크포인트**: 정리가 끝까지 성공했을 때만 갱신됩니다. 실패하면 다음 실행에서 같은 구간을 다시 수집합니다.
- **야근한 날**: 따로 할 일이 없습니다. 4시 30분 이후 작업은 다음 자동 실행에서 수집되어 실제 작업한 날짜의 일지에 붙습니다. 그날 바로 보고 싶을 때만 `/daily-review`를 직접 실행하세요.
- **PC가 꺼져 있었다면**: 켜진 뒤 놓친 실행을 한 번 따라잡습니다.
- **작업이 없는 날**: 일지를 만들지 않고 알림도 띄우지 않습니다.

## 폴더 구조

```
daily-review/
├── logs/YYYY-MM/YYYY-MM-DD.md   업무 일지 (로컬 전용)
├── knowledge/
│   ├── INDEX.md                 개념명·별칭 색인
│   ├── _candidates.md           한도 때문에 미뤄 둔 개념 후보
│   └── <대분류>/<기술명>/
│       ├── _index.md            세부 섹션별 목차
│       └── <개념>.md
├── achievements/                이력서용 성과 정리 (3단계에서 사용)
├── inbox.md                     커밋·세션에 안 남는 일을 적는 메모 (로컬 전용)
├── config.json                  수집 대상 레포 설정 (로컬 전용)
├── scripts/                     수집·실행·설치 스크립트
└── templates/                   커맨드 원본
```

대분류: `cs` `language` `framework` `library` `tooling` `domain`

## 개념 파일의 status

| 표시 | 의미 |
|---|---|
| 🔴 | 처음 봄 (새 개념의 기본값) |
| 🟡 | 대충 앎 |
| 🟢 | 남에게 설명 가능 (이후 같은 개념은 링크만 걸림) |

status와 `verified`는 **직접** 바꿉니다. Claude는 바꾸지 않습니다.

## 자주 쓰는 명령

```powershell
Start-ScheduledTask -TaskName DailyReview              # 자동 실행을 지금 바로 테스트
Get-Content .cache\digest.md                            # 마지막 수집 결과 보기
Get-ChildItem .cache\run-*.log | Sort LastWriteTime | Select -Last 1 | Get-Content   # 마지막 실행 로그
Unregister-ScheduledTask -TaskName DailyReview -Confirm:$false   # 자동 실행 해제
```

## 문제 해결

- **알림이 안 뜸**: Windows 설정 → 알림에서 Windows PowerShell 알림이 켜져 있는지 확인하세요.
- **정리 실패 알림**: `.cache\run-*.log`를 확인하세요. Claude Code 로그인이 만료됐다면 터미널에서 `claude`를 한 번 실행해 로그인하면 됩니다.
- **처음부터 다시 수집하고 싶음**: `.last_run`을 지우면 오늘 0시부터 수집합니다. 특정 시각부터라면 `.last_run`에 `2026-12-01T00:00:00+09:00` 형식으로 적으세요.
- **/daily-review가 안 보임**: `%USERPROFILE%\.claude\commands\daily-review.md`가 있는지 확인하고, 없으면 `install.ps1 -NoTask`를 다시 실행하세요.

## 다음 단계 (예정)

- `/weekly-quiz`: 🔴·🟡 개념의 복습 질문으로 주간 퀴즈
- `/monthly-achievements`: 일지의 이력서용 기록을 비식별화해서 `achievements/`에 월간 정리
