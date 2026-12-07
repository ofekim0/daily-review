# 평일 오후 4시 30분에 daily-review 를 실행하는 작업 스케줄러 등록
# PC가 꺼져 있거나 잠자기여서 놓친 실행은 켜진 직후 1회 따라잡습니다.
$ErrorActionPreference = 'Stop'
$runScript = Join-Path $PSScriptRoot 'run-daily.ps1'
$taskName = 'DailyReview'

# Windows 11 기본 터미널(Windows Terminal)은 -WindowStyle Hidden 을 무시해 빈 창이 뜬다.
# conhost --headless 로 감싸면 창 없이 실행된다.
$action = New-ScheduledTaskAction -Execute 'conhost.exe' `
    -Argument "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$runScript`""
$trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday, Tuesday, Wednesday, Thursday, Friday -At '16:30'
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Hours 1) -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings `
    -Description '지난 정리 이후의 업무를 수집해 일지와 개념 지식 베이스를 정리합니다 (Claude Code)' -Force | Out-Null

Write-Host "작업 스케줄러 등록: '$taskName' (평일 16:30)"
Write-Host "  지금 바로 테스트: Start-ScheduledTask -TaskName $taskName"
Write-Host "  삭제: Unregister-ScheduledTask -TaskName $taskName -Confirm:`$false"
