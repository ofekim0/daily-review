# daily-review 설치 스크립트 (Windows PowerShell 5.1 이상)
# 사용법: daily-review 폴더에서  powershell -ExecutionPolicy Bypass -File scripts\install.ps1
param([switch]$NoTask)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Utf8NoBom = New-Object System.Text.UTF8Encoding $false
Set-Location $Root

Write-Host "설치 위치: $Root"

# 1. 필수 프로그램 확인
foreach ($cmd in 'node', 'git', 'claude') {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
        throw "$cmd 명령을 찾을 수 없습니다. 설치 후 다시 실행하세요."
    }
}

# 2. 개인 설정 파일 생성
if (-not (Test-Path 'config.json')) {
    Copy-Item 'config.example.json' 'config.json'
    Write-Host "config.json 생성 → repos 경로를 실제 레포 위치로 수정하세요." -ForegroundColor Yellow
}
if (-not (Test-Path 'inbox.md')) {
    Copy-Item 'templates\inbox.md' 'inbox.md'
}

# 3. git 레포 초기화
if (-not (Test-Path '.git')) {
    git init -b main | Out-Null
    git add -A
    git commit -m "daily-review 초기 구성" | Out-Null
    Write-Host "git 레포 초기화 완료"
}

# 4. 커맨드 파일 설치 (~/.claude/commands/daily-review.md)
$config = [IO.File]::ReadAllText((Join-Path $Root 'config.json'), [Text.Encoding]::UTF8) | ConvertFrom-Json
$maxNew = if ($config.maxNewConcepts) { $config.maxNewConcepts } else { 3 }
$claudeHome = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $env:USERPROFILE '.claude' }
$cmdDir = Join-Path $claudeHome 'commands'
New-Item -ItemType Directory -Force $cmdDir | Out-Null

$template = [IO.File]::ReadAllText((Join-Path $Root 'templates\daily-review.command.md'), [Text.Encoding]::UTF8)
$content = $template.Replace('{{DAILY_REVIEW_HOME}}', ($Root -replace '\\', '/')).Replace('{{MAX_NEW_CONCEPTS}}', "$maxNew")
[IO.File]::WriteAllText((Join-Path $cmdDir 'daily-review.md'), $content, $Utf8NoBom)
Write-Host "커맨드 설치: $(Join-Path $cmdDir 'daily-review.md')"

# 5. 작업 스케줄러 등록
if (-not $NoTask) {
    & (Join-Path $PSScriptRoot 'register-task.ps1')
}

Write-Host ""
Write-Host "설치 완료. 다음 단계:" -ForegroundColor Green
Write-Host "  1) config.json 의 repos 경로 수정 (수정 후 install.ps1 을 다시 실행할 필요는 없음, maxNewConcepts 변경 시에만 재실행)"
Write-Host "  2) 아무 프로젝트에서 Claude Code 를 열고 /daily-review 로 첫 수동 실행"
Write-Host "  3) (선택) 개인 GitHub private 레포 연결: git remote add origin <주소>; git push -u origin main"
