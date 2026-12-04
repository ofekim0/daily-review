# 작업 스케줄러가 호출하는 자동 실행 스크립트
$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
[Console]::OutputEncoding = [Text.Encoding]::UTF8

$cacheDir = Join-Path $Root '.cache'
New-Item -ItemType Directory -Force $cacheDir | Out-Null
$logFile = Join-Path $cacheDir ("run-{0}.log" -f (Get-Date -Format 'yyyyMMdd-HHmm'))
$summaryFile = Join-Path $Root '.last_summary.txt'
Remove-Item $summaryFile -ErrorAction SilentlyContinue

function Show-Toast([string]$title, [string]$body) {
    try {
        [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
        [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null
        $t = [Security.SecurityElement]::Escape($title)
        $b = [Security.SecurityElement]::Escape($body)
        $xml = New-Object Windows.Data.Xml.Dom.XmlDocument
        $xml.LoadXml("<toast><visual><binding template='ToastGeneric'><text>$t</text><text>$b</text></binding></visual></toast>")
        $appId = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe'
        [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($appId).Show(
            [Windows.UI.Notifications.ToastNotification]::new($xml))
    } catch {
        Add-Content $logFile "알림 표시 실패: $_"
    }
}

# claude 실행 파일 찾기 (작업 스케줄러는 PATH가 다를 수 있음)
$claude = (Get-Command claude -ErrorAction SilentlyContinue).Source
if (-not $claude) {
    foreach ($p in "$env:USERPROFILE\.local\bin\claude.exe", "$env:APPDATA\npm\claude.cmd") {
        if (Test-Path $p) { $claude = $p; break }
    }
}
if (-not $claude) {
    Add-Content $logFile 'claude 실행 파일을 찾지 못했습니다.'
    Show-Toast '일일 정리 실패' 'claude 실행 파일을 찾지 못했습니다.'
    exit 1
}

$allowed = 'Read,Write,Edit,Glob,Grep,Bash(node:*),Bash(git:*)'
& $claude -p '/daily-review' --allowedTools $allowed *>&1 | Out-File -FilePath $logFile -Encoding utf8 -Append

if (Test-Path $summaryFile) {
    $summary = ([IO.File]::ReadAllText($summaryFile, [Text.Encoding]::UTF8)).Trim()
    if ($summary -ne '수집된 작업 없음') { Show-Toast '오늘의 업무·학습 정리 완료' $summary }
} else {
    Show-Toast '일일 정리 실패' "로그 확인: $logFile"
}

# 오래된 실행 로그 정리 (30일)
Get-ChildItem $cacheDir -Filter 'run-*.log' | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-30) } | Remove-Item -ErrorAction SilentlyContinue
