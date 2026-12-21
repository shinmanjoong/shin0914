<#
  데스크탑 가드 (Desktop Guard) — Windows 10/11 보안 점검·백신·보안 강화 도구

  - 보안 점검: 백신, 방화벽, 원격 접속, 업데이트, 시작 프로그램, 의심 프로세스 등 20여 항목
  - 백신: Microsoft Defender 엔진으로 정의 업데이트, 빠른/전체/폴더 검사, 위협 기록 확인·제거
  - 보안 강화: 권장 설정을 항목별로 확인받은 뒤 적용
  - 결과는 바탕화면에 HTML 보고서로 저장

  실행: 같은 폴더의 "데스크탑가드_실행.bat" 을 더블클릭 (관리자 권한으로 자동 전환)
  이 도구는 시스템을 읽기만 하며, 설정 변경은 "보안 강화" 메뉴에서 사용자가 승인한 항목만 수행합니다.
#>

#Requires -Version 5.1
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'   # Defender 진행 막대가 한글을 깨뜨려 그리는 문제 방지 (대신 경과 시간을 직접 표시)
$Script:Version = '1.5.0'

# 업데이트 받을 곳 (위에서부터 차례로 시도)
$Script:UpdateSources = @(
    'https://raw.githubusercontent.com/shinmanjoong/shin0914/claude/epic-meitner-k00bvx/desktop-guard/DesktopGuard.ps1',
    'https://raw.githubusercontent.com/shinmanjoong/shin0914/main/desktop-guard/DesktopGuard.ps1'
)

# ------------------------------------------------------------ 관리자 권한

function Test-Admin {
    $id = [Security.Principal.WindowsIdentity]::GetCurrent()
    return (New-Object Security.Principal.WindowsPrincipal $id).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

if (-not (Test-Admin)) {
    Write-Host '관리자 권한으로 다시 실행합니다... (권한 확인 창에서 "예"를 눌러 주세요)' -ForegroundColor Yellow
    $argList = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
    try {
        Start-Process powershell.exe -Verb RunAs -ArgumentList $argList
    } catch {
        Write-Host '관리자 권한을 얻지 못했습니다. 프로그램을 종료합니다.' -ForegroundColor Red
        Start-Sleep -Seconds 3
    }
    exit
}

try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }

# ------------------------------------------------------------ 설정 (업데이트해도 유지되는 별도 파일)
$Script:SettingsPath = Join-Path $PSScriptRoot 'DesktopGuard.settings.json'
$Script:Settings = [pscustomobject]@{ IgnoreKms = $true }   # 기본값: KMS 크랙 흔적은 점검·정리에서 제외
if (Test-Path -LiteralPath $Script:SettingsPath) {
    try {
        $loaded = Get-Content -LiteralPath $Script:SettingsPath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($null -ne $loaded.IgnoreKms) { $Script:Settings.IgnoreKms = [bool]$loaded.IgnoreKms }
    } catch { }
}
function Save-Settings {
    try { $Script:Settings | ConvertTo-Json | Set-Content -LiteralPath $Script:SettingsPath -Encoding UTF8 -ErrorAction Stop }
    catch { Write-Host "  설정 저장 실패: $($_.Exception.Message)" -ForegroundColor Red }
}
function Test-KmsIgnored([string]$Text) {
    return ($Script:Settings.IgnoreKms -and $Text -match $Script:KmsPattern)
}
$Host.UI.RawUI.WindowTitle = "데스크탑 가드 v$Script:Version"

# ------------------------------------------------------------ 결과 수집

$Script:Results = New-Object System.Collections.Generic.List[object]

function Add-Result {
    param(
        [string]$Category,
        [string]$Item,
        [ValidateSet('안전', '주의', '위험', '정보')][string]$Status,
        [string]$Detail,
        [string]$Fix = ''
    )
    $Script:Results.Add([pscustomobject]@{
        분류 = $Category; 항목 = $Item; 상태 = $Status; 내용 = $Detail; 조치 = $Fix
    })
    $color = @{ '안전' = 'Green'; '주의' = 'Yellow'; '위험' = 'Red'; '정보' = 'Gray' }[$Status]
    $mark  = @{ '안전' = '[안전]'; '주의' = '[주의]'; '위험' = '[위험]'; '정보' = '[정보]' }[$Status]
    Write-Host ("  {0} {1} - {2}" -f $mark, $Item, $Detail) -ForegroundColor $color
}

function Write-Section([string]$Title) {
    Write-Host ''
    Write-Host "■ $Title" -ForegroundColor Cyan
}

function Get-RegValue([string]$Path, [string]$Name) {
    try { return (Get-ItemProperty -Path $Path -Name $Name -ErrorAction Stop).$Name } catch { return $null }
}

# 의심스러운 실행 위치 / 명령 패턴
$Script:SuspiciousPathPattern = '\\AppData\\Local\\Temp\\|\\Windows\\Temp\\|\\Users\\Public\\|\\ProgramData\\[^\\]+\.(exe|dll|scr)$|\\\$Recycle\.Bin\\'
$Script:SuspiciousCmdPattern  = '(?i)(-enc(odedcommand)?\s|frombase64string|downloadstring|invoke-expression|\biex\b|bitsadmin\s+/transfer|mshta\s+http|regsvr32\s+/s\s+/n\s+/u\s+/i:http|certutil\s+-urlcache|\.(vbs|js|jse|hta)\b)'

# 원격 제어 프로그램: 검색어 = '표시 이름|해킹 악용 빈도(1=자주)|제거 방법'
$Script:RemoteToolInfo = [ordered]@{
    'remoting_host'      = 'Chrome 원격 데스크톱|0|remotedesktop.google.com/access 에서 이 PC를 삭제하고, 설정 → 앱에서 "Chrome Remote Desktop Host"를 제거하세요.'
    'TeamViewer'         = 'TeamViewer|0|'
    'AnyDesk'            = 'AnyDesk|0|'
    'RustDesk'           = 'RustDesk|0|'
    'UltraViewer'        = 'UltraViewer|0|'
    'Splashtop'          = 'Splashtop|0|'
    'LogMeIn'            = 'LogMeIn|0|'
    'Supremo'            = 'Supremo|0|'
    'GotoAssist'         = 'GoTo Assist|0|'
    'RemotePC'           = 'RemotePC|0|'
    'Radmin'             = 'Radmin|0|'
    'zohoassist'         = 'Zoho Assist|0|'
    'tvnserver'          = 'TightVNC|0|'
    'winvnc'             = 'VNC|0|'
    'vncserver'          = 'VNC|0|'
    'DWRCS'              = 'DameWare|0|'
    'atera'              = 'Atera|0|'
    'ScreenConnect'      = 'ScreenConnect|1|'
    'ConnectWiseControl' = 'ConnectWise Control|1|'
    'AmmyyAdmin'         = 'Ammyy Admin|1|'
    'AA_v3'              = 'Ammyy Admin|1|'
    'rutserv'            = 'Remote Utilities (RMS)|1|'
    'rfusclient'         = 'Remote Utilities (RMS)|1|'
    'NetSupport'         = 'NetSupport Manager|1|'
    'client32'           = 'NetSupport Manager|1|'
    'MeshAgent'          = 'MeshCentral Agent|1|'
    'SimpleHelp'         = 'SimpleHelp|1|'
}
$Script:RemoteTools = @($Script:RemoteToolInfo.Keys)

# 열린 포트를 쓰는 프로그램 이름 풀이 (한국 금융 보안 프로그램 등)
$Script:KnownPrograms = [ordered]@{
    '^(svchost|System|lsass|services|wininit|spoolsv)$' = 'Windows'
    'nosstarter'                     = '은행 보안: nProtect Online Security'
    '^I3GProc|IPinside'              = '은행 보안: IPinside'
    'veraport'                       = '은행 보안: Veraport'
    'delfino'                        = '은행 보안: Delfino'
    'AnySign'                        = '은행 보안: AnySign'
    'MagicLine'                      = '은행 보안: MagicLine'
    'CrossEX'                        = '은행 보안: CrossEX'
    'TouchEn|nxKey|astx|ASDSvc'      = '은행 보안: 키보드·PC 보안'
    'INISAFE|INIS'                   = '은행 보안: INISAFE'
    'KSCertRelay|wizvera'            = '은행 보안: 인증서'
    'AsusUpdateCheck|^Armoury'       = 'ASUS 유틸리티'
    'Spotify|Steam|Discord|KakaoTalk|Zoom|Teams' = '일반 프로그램'
}

# 국내·공용 DNS 서버
$Script:KnownDns = @{
    '168.126.63.1' = 'KT'; '168.126.63.2' = 'KT'
    '210.220.163.82' = 'SK브로드밴드'; '219.250.36.130' = 'SK브로드밴드'
    '164.124.101.2' = 'LG유플러스'; '203.248.252.2' = 'LG유플러스'; '164.124.107.9' = 'LG유플러스'
    '8.8.8.8' = 'Google'; '8.8.4.4' = 'Google'; '1.1.1.1' = 'Cloudflare'; '1.0.0.1' = 'Cloudflare'
    '9.9.9.9' = 'Quad9'; '149.112.112.112' = 'Quad9'
}

# 금융·포털·백신·마이크로소프트 주소 (hosts 변조 판정용)
$Script:BankDomains = 'kbstar\.com|shinhan\.com|wooribank\.com|kebhana\.com|hanabank\.com|nonghyup\.com|nhbank\.com|ibk\.co\.kr|kakaobank\.com|toss\.im|tossbank\.com|kdb\.co\.kr|busanbank\.co\.kr|knbank\.co\.kr|dgb\.co\.kr|kjbank\.com|jbbank\.co\.kr|epostbank\.go\.kr|kfcc\.co\.kr|cu\.co\.kr|suhyup-bank\.com|standardchartered\.co\.kr|citibank\.co\.kr|kbanknow\.com|paypal\.com|kbcard\.com|shinhancard\.com|samsungcard\.com|hyundaicard\.com|lottecard\.co\.kr'
$Script:PortalDomains = 'naver\.com|daum\.net|kakao\.com|google\.com|gmail\.com|nate\.com|youtube\.com'

# KMS 크랙(불법 정품 인증) 도구가 남기는 흔적
$Script:KmsPattern = '(?i)kms|autopico|kmspico|aact|SppExtComObj|SECOH-QAD|KMSELDI|Service_KMS|activator|KAT_v'
$Script:KmsPaths = @(
    "$env:SystemRoot\System32\SppExtComObjHook.dll", "$env:SystemRoot\System32\SppExtComObjPatcher.exe",
    "$env:SystemRoot\SysWOW64\SppExtComObjHook.dll", "$env:SystemRoot\SECOH-QAD.exe", "$env:SystemRoot\SECOH-QAD.dll",
    "$env:SystemRoot\KMSAutoS", "$env:SystemRoot\AAct_Tools", "$env:ProgramData\KMSAutoS", "$env:ProgramData\KMSAuto",
    "$env:ProgramFiles\KMSpico", "${env:ProgramFiles(x86)}\KMSpico", "$env:ProgramData\Microsoft\Windows\Start Menu\Programs\KMSpico"
)
$Script:SecurityDomains = 'ahnlab\.com|estsecurity\.com|alyac\.com|avast\.com|avg\.com|kaspersky\.com|eset\.com|mcafee\.com|norton\.com|symantec\.com|bitdefender\.com|malwarebytes\.com|virustotal\.com'
$Script:MicrosoftDomains = 'microsoft\.com|windowsupdate\.com|windows\.com|msftncsi\.com|live\.com|office\.com|office365\.com|microsoftonline\.com|msocsp\.com|mp\.microsoft\.com'

# Defender 위협 상태 코드
$Script:ThreatStatusNames = @{
    0 = '알 수 없음'; 1 = '탐지됨(처리 안 됨)'; 2 = '치료됨'; 3 = '격리됨'; 4 = '삭제됨'; 5 = '사용자가 허용함'
    6 = '차단됨'; 102 = '격리 실패'; 103 = '삭제 실패'; 104 = '허용 실패'; 105 = '처리 중단'; 107 = '차단 실패'
}

function Get-ProgramLabel([string]$Name) {
    foreach ($k in $Script:KnownPrograms.Keys) {
        if ($Name -match $k) { return $Script:KnownPrograms[$k] }
    }
    return ''
}

function Test-PrivateIp([string]$Ip) {
    return ($Ip -match '^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|fe80:|fd)')
}

function Get-ThreatInfo($Detection) {
    $t = Get-MpThreat -ThreatID $Detection.ThreatID -ErrorAction SilentlyContinue
    $name = "ID $($Detection.ThreatID)"
    if ($t) { $name = $t.ThreatName }
    $code = [int]$Detection.ThreatStatusID
    $statusText = $Script:ThreatStatusNames[$code]
    if (-not $statusText) { $statusText = "상태 코드 $code" }

    $kind = '악성코드'
    switch -Regex ($name) {
        '^HackTool'                        { $kind = '해킹·크랙 도구'; break }
        '^Ransom'                          { $kind = '랜섬웨어'; break }
        '^(PWS|TrojanSpy)'                 { $kind = '정보·비밀번호 탈취'; break }
        '^Backdoor'                        { $kind = '백도어(원격 조종)'; break }
        '^TrojanDownloader|^TrojanDropper' { $kind = '추가 악성코드 다운로더'; break }
        '^Trojan'                          { $kind = '트로이목마'; break }
        '^(PUA|PUADlManager|SoftwareBundler|BrowserModifier|Adware)' { $kind = '불필요한 프로그램(PUA)'; break }
        '^(Worm|Virus)'                    { $kind = '웜·바이러스'; break }
        '^Exploit'                         { $kind = '취약점 공격'; break }
    }

    $paths = @($Detection.Resources | ForEach-Object { $_ -replace '^[a-zA-Z]+:_', '' } | Select-Object -First 2)
    $executed = ($t -and $t.DidThreatExecute)

    $status = '위험'
    if ($code -in 2, 3, 4, 6) { $status = '주의' }

    $detail = "{0} · {1} · {2:yyyy-MM-dd HH:mm}" -f $kind, $statusText, $Detection.InitialDetectionTime
    if ($paths) { $detail += ' · 위치: ' + ($paths -join ', ') }
    if ($executed) { $detail += ' · 실행된 적 있음' }

    $fix = @()
    if ($name -match '(?i)AutoKMS|KMSPico|KMSAuto|KMS_?VL|Win32/Keygen|Crack') {
        $fix += '불법 Windows·Office 정품 인증 도구(KMS 크랙)입니다. 이런 도구에는 트로이목마가 함께 숨어 있는 경우가 많습니다. 해당 프로그램과 폴더를 삭제하고, 정품 인증(설정 → 시스템 → 정품 인증)으로 바꾸는 것을 권장합니다.'
    }
    if ($code -eq 5) {
        $fix += '사용자가 "허용"해 둔 위협입니다. 백신이 막지 않으므로, 본인이 알고 허용한 것이 아니라면 Windows 보안 → 보호 기록에서 허용을 취소하세요.'
    } elseif ($code -in 2, 3, 4, 6) {
        $fix += '백신이 이미 처리했습니다. 전체 검사로 다시 탐지되지 않는지 확인하세요.'
    } else {
        $fix += '아직 처리되지 않았습니다. 백신 메뉴 5번에서 제거(격리)하세요.'
    }
    if ($executed -and $kind -ne '불필요한 프로그램(PUA)') {
        $fix += '실행된 적이 있으므로 다른 기기(휴대폰)에서 주요 계정 비밀번호를 바꾸세요.'
    }
    return [pscustomobject]@{ Name = $name; Kind = $kind; StatusText = $statusText; Status = $status; Detail = $detail; Fix = ($fix -join ' ') }
}

function Read-HostsText {
    # UTF-8(BOM 유무) → 실패하면 한국어 ANSI(CP949) 순서로 해석
    $path = Join-Path $env:SystemRoot 'System32\drivers\etc\hosts'
    $bytes = [IO.File]::ReadAllBytes($path)
    try { $text = (New-Object Text.UTF8Encoding($false, $true)).GetString($bytes) }
    catch {
        try { $text = [Text.Encoding]::GetEncoding(949).GetString($bytes) } catch { $text = [Text.Encoding]::Default.GetString($bytes) }
    }
    return $text.TrimStart([char]0xFEFF)
}

function Get-HostsFindings {
    $text = ''
    try { $text = Read-HostsText } catch { return @() }
    $out = New-Object System.Collections.Generic.List[object]
    foreach ($raw in ($text -split "`r?`n")) {
        $line = ($raw -replace '#.*$', '').Trim()
        if (-not $line) { continue }
        $parts = @($line -split '\s+')
        $ip = $parts[0]
        $hosts = @($parts | Select-Object -Skip 1)
        $blocked = ($ip -match '^(127\.|0\.0\.0\.0$|::1?$)')
        $level = '정보'; $why = '외부 IP로 연결'; $broken = $false
        $tmp = $null

        if (-not [Net.IPAddress]::TryParse($ip, [ref]$tmp)) {
            $level = '정보'; $broken = $true
            $why = '깨진 줄 — 주석 기호(#)가 깨진 흔적. Windows가 무시하므로 무해 (보안 강화 메뉴에서 정리 가능)'
        } elseif ($hosts.Count -eq 0) {
            $level = '주의'; $why = '형식이 잘못된 줄'
        } elseif (@($hosts | Where-Object { $_ -notmatch '^(localhost|localhost\.localdomain|ip6-localhost|ip6-loopback)$' }).Count -eq 0) {
            continue   # 기본 localhost 항목
        } elseif (@($hosts | Where-Object { $_ -notmatch '(?i)(^|\.)docker\.internal$' }).Count -eq 0) {
            $level = '정보'; $why = '정상 (Docker Desktop이 추가한 항목)'
        } elseif ($hosts -match "(?i)(^|\.)($Script:BankDomains)$") {
            if ($blocked) { $level = '주의'; $why = '은행·카드사 사이트 접속이 차단됨' }
            else { $level = '위험'; $why = '파밍 의심: 은행 주소를 다른 IP로 연결' }
        } elseif ($hosts -match "(?i)(^|\.)($Script:PortalDomains)$") {
            if ($blocked) { $level = '정보'; $why = '포털 광고·추적 주소 차단 (카카오톡·포털 광고 제거용으로 흔히 추가)' }
            else { $level = '위험'; $why = '파밍 의심: 포털 주소를 다른 IP로 연결' }
        } elseif ($hosts -match "(?i)(^|\.)($Script:SecurityDomains)$") {
            $level = '위험'; $why = '백신 사이트·업데이트 차단 (악성코드 흔적)'
        } elseif ($Script:Settings.IgnoreKms -and $blocked -and ($hosts -match '(?i)kms|activation|licensing|sls\.microsoft')) {
            $level = '정보'; $why = '정품 인증 서버 차단 (KMS 점검 제외 설정)'
        } elseif ($hosts -match "(?i)(^|\.)($Script:MicrosoftDomains)$|(?i)kms|activation|licensing") {
            if ($blocked) { $level = '주의'; $why = 'Windows 업데이트·정품 인증 차단 (크랙 도구 흔적)' }
            else { $level = '위험'; $why = '마이크로소프트 주소를 다른 IP로 연결' }
        } elseif ($blocked) {
            $level = '정보'; $why = '사이트 차단 (광고 차단 등)'
        } elseif (Test-PrivateIp $ip) {
            $level = '정보'; $why = '내부 네트워크 주소'
        } else {
            $level = '주의'; $why = '외부 IP로 연결 — 직접 추가한 것이 아니면 확인 필요'
        }
        $out.Add([pscustomobject]@{ Raw = $raw.Trim(); Ip = $ip; Hosts = ($hosts -join ' '); Level = $level; Why = $why; Broken = $broken })
    }
    return $out
}

function Get-RiskyExclusions {
    $list = @()
    try { $pref = Get-MpPreference -ErrorAction Stop } catch { return @() }
    foreach ($e in @($pref.ExclusionPath)) { if ($e -and $e -notmatch '^N/A') { $list += [pscustomobject]@{ Type = 'Path'; Value = $e } } }
    foreach ($e in @($pref.ExclusionProcess)) { if ($e -and $e -notmatch '^N/A') { $list += [pscustomobject]@{ Type = 'Process'; Value = $e } } }
    foreach ($e in @($pref.ExclusionExtension)) { if ($e -and $e -notmatch '^N/A') { $list += [pscustomobject]@{ Type = 'Extension'; Value = $e } } }
    foreach ($x in $list) {
        $risky = $false
        if ($x.Type -eq 'Path' -and $x.Value -match '(?i)^[a-z]:\\?$|\\Temp\b|\\AppData\\|\\Users\\Public|\\Downloads|\\ProgramData\\?$|\\Windows\\?$|\\System32|kms|crack|keygen|activ|SppExtComObj|SECOH') { $risky = $true }
        if ($x.Type -eq 'Extension' -and $x.Value -match '(?i)^\.?(exe|dll|scr|ps1|bat|cmd|vbs|js|com|msi)$') { $risky = $true }
        if ($x.Type -eq 'Process' -and $x.Value -match '(?i)powershell|cmd\.exe|wscript|cscript|mshta|rundll32|regsvr32|kms|crack') { $risky = $true }
        $x | Add-Member -NotePropertyName Risky -NotePropertyValue $risky
    }
    return @($list | Where-Object { -not (Test-KmsIgnored $_.Value) })
}

function Get-IfeoHijacks {
    $found = @()
    $roots = @('HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Image File Execution Options',
               'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows NT\CurrentVersion\Image File Execution Options')
    foreach ($root in $roots) {
        foreach ($k in @(Get-ChildItem -LiteralPath $root -ErrorAction SilentlyContinue)) {
            $props = Get-ItemProperty -LiteralPath $k.PSPath -ErrorAction SilentlyContinue
            foreach ($name in 'Debugger', 'VerifierDlls') {
                $v = $props.$name
                if ($v) {
                    $bits = '64비트'
                    if ($root -match 'WOW6432Node') { $bits = '32비트' }
                    $found += [pscustomobject]@{ Target = $k.PSChildName; Name = $name; Value = [string]$v; Key = $k.PSPath; RegPath = $k.Name; Bits = $bits }
                }
            }
        }
    }
    # 64비트·32비트 위치에 같은 설정이 있으면 하나로 묶음
    $grouped = foreach ($g in ($found | Group-Object { "$($_.Target)|$($_.Name)|$($_.Value)" })) {
        $first = $g.Group[0]
        [pscustomobject]@{
            Target = $first.Target; Name = $first.Name; Value = $first.Value
            Keys = @($g.Group | ForEach-Object { $_.Key }); RegPaths = @($g.Group | ForEach-Object { $_.RegPath })
            Bits = (@($g.Group | ForEach-Object { $_.Bits }) -join '·')
        }
    }
    return @($grouped | Where-Object { -not (Test-KmsIgnored "$($_.Target) $($_.Value)") })
}

function Invoke-DefenderTimed([string]$Label, [scriptblock]$Action) {
    # Defender 명령을 백그라운드 작업으로 돌리고 경과 시간을 한 줄로 표시 (진행 막대 깨짐 방지)
    $job = $null
    try { $job = & $Action $true } catch { $job = $null }
    if (-not $job) { & $Action $false; return }   # -AsJob 미지원 시 일반 실행
    $start = Get-Date
    while ($job.State -in 'NotStarted', 'Running') {
        Write-Host -NoNewline ("`r  {0}... 경과 {1:hh\:mm\:ss}   " -f $Label, ((Get-Date) - $start))
        Start-Sleep -Milliseconds 1000
    }
    Write-Host ''
    $errs = $null
    Receive-Job -Job $job -ErrorAction SilentlyContinue -ErrorVariable errs | Out-Null
    $state = $job.State
    Remove-Job -Job $job -Force -ErrorAction SilentlyContinue
    if ($state -eq 'Failed' -or @($errs).Count -gt 0) {
        $msg = '알 수 없는 오류'
        if (@($errs).Count -gt 0) { $msg = [string]$errs[0] }
        throw $msg
    }
}

# ------------------------------------------------------------ 1. 보안 점검

function Invoke-SecurityCheck {
    $Script:Results.Clear()
    Write-Host ''
    Write-Host '보안 점검을 시작합니다. 1~2분 정도 걸립니다.' -ForegroundColor White

    # --- 백신 (Microsoft Defender)
    Write-Section '백신 (Microsoft Defender)'
    $mp = $null
    try { $mp = Get-MpComputerStatus -ErrorAction Stop } catch { }
    $otherAv = @()
    try {
        $otherAv = Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntiVirusProduct -ErrorAction Stop |
            Where-Object { $_.displayName -notmatch 'Windows Defender|Microsoft Defender' } |
            ForEach-Object { $_.displayName }
    } catch { }

    if (-not $mp) {
        if ($otherAv) {
            Add-Result '백신' '사용 중인 백신' '정보' ("다른 백신 사용 중: " + ($otherAv -join ', ')) '해당 백신이 최신 상태인지 확인하세요. 이 도구의 백신 메뉴는 Defender 전용입니다.'
        } else {
            Add-Result '백신' '백신 상태' '위험' 'Microsoft Defender 상태를 읽을 수 없고 다른 백신도 없습니다.' 'Windows 보안 앱에서 바이러스 및 위협 방지를 켜세요.'
        }
    } else {
        if ($otherAv) {
            Add-Result '백신' '다른 백신' '정보' ("설치됨: " + ($otherAv -join ', ')) '백신은 하나만 실시간으로 켜 두는 것이 좋습니다.'
        }
        if ($mp.AntivirusEnabled) {
            Add-Result '백신' 'Defender 백신' '안전' '켜져 있음'
        } elseif ($otherAv) {
            Add-Result '백신' 'Defender 백신' '정보' '꺼져 있음 (다른 백신이 대신 보호 중)'
        } else {
            Add-Result '백신' 'Defender 백신' '위험' '꺼져 있음' '보안 강화 메뉴에서 켜세요.'
        }
        if (-not $otherAv) {
            if ($mp.RealTimeProtectionEnabled) {
                Add-Result '백신' '실시간 보호' '안전' '켜져 있음'
            } else {
                Add-Result '백신' '실시간 보호' '위험' '꺼져 있음 — 악성 파일이 실행돼도 막지 못합니다.' '보안 강화 메뉴에서 켜세요.'
            }
            $age = $mp.AntivirusSignatureAge
            if ($age -le 3) {
                Add-Result '백신' '백신 정의(DB)' '안전' ("{0}일 전 업데이트 (버전 {1})" -f $age, $mp.AntivirusSignatureVersion)
            } else {
                Add-Result '백신' '백신 정의(DB)' '주의' ("{0}일 동안 업데이트 안 됨" -f $age) '백신 메뉴 1번(정의 업데이트)을 실행하세요.'
            }
            $qs = $mp.QuickScanAge
            if ($qs -le 7) {
                Add-Result '백신' '최근 검사' '안전' ("{0}일 전 빠른 검사" -f $qs)
            } else {
                Add-Result '백신' '최근 검사' '주의' ("마지막 빠른 검사 {0}일 전" -f $qs) '백신 메뉴에서 빠른 검사를 실행하세요.'
            }
            if ($mp.IsTamperProtected) {
                Add-Result '백신' '변조 방지' '안전' '켜져 있음 (악성코드가 백신을 끄지 못함)'
            } else {
                Add-Result '백신' '변조 방지' '주의' '꺼져 있음' 'Windows 보안 → 바이러스 및 위협 방지 설정 → 변조 방지를 켜세요. (보안상 프로그램으로는 켤 수 없음)'
            }
        }

        try {
            $pref = Get-MpPreference -ErrorAction Stop
            if ($pref.PUAProtection -eq 1) {
                Add-Result '백신' '불필요한 프로그램(PUA) 차단' '안전' '켜져 있음'
            } else {
                Add-Result '백신' '불필요한 프로그램(PUA) 차단' '주의' '꺼져 있음 — 애드웨어·번들 프로그램을 막지 못함' '보안 강화 메뉴에서 켜세요.'
            }
            if ($pref.EnableNetworkProtection -eq 1) {
                Add-Result '백신' '네트워크 보호' '안전' '켜져 있음 (악성 사이트 접속 차단)'
            } else {
                Add-Result '백신' '네트워크 보호' '주의' '꺼져 있음' '보안 강화 메뉴에서 켜세요.'
            }
            if ($pref.EnableControlledFolderAccess -eq 1) {
                Add-Result '백신' '랜섬웨어 방지(폴더 보호)' '안전' '켜져 있음'
            } else {
                Add-Result '백신' '랜섬웨어 방지(폴더 보호)' '주의' '꺼져 있음 — 랜섬웨어가 문서·사진을 암호화할 수 있음' '보안 강화 메뉴에서 켤 수 있습니다.'
            }
        } catch { }

        try {
            $since = (Get-Date).AddDays(-30)
            $dets = @(Get-MpThreatDetection -ErrorAction Stop | Where-Object { $_.InitialDetectionTime -ge $since } | Sort-Object InitialDetectionTime -Descending)
            if ($dets.Count -eq 0) {
                Add-Result '백신' '최근 30일 위협 탐지' '안전' '탐지 기록 없음'
            } else {
                $seen = @{}
                foreach ($d in $dets) {
                    if ($seen.ContainsKey([string]$d.ThreatID)) { continue }
                    $seen[[string]$d.ThreatID] = $true
                    $info = Get-ThreatInfo $d
                    if ($info.Name -match '^HackTool' -and (Test-KmsIgnored ($info.Name + ' ' + $info.Detail))) { continue }
                    Add-Result '백신' ("탐지: " + $info.Name) $info.Status $info.Detail $info.Fix
                }
            }
        } catch { }

        $Script:Exclusions = @(Get-RiskyExclusions)
        if ($Script:Exclusions.Count -eq 0) {
            Add-Result '백신' '검사 예외 목록' '안전' '예외 없음 (모든 파일 검사)'
        } else {
            $risky = @($Script:Exclusions | Where-Object { $_.Risky })
            $desc = ($Script:Exclusions | ForEach-Object {
                $tag = ''
                if ($_.Risky) { $tag = ' ⚠' }
                "{0}: {1}{2}" -f @{ Path = '폴더'; Process = '프로그램'; Extension = '확장자' }[$_.Type], $_.Value, $tag
            }) -join ' / '
            if ($risky.Count -gt 0) {
                Add-Result '백신' '검사 예외 목록' '위험' $desc '백신이 검사하지 않는 위치입니다. 크랙 도구·악성코드가 자신을 숨기려고 등록하는 경우가 많습니다(⚠ 표시). 본인이 추가한 것이 아니면 보안 강화 메뉴에서 삭제하세요.'
            } else {
                Add-Result '백신' '검사 예외 목록' '주의' $desc '본인이 추가한 예외인지 확인하세요. 모르면 보안 강화 메뉴에서 삭제하세요.'
            }
        }
    }

    # --- 방화벽
    Write-Section '방화벽'
    try {
        $profiles = Get-NetFirewallProfile -ErrorAction Stop
        $off = @($profiles | Where-Object { -not $_.Enabled } | ForEach-Object { $_.Name })
        if ($off.Count -eq 0) {
            Add-Result '방화벽' 'Windows 방화벽' '안전' '모든 프로필(도메인/개인/공용) 켜짐'
        } else {
            Add-Result '방화벽' 'Windows 방화벽' '위험' ("꺼진 프로필: " + ($off -join ', ')) '보안 강화 메뉴에서 켜세요.'
        }
    } catch {
        Add-Result '방화벽' 'Windows 방화벽' '정보' '상태를 확인할 수 없음'
    }

    # --- 원격 접속
    Write-Section '원격 접속'
    $rdp = Get-RegValue 'HKLM:\System\CurrentControlSet\Control\Terminal Server' 'fDenyTSConnections'
    if ($rdp -eq 0) {
        Add-Result '원격 접속' '원격 데스크톱(RDP)' '위험' '켜져 있음 — 외부 무차별 대입 공격의 주요 대상' '쓰지 않는다면 보안 강화 메뉴에서 끄세요.'
    } else {
        Add-Result '원격 접속' '원격 데스크톱(RDP)' '안전' '꺼져 있음'
    }
    $ra = Get-RegValue 'HKLM:\SYSTEM\CurrentControlSet\Control\Remote Assistance' 'fAllowToGetHelp'
    if ($ra -eq 1) {
        Add-Result '원격 접속' '원격 지원' '주의' '켜져 있음' '쓰지 않는다면 보안 강화 메뉴에서 끄세요.'
    } else {
        Add-Result '원격 접속' '원격 지원' '안전' '꺼져 있음'
    }

    $procs = Get-Process -ErrorAction SilentlyContinue
    $svcs  = Get-Service -ErrorAction SilentlyContinue
    $reported = @{}
    foreach ($tool in $Script:RemoteTools) {
        $meta = $Script:RemoteToolInfo[$tool] -split '\|', 3
        $label = $meta[0]; $abused = ($meta[1] -eq '1'); $howto = $meta[2]
        if ($reported.ContainsKey($label)) { continue }
        $p = $procs | Where-Object { $_.ProcessName -like "*$tool*" } | Select-Object -First 1
        $s = $svcs  | Where-Object { $_.Name -like "*$tool*" -or $_.DisplayName -like "*$tool*" } | Select-Object -First 1
        if (-not $p -and -not $s) { continue }
        $reported[$label] = $true

        $parts = @()
        $status = '주의'
        if ($p) {
            $parts += "실행 중 ($($p.ProcessName))"
            if ($p.Path) {
                $sig = Get-AuthenticodeSignature -FilePath $p.Path -ErrorAction SilentlyContinue
                if ($sig -and $sig.Status -eq 'Valid') {
                    $signer = ($sig.SignerCertificate.Subject -replace '^CN="?([^",]+).*$', '$1')
                    $parts += "정식 서명: $signer"
                } else {
                    $parts += '서명 없음·위조 의심'
                    $status = '위험'
                }
                $parts += "경로: $($p.Path)"
            }
        }
        if ($s) {
            $start = @{ 'Automatic' = '부팅 시 자동 실행'; 'Manual' = '수동 실행'; 'Disabled' = '사용 안 함' }[[string]$s.StartType]
            if (-not $start) { $start = [string]$s.StartType }
            $parts += "서비스: $($s.DisplayName) ($start)"
        }
        if ($abused) { $parts += '해킹·사기에 자주 악용되는 프로그램'; $status = '위험' }
        if (-not $howto) { $howto = '설정 → 앱 → 설치된 앱에서 제거하세요.' }
        $fix = "본인이 설치해 쓰는 것이면 괜찮습니다. 모르는 프로그램이면 즉시 인터넷을 끊고 삭제하세요 — " + $howto + ' "고객센터"·"수사기관"이 설치를 요구했다면 사기입니다.'
        Add-Result '원격 접속' ("원격 제어: " + $label) $status ($parts -join ' · ') $fix
    }
    if ($reported.Count -eq 0) {
        Add-Result '원격 접속' '원격 제어 프로그램' '안전' '발견되지 않음'
    }

    try {
        $smb1 = (Get-SmbServerConfiguration -ErrorAction Stop).EnableSMB1Protocol
        if ($smb1) {
            Add-Result '원격 접속' 'SMBv1 (구형 파일 공유)' '위험' '켜져 있음 — 워너크라이 랜섬웨어가 이용한 취약 프로토콜' '보안 강화 메뉴에서 끄세요.'
        } else {
            Add-Result '원격 접속' 'SMBv1 (구형 파일 공유)' '안전' '꺼져 있음'
        }
    } catch { }

    # 외부에 열린 포트
    try {
        $listen = Get-NetTCPConnection -State Listen -ErrorAction Stop |
            Where-Object { $_.LocalAddress -notin '127.0.0.1', '::1' -and $_.LocalPort -lt 49152 }
        $portInfo = $listen | Sort-Object LocalPort -Unique | ForEach-Object {
            $pn = (Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue).ProcessName
            $lb = Get-ProgramLabel $pn
            if ($lb) { "{0}({1} · {2})" -f $_.LocalPort, $pn, $lb } else { "{0}({1})" -f $_.LocalPort, $pn }
        }
        $risky = @($listen | Where-Object { $_.LocalPort -in 21, 23, 3389, 5900, 5938, 7070 })
        if ($risky.Count -gt 0) {
            Add-Result '원격 접속' '외부 접속 대기 포트' '주의' (($portInfo | Select-Object -First 15) -join ', ') '원격 접속용 포트(3389, 5900 등)가 열려 있습니다. 쓰지 않는 프로그램은 종료·삭제하세요.'
        } else {
            Add-Result '원격 접속' '외부 접속 대기 포트' '정보' (($portInfo | Select-Object -First 15) -join ', ')
        }
    } catch { }

    # --- 계정
    Write-Section '계정·권한'
    $lua = Get-RegValue 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System' 'EnableLUA'
    $cpa = Get-RegValue 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System' 'ConsentPromptBehaviorAdmin'
    if ($lua -eq 0) {
        Add-Result '계정' '사용자 계정 컨트롤(UAC)' '위험' '꺼져 있음 — 프로그램이 묻지 않고 관리자 권한을 얻음' '보안 강화 메뉴에서 켜세요 (재부팅 필요).'
    } elseif ($cpa -eq 0) {
        Add-Result '계정' '사용자 계정 컨트롤(UAC)' '주의' '켜져 있으나 "알리지 않음" 수준' '보안 강화 메뉴에서 기본 수준으로 올리세요.'
    } else {
        Add-Result '계정' '사용자 계정 컨트롤(UAC)' '안전' '켜져 있음'
    }
    try {
        $guest = Get-LocalUser -ErrorAction Stop | Where-Object { $_.SID -like '*-501' }
        if ($guest -and $guest.Enabled) {
            Add-Result '계정' 'Guest 계정' '위험' '활성화됨' '보안 강화 메뉴에서 끄세요.'
        } else {
            Add-Result '계정' 'Guest 계정' '안전' '비활성화'
        }
        $me = "$env:USERDOMAIN\$env:USERNAME"
        $admins = @(Get-LocalGroupMember -SID 'S-1-5-32-544' -ErrorAction Stop | ForEach-Object {
            if ($_.Name -eq $me) { "$($_.Name) (현재 사용자)" } else { $_.Name }
        })
        Add-Result '계정' ("관리자 계정 {0}개" -f $admins.Count) '정보' ($admins -join ', ') '모르는 계정이 있으면 해킹 흔적일 수 있습니다. 가족·직원 계정은 일반 사용자로 바꾸는 것을 권장합니다 (설정 → 계정 → 기타 사용자).'
        $builtin = Get-LocalUser -ErrorAction Stop | Where-Object { $_.SID -like '*-500' }
        if ($builtin -and $builtin.Enabled -and $builtin.Name -ne $env:USERNAME) {
            Add-Result '계정' ("기본 관리자 계정 ($($builtin.Name))") '주의' '활성화됨 — 이름이 알려져 있어 비밀번호 대입 공격의 첫 번째 대상' '사용하지 않는다면 보안 강화 메뉴에서 끄세요.'
        }
    } catch { }

    # --- 업데이트·암호화
    Write-Section '업데이트·암호화'
    try {
        $last = Get-HotFix -ErrorAction Stop | Where-Object { $_.InstalledOn } | Sort-Object InstalledOn -Descending | Select-Object -First 1
        if ($last) {
            $days = [int]((Get-Date) - $last.InstalledOn).TotalDays
            if ($days -le 40) {
                Add-Result '업데이트' 'Windows 업데이트' '안전' ("{0}일 전 마지막 설치 ({1})" -f $days, $last.HotFixID)
            } else {
                Add-Result '업데이트' 'Windows 업데이트' '위험' ("{0}일 동안 업데이트 없음" -f $days) '설정 → Windows 업데이트 → 업데이트 확인'
            }
        }
    } catch { }
    $os = Get-CimInstance Win32_OperatingSystem -ErrorAction SilentlyContinue
    if ($os) { Add-Result '업데이트' '운영체제' '정보' ("{0} (빌드 {1})" -f $os.Caption, $os.BuildNumber) }
    try {
        $bl = Get-BitLockerVolume -MountPoint $env:SystemDrive -ErrorAction Stop
        if ($bl.ProtectionStatus -eq 'On') {
            Add-Result '암호화' '드라이브 암호화(BitLocker)' '안전' '켜져 있음'
        } else {
            Add-Result '암호화' '드라이브 암호화(BitLocker)' '정보' '꺼져 있음 — 노트북이라면 분실 대비 켜는 것을 권장' '제어판 → BitLocker 드라이브 암호화 (복구 키를 꼭 따로 보관하세요)'
        }
    } catch {
        Add-Result '암호화' '드라이브 암호화' '정보' 'BitLocker를 지원하지 않는 버전이거나 확인 불가 (Home 버전은 "장치 암호화" 확인)'
    }

    # --- 인터넷 설정 (파밍·피싱)
    Write-Section '인터넷 설정 (파밍 방지)'
    $Script:HostsFindings = @(Get-HostsFindings)
    if ($Script:HostsFindings.Count -eq 0) {
        Add-Result '인터넷' 'hosts 파일' '안전' '추가 항목 없음 (변조 흔적 없음)'
    } else {
        $bad = @($Script:HostsFindings | Where-Object { $_.Level -ne '정보' })
        $ok  = @($Script:HostsFindings | Where-Object { $_.Level -eq '정보' })
        foreach ($b in $bad) {
            $fix = '본인이 추가한 줄이 아니라면 보안 강화 메뉴에서 삭제하세요(자동 백업). 백신 전체 검사도 권장합니다.'
            if ($b.Level -eq '위험') { $fix = '가짜 사이트로 유도하는 파밍 악성코드의 전형적인 흔적입니다. 인터넷뱅킹을 멈추고, 전체 검사 후 보안 강화 메뉴에서 이 줄을 삭제하세요.' }
            Add-Result '인터넷' ("hosts 변조: " + $b.Hosts) $b.Level ("{0} → {1}" -f $b.Ip, $b.Why) $fix
        }
        if ($ok.Count -gt 0) {
            $st = '안전'
            if ($bad.Count -gt 0) { $st = '정보' }
            $summary = ($ok | Select-Object -First 6 | ForEach-Object {
                if ($_.Broken) { "[{0}] ({1})" -f $_.Raw, $_.Why } else { "{0} {1} ({2})" -f $_.Ip, $_.Hosts, $_.Why }
            }) -join ' / '
            Add-Result '인터넷' ("hosts 파일 (정상 항목 {0}개)" -f $ok.Count) $st $summary
        }
    }
    $proxyOn = Get-RegValue 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' 'ProxyEnable'
    $proxySv = Get-RegValue 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' 'ProxyServer'
    $pac     = Get-RegValue 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' 'AutoConfigURL'
    if ($proxyOn -eq 1 -or $pac) {
        Add-Result '인터넷' '프록시 설정' '주의' ("프록시: {0} {1}" -f $proxySv, $pac) '회사에서 설정한 것이 아니라면 인터넷 트래픽을 가로채는 악성코드일 수 있습니다. 설정 → 네트워크 → 프록시에서 끄세요.'
    } else {
        Add-Result '인터넷' '프록시 설정' '안전' '사용 안 함'
    }
    try {
        $dns = @(Get-DnsClientServerAddress -AddressFamily IPv4 -ErrorAction Stop | Where-Object { $_.ServerAddresses } |
            ForEach-Object { $_.ServerAddresses } | Select-Object -Unique)
        $unknown = @()
        $labels = foreach ($d in $dns) {
            if ($Script:KnownDns.ContainsKey($d)) { "$d ($($Script:KnownDns[$d]))" }
            elseif (Test-PrivateIp $d) { "$d (공유기)" }
            else { $unknown += $d; "$d (알 수 없음)" }
        }
        if ($dns.Count -eq 0) {
            Add-Result '인터넷' 'DNS 서버' '정보' '확인 불가'
        } elseif ($unknown.Count -eq 0) {
            Add-Result '인터넷' 'DNS 서버' '안전' ($labels -join ', ')
        } else {
            Add-Result '인터넷' 'DNS 서버' '주의' ($labels -join ', ') '직접 설정한 DNS가 아니라면 DNS 변조(파밍)일 수 있습니다. 설정 → 네트워크 → 어댑터 속성에서 DNS를 "자동"으로 되돌리고, 공유기 관리자 페이지의 DNS도 확인하세요.'
        }
    } catch { }
    $hideExt = Get-RegValue 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced' 'HideFileExt'
    if ($hideExt -eq 0) {
        Add-Result '인터넷' '파일 확장자 표시' '안전' '표시됨 (사진.jpg.exe 같은 위장 파일 구별 가능)'
    } else {
        Add-Result '인터넷' '파일 확장자 표시' '주의' '숨겨져 있음 — 위장 실행 파일을 구별하기 어려움' '보안 강화 메뉴에서 켜세요.'
    }

    # --- 시스템 변조 (KMS 크랙 등)
    Write-Section '시스템 변조 흔적 (불법 정품 인증 도구 등)'
    if ($Script:Settings.IgnoreKms) {
        Add-Result '시스템 변조' 'KMS 크랙 흔적 점검' '정보' '제외 중 — KMS 관련 예외·실행 가로채기·파일·예약 작업·탐지 기록을 점검과 정리에서 뺍니다.' '다시 점검하려면 메뉴 7(설정)에서 바꾸세요.'
    }
    $Script:IfeoFindings = @(Get-IfeoHijacks)
    if ($Script:IfeoFindings.Count -eq 0) {
        Add-Result '시스템 변조' '프로그램 실행 가로채기(IFEO)' '안전' '없음'
    } else {
        foreach ($f in $Script:IfeoFindings) {
            Add-Result '시스템 변조' ("실행 가로채기: " + $f.Target) '위험' ("{0} = {1} ({2} 위치)" -f $f.Name, $f.Value, $f.Bits) 'Windows 프로그램이 실행될 때 다른 파일이 끼어들도록 바꿔 놓은 설정입니다. KMS 크랙과 악성코드가 자주 씁니다. 보안 강화 메뉴의 "크랙 흔적 정리"로 제거하세요(레지스트리 자동 백업).'
        }
    }
    $kmsFiles = @($Script:KmsPaths | Where-Object { $_ -and (Test-Path -LiteralPath $_) })
    if ($Script:Settings.IgnoreKms) { $kmsFiles = @() }
    $kmsSvcs  = @(Get-Service -ErrorAction SilentlyContinue | Where-Object { $_.Name -match $Script:KmsPattern -or $_.DisplayName -match $Script:KmsPattern })
    if ($Script:Settings.IgnoreKms) { $kmsSvcs = @() }
    if ($kmsFiles.Count -eq 0 -and $kmsSvcs.Count -eq 0) {
        Add-Result '시스템 변조' 'KMS 크랙 설치 흔적' '안전' '알려진 위치에서 발견되지 않음'
    } else {
        $items = @($kmsFiles) + @($kmsSvcs | ForEach-Object { "서비스: $($_.Name)" })
        Add-Result '시스템 변조' 'KMS 크랙 설치 흔적' '위험' ($items -join ' / ') '불법 정품 인증 도구가 시스템 폴더에 남긴 파일입니다. 보안 강화 메뉴의 "크랙 흔적 정리"에서 백신 예외를 지우고 이 위치를 검사하세요. 정리 후에는 Windows·Office 정품 인증이 풀릴 수 있습니다.'
    }

    # --- 시작 프로그램·예약 작업
    Write-Section '자동 실행 항목 (악성코드 상주 위치)'
    $startup = @()
    try { $startup = @(Get-CimInstance Win32_StartupCommand -ErrorAction Stop) } catch { }
    $badStart = @($startup | Where-Object { $_.Command -match $Script:SuspiciousPathPattern -or $_.Command -match $Script:SuspiciousCmdPattern })
    if ($badStart.Count -eq 0) {
        Add-Result '자동 실행' '시작 프로그램' '안전' ("{0}개 확인, 의심 항목 없음" -f $startup.Count)
    } else {
        foreach ($b in $badStart) {
            Add-Result '자동 실행' ("시작 프로그램: " + $b.Name) '위험' $b.Command '임시 폴더나 스크립트에서 실행되는 항목입니다. 모르는 항목이면 작업 관리자 → 시작프로그램에서 사용 안 함 후 전체 검사하세요.'
        }
    }
    try {
        $tasks = Get-ScheduledTask -ErrorAction Stop | Where-Object { $_.State -ne 'Disabled' -and $_.TaskPath -notlike '\Microsoft\*' }
        $badTasks = foreach ($t in $tasks) {
            foreach ($a in $t.Actions) {
                $cmd = "$($a.Execute) $($a.Arguments)"
                if ((Test-KmsIgnored "$($t.TaskName) $cmd")) { continue }
                if ($cmd -match $Script:SuspiciousPathPattern -or $cmd -match $Script:SuspiciousCmdPattern -or $cmd -match $Script:KmsPattern -or $t.TaskName -match $Script:KmsPattern) {
                    [pscustomobject]@{ Name = $t.TaskName; Path = $t.TaskPath; Cmd = $cmd }
                }
            }
        }
        $badTasks = @($badTasks)
        $Script:BadTasks = $badTasks
        if ($badTasks.Count -eq 0) {
            Add-Result '자동 실행' '예약 작업' '안전' ("{0}개 확인, 의심 항목 없음" -f @($tasks).Count)
        } else {
            foreach ($b in $badTasks) {
                $cmdShort = $b.Cmd
                if ($cmdShort.Length -gt 160) { $cmdShort = $cmdShort.Substring(0, 160) + '…' }
                Add-Result '자동 실행' ("예약 작업: " + $b.Name) '위험' $cmdShort '모르는 작업이면 보안 강화 메뉴에서 사용 안 함으로 바꾼 뒤 전체 검사하세요.'
            }
        }
    } catch { }

    # --- 실행 중인 프로세스
    Write-Section '실행 중인 프로그램'
    $suspProcs = New-Object System.Collections.Generic.List[string]
    foreach ($p in ($procs | Where-Object { $_.Path } | Sort-Object Path -Unique)) {
        if (Test-KmsIgnored $p.Path) { continue }
        if ($p.Path -match $Script:SuspiciousPathPattern -or $p.Path -match '\\AppData\\Roaming\\[^\\]+\.exe$') {
            $sig = Get-AuthenticodeSignature -FilePath $p.Path -ErrorAction SilentlyContinue
            if (-not $sig -or $sig.Status -ne 'Valid') {
                $suspProcs.Add("$($p.ProcessName) → $($p.Path)")
            }
        }
    }
    if ($suspProcs.Count -eq 0) {
        Add-Result '프로세스' '의심 위치에서 실행 중인 프로그램' '안전' '서명 없는 임시폴더 실행 파일 없음'
    } else {
        foreach ($s in $suspProcs) {
            Add-Result '프로세스' '서명 없는 의심 프로그램' '위험' $s '모르는 프로그램이면 백신 메뉴 4번(폴더 검사)으로 해당 폴더를 검사하세요.'
        }
    }

    Show-Summary
}

function Show-Summary {
    $danger = @($Script:Results | Where-Object { $_.상태 -eq '위험' }).Count
    $warn   = @($Script:Results | Where-Object { $_.상태 -eq '주의' }).Count
    $safe   = @($Script:Results | Where-Object { $_.상태 -eq '안전' }).Count
    # 같은 원인에서 나온 항목은 한 번만 감점 (예: 시스템 변조 여러 줄 = 1건)
    $Script:Issues = @(Get-IssueGroups)
    $penalty = 0
    foreach ($g in $Script:Issues) { if ($g.Status -eq '위험') { $penalty += 20 } else { $penalty += 5 } }
    $score = [math]::Max(0, 100 - $penalty)
    $Script:Score = $score

    Write-Host ''
    Write-Host '==================== 점검 결과 ====================' -ForegroundColor White
    $c = 'Green'
    if ($score -lt 80) { $c = 'Yellow' }
    if ($score -lt 60) { $c = 'Red' }
    Write-Host ("  보안 점수: {0}점   (위험 {1} / 주의 {2} / 안전 {3})" -f $score, $danger, $warn, $safe) -ForegroundColor $c
    Write-Host '==================================================='
    if ($Script:Issues.Count -gt 0) {
        Write-Host '  지금 할 일 (중요한 순서):' -ForegroundColor White
        $n = 0
        foreach ($g in $Script:Issues) {
            $n++
            $cl = 'Yellow'
            if ($g.Status -eq '위험') { $cl = 'Red' }
            Write-Host ("   {0}. {1} — {2}" -f $n, $g.Title, $g.Action) -ForegroundColor $cl
        }
    }
    $path = Save-Report
    if ($path) {
        Write-Host "  보고서 저장: $path" -ForegroundColor Cyan
        $open = Read-Host '  보고서를 지금 열까요? (Y/N)'
        if ($open -match '^[Yy예]') { Start-Process $path }
    }
}

function Get-IssueGroups {
    $order = @{ '위험' = 0; '주의' = 1 }
    $bad = @($Script:Results | Where-Object { $_.상태 -in '위험', '주의' })
    $groups = $bad | Group-Object {
        if ($_.분류 -eq '시스템 변조') { '시스템 변조' } else { "$($_.분류)|$($_.항목 -replace ':.*$', '')" }
    }
    $list = foreach ($g in $groups) {
        $worst = '주의'
        if (@($g.Group | Where-Object { $_.상태 -eq '위험' }).Count -gt 0) { $worst = '위험' }
        $top = @($g.Group | Sort-Object { $order[$_.상태] })[0]
        $title = $top.항목 -replace ':.*$', ''
        if ($g.Name -eq '시스템 변조') { $title = '불법 정품 인증(KMS 크랙) 흔적' }
        if ($g.Count -gt 1) { $title += " ($($g.Count)건)" }
        # 조치 문장 중 "메뉴"가 들어간 실행 문장을 우선, 없으면 첫 문장
        $sentences = @($top.조치 -split '(?<=[.다요])\s+' | Where-Object { $_ })
        $action = @($sentences | Where-Object { $_ -match '메뉴' })[0]
        if (-not $action) { $action = $sentences[0] }
        switch -Regex ($g.Name) {
            '^시스템 변조$'      { $action = '보안 강화(3번) → "크랙 흔적 정리"에서 Y를 누르세요.' }
            '\|검사 예외 목록$'  { $action = '보안 강화(3번) → 검사 예외 단계에서 R(⚠ 위험 항목 삭제)을 누르세요.' }
            '\|탐지$' {
                if ($worst -eq '위험') { $action = '백신(2번) → 5번에서 남은 위협을 제거하고 전체 검사를 하세요.' }
                else { $action = '모두 격리되었습니다. 남은 크랙 파일·폴더를 지우고 백신(2번) → 3번 전체 검사로 재확인하세요.' }
            }
            '\|원격 제어$'       { $action = '직접 설치해 쓰는 프로그램이면 그대로 두고, 모르는 프로그램이면 삭제하세요.' }
            '\|hosts 변조$'      { $action = '보안 강화(3번) → "hosts 정리"에서 Y를 누르세요.' }
        }
        [pscustomobject]@{ Status = $worst; Title = $title; Action = $action }
    }
    return @($list | Sort-Object { $order[$_.Status] })
}

# ------------------------------------------------------------ HTML 보고서

function ConvertTo-Html-Safe([string]$s) {
    if ($null -eq $s) { return '' }
    return [System.Net.WebUtility]::HtmlEncode($s)
}

function Save-Report {
    if ($Script:Results.Count -eq 0) { return $null }
    $desktop = [Environment]::GetFolderPath('Desktop')
    $file = Join-Path $desktop ("보안점검_{0:yyyyMMdd_HHmm}.html" -f (Get-Date))
    $order = @{ '위험' = 0; '주의' = 1; '정보' = 2; '안전' = 3 }
    $rows = ($Script:Results | Sort-Object { $order[$_.상태] }, 분류 | ForEach-Object {
        $cls = @{ '위험' = 'd'; '주의' = 'w'; '안전' = 's'; '정보' = 'i' }[$_.상태]
        "<tr><td><span class='b $cls'>$($_.상태)</span></td><td>$(ConvertTo-Html-Safe $_.분류)</td><td><b>$(ConvertTo-Html-Safe $_.항목)</b><div class='m'>$(ConvertTo-Html-Safe $_.내용)</div></td><td>$(ConvertTo-Html-Safe $_.조치)</td></tr>"
    }) -join "`n"
    $todo = ''
    if (@($Script:Issues).Count -gt 0) {
        $items = ($Script:Issues | ForEach-Object {
            $cls = 'w'
            if ($_.Status -eq '위험') { $cls = 'd' }
            "<li><span class='b $cls'>$($_.Status)</span> <b>$(ConvertTo-Html-Safe $_.Title)</b> — $(ConvertTo-Html-Safe $_.Action)</li>"
        }) -join "`n"
        $todo = "<div class='todo'><h2>지금 할 일 (중요한 순서)</h2><ol>$items</ol></div>"
    } else {
        $todo = "<div class='todo'><h2>✔ 조치할 문제가 없습니다</h2></div>"
    }
    $html = @"
<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>보안 점검 보고서</title>
<style>
body{font-family:'Malgun Gothic',sans-serif;max-width:1100px;margin:32px auto;padding:0 16px;color:#1f2328;background:#f6f8fa}
h1{margin:0 0 4px}.sub{color:#59636e;margin-bottom:20px}
.score{display:inline-block;font-size:40px;font-weight:700;padding:12px 24px;border-radius:12px;background:#fff;border:1px solid #d1d9e0;margin-bottom:20px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #d1d9e0;border-radius:8px;overflow:hidden}
th,td{padding:10px 12px;border-bottom:1px solid #eaeef2;text-align:left;vertical-align:top;font-size:14px}
th{background:#f0f3f6}.m{color:#59636e;margin-top:4px;word-break:break-all}
.b{display:inline-block;padding:2px 10px;border-radius:999px;font-weight:700;font-size:13px;white-space:nowrap}
.todo{background:#fff;border:1px solid #d1d9e0;border-radius:8px;padding:8px 20px 12px;margin-bottom:20px}.todo h2{font-size:18px}.todo li{margin:8px 0;line-height:1.6}
.d{background:#ffebe9;color:#cf222e}.w{background:#fff8c5;color:#9a6700}.s{background:#dafbe1;color:#1a7f37}.i{background:#eaeef2;color:#59636e}
</style></head><body>
<h1>보안 점검 보고서</h1>
<div class="sub">$(Get-Date -Format 'yyyy-MM-dd HH:mm') · $(ConvertTo-Html-Safe $env:COMPUTERNAME) · 데스크탑 가드 v$Script:Version</div>
<div class="score">$Script:Score 점</div>
$todo
<table><tr><th style="width:70px">상태</th><th style="width:90px">분류</th><th>항목 / 내용</th><th style="width:35%">권장 조치</th></tr>
$rows
</table></body></html>
"@
    try {
        [IO.File]::WriteAllText($file, $html, (New-Object Text.UTF8Encoding $true))
        return $file
    } catch {
        Write-Host "  보고서 저장 실패: $($_.Exception.Message)" -ForegroundColor Red
        return $null
    }
}

# ------------------------------------------------------------ 2. 백신

function Test-DefenderReady {
    try {
        $s = Get-MpComputerStatus -ErrorAction Stop
        if (-not $s.AntivirusEnabled) {
            Write-Host '  Defender 백신이 꺼져 있습니다(다른 백신 사용 중일 수 있음). 해당 백신으로 검사하세요.' -ForegroundColor Yellow
            return $false
        }
        return $true
    } catch {
        Write-Host '  Microsoft Defender를 사용할 수 없습니다.' -ForegroundColor Red
        return $false
    }
}

function Invoke-AntivirusMenu {
    while ($true) {
        Write-Host ''
        Write-Host '──────── 백신 (Microsoft Defender) ────────' -ForegroundColor Cyan
        Write-Host '  1. 백신 정의(DB) 업데이트'
        Write-Host '  2. 빠른 검사 (5~15분)'
        Write-Host '  3. 전체 검사 (1시간 이상)'
        Write-Host '  4. 폴더·파일 지정 검사 (다운로드 폴더 등)'
        Write-Host '  5. 위협 기록 보기 / 제거'
        Write-Host '  6. 오프라인 검사 (재부팅 후 정밀 검사 — 숨은 악성코드용)'
        Write-Host '  0. 이전 메뉴'
        $c = Read-Host '선택'
        if ($c -eq '0') { return }
        if (-not (Test-DefenderReady)) { return }
        switch ($c) {
            '1' {
                Write-Host '  업데이트 중...' -ForegroundColor White
                try { Invoke-DefenderTimed '백신 정의 업데이트 중' { param($j) if ($j) { Update-MpSignature -AsJob -ErrorAction Stop } else { Update-MpSignature -ErrorAction Stop } }; Write-Host '  완료: 최신 백신 정의가 적용됐습니다.' -ForegroundColor Green }
                catch { Write-Host "  실패: $($_.Exception.Message) (인터넷 연결 확인)" -ForegroundColor Red }
            }
            '2' { Invoke-Scan 'QuickScan' }
            '3' { Invoke-Scan 'FullScan' }
            '4' {
                $default = Join-Path $env:USERPROFILE 'Downloads'
                $p = Read-Host "  검사할 경로 (그냥 Enter = $default)"
                if (-not $p) { $p = $default }
                $p = $p.Trim('"')
                if (Test-Path -LiteralPath $p) { Invoke-Scan 'CustomScan' $p }
                else { Write-Host '  경로를 찾을 수 없습니다.' -ForegroundColor Red }
            }
            '5' { Show-Threats }
            '6' {
                Write-Host '  ※ 오프라인 검사는 PC가 곧바로 재시작되고 약 15분 동안 검사합니다.' -ForegroundColor Yellow
                Write-Host '    열려 있는 문서를 모두 저장한 뒤 진행하세요.' -ForegroundColor Yellow
                $ok = Read-Host '  지금 재시작하고 검사할까요? (Y/N)'
                if ($ok -match '^[Yy예]') { Start-MpWDOScan }
            }
            default { Write-Host '  잘못된 선택입니다.' -ForegroundColor Red }
        }
    }
}

function Invoke-Scan([string]$Type, [string]$Path = '') {
    Write-Host '  검사 전 백신 정의를 업데이트합니다...' -ForegroundColor White
    try { Invoke-DefenderTimed '백신 정의 업데이트 중' { param($j) if ($j) { Update-MpSignature -AsJob -ErrorAction Stop } else { Update-MpSignature -ErrorAction Stop } } } catch { Write-Host '  (업데이트 실패 — 기존 정의로 검사합니다)' -ForegroundColor Yellow }
    $before = @(Get-MpThreatDetection -ErrorAction SilentlyContinue).Count
    $start = Get-Date
    Write-Host ("  검사를 시작합니다 ({0:HH:mm}). 창을 닫지 마세요." -f $start) -ForegroundColor White
    try {
        $label = @{ QuickScan = '빠른 검사 중'; FullScan = '전체 검사 중'; CustomScan = '지정 위치 검사 중' }[$Type]
        if ($Type -eq 'CustomScan') {
            Invoke-DefenderTimed $label { param($j) if ($j) { Start-MpScan -ScanType CustomScan -ScanPath $Path -AsJob -ErrorAction Stop } else { Start-MpScan -ScanType CustomScan -ScanPath $Path -ErrorAction Stop } }
        } else {
            Invoke-DefenderTimed $label { param($j) if ($j) { Start-MpScan -ScanType $Type -AsJob -ErrorAction Stop } else { Start-MpScan -ScanType $Type -ErrorAction Stop } }
        }
    } catch {
        Write-Host "  검사 실패: $($_.Exception.Message)" -ForegroundColor Red
        return
    }
    $mins = [math]::Round(((Get-Date) - $start).TotalMinutes, 1)
    $new = @(Get-MpThreatDetection -ErrorAction SilentlyContinue | Where-Object { $_.InitialDetectionTime -ge $start })
    if ($new.Count -eq 0) {
        Write-Host "  ✔ 검사 완료 ($mins 분): 위협이 발견되지 않았습니다." -ForegroundColor Green
    } else {
        Write-Host "  ✖ 검사 완료 ($mins 분): 위협 $($new.Count)건 발견!" -ForegroundColor Red
        Show-Threats
    }
}

function Show-Threats {
    $dets = @(Get-MpThreatDetection -ErrorAction SilentlyContinue | Sort-Object InitialDetectionTime -Descending)
    if ($dets.Count -eq 0) {
        Write-Host '  위협 기록이 없습니다.' -ForegroundColor Green
        return
    }
    Write-Host ''
    $seen = @{}
    $activeCount = 0
    foreach ($d in $dets) {
        if ($seen.ContainsKey([string]$d.ThreatID)) { continue }
        $seen[[string]$d.ThreatID] = $true
        $info = Get-ThreatInfo $d
        if ($info.Name -match '^HackTool' -and (Test-KmsIgnored ($info.Name + ' ' + $info.Detail))) { continue }
        $color = 'Yellow'
        if ($info.Status -eq '위험') { $color = 'Red'; $activeCount++ }
        Write-Host ("  - {0}  [{1}]" -f $info.Name, $info.StatusText) -ForegroundColor $color
        Write-Host ("    {0}" -f $info.Detail) -ForegroundColor Gray
        Write-Host ("    → {0}" -f $info.Fix) -ForegroundColor White
    }
    if ($activeCount -eq 0) {
        Write-Host '  모든 위협이 이미 처리(격리·삭제)된 상태입니다.' -ForegroundColor Green
        return
    }
    $r = Read-Host '  남아 있는 위협을 모두 제거(격리)할까요? (Y/N)'
    if ($r -match '^[Yy예]') {
        try { Remove-MpThreat -ErrorAction Stop; Write-Host '  제거 완료. 전체 검사를 한 번 더 권장합니다.' -ForegroundColor Green }
        catch { Write-Host "  제거할 활성 위협이 없거나 실패했습니다: $($_.Exception.Message)" -ForegroundColor Yellow }
    }
}

# ------------------------------------------------------------ 3. 보안 강화

function Confirm-Step([string]$Question, [string]$Note = '') {
    Write-Host ''
    Write-Host "  ▶ $Question" -ForegroundColor White
    if ($Note) { Write-Host "    $Note" -ForegroundColor Gray }
    $a = Read-Host '    적용할까요? (Y/N)'
    return ($a -match '^[Yy예]')
}

function Invoke-Hardening {
    Write-Host ''
    Write-Host '──────── 보안 강화 ────────' -ForegroundColor Cyan
    Write-Host '  항목마다 적용 여부를 물어봅니다. 잘 모르겠으면 [Y]를 권장합니다.' -ForegroundColor Gray
    $applied = New-Object System.Collections.Generic.List[string]

    $mpOk = $false
    try { $mpOk = (Get-MpComputerStatus -ErrorAction Stop).AntivirusEnabled } catch { }

    if (Confirm-Step '방화벽 켜기 (모든 프로필)') {
        try { Set-NetFirewallProfile -All -Enabled True -ErrorAction Stop; $applied.Add('방화벽 켜기') } catch { Write-Host "    실패: $($_.Exception.Message)" -ForegroundColor Red }
    }

    if ($mpOk) {
        if (Confirm-Step 'Defender 실시간 보호·클라우드 보호 켜기') {
            try {
                Set-MpPreference -DisableRealtimeMonitoring $false -MAPSReporting Advanced -SubmitSamplesConsent SendSafeSamples -ErrorAction Stop
                $applied.Add('실시간·클라우드 보호')
            } catch { Write-Host "    실패: $($_.Exception.Message)" -ForegroundColor Red }
        }
        if (Confirm-Step '불필요한 프로그램(PUA) 차단 켜기' '애드웨어, 몰래 깔리는 번들 프로그램을 막습니다.') {
            try { Set-MpPreference -PUAProtection Enabled -ErrorAction Stop; $applied.Add('PUA 차단') } catch { Write-Host "    실패: $($_.Exception.Message)" -ForegroundColor Red }
        }
        if (Confirm-Step '네트워크 보호 켜기' '알려진 악성·피싱 사이트 접속을 차단합니다.') {
            try { Set-MpPreference -EnableNetworkProtection Enabled -ErrorAction Stop; $applied.Add('네트워크 보호') } catch { Write-Host "    실패: $($_.Exception.Message)" -ForegroundColor Red }
        }
        if (Confirm-Step '랜섬웨어 방지(제어된 폴더 액세스) 켜기' '문서·사진·바탕화면 폴더를 허락받지 않은 프로그램이 수정하지 못하게 합니다. 한글·게임 등이 저장을 못 하면 Windows 보안 → 랜섬웨어 방지 → "앱 허용"에 추가하세요.') {
            try { Set-MpPreference -EnableControlledFolderAccess Enabled -ErrorAction Stop; $applied.Add('랜섬웨어 방지') } catch { Write-Host "    실패: $($_.Exception.Message)" -ForegroundColor Red }
        }
        if (Confirm-Step '고급 공격 차단 규칙(ASR) 켜기' '오피스 매크로·메일 첨부·스크립트를 통한 악성코드 실행, 비밀번호 탈취(LSASS)를 차단합니다. (Pro/Enterprise에서 완전 동작)') {
            $asr = @(
                'D4F940AB-401B-4EFC-AADC-AD5F3C50688A', # 오피스 앱의 하위 프로세스 생성 차단
                'BE9BA2D9-53EA-4CDC-84E5-9B1EEEE46550', # 메일·웹메일의 실행 파일 차단
                'D3E037E1-3EB8-44C8-A917-57927947596D', # JS/VBS가 다운로드한 실행 파일 실행 차단
                '9E6C4E1F-7D60-472F-BA1A-A39EF669E4B2', # LSASS 자격 증명 탈취 차단
                'C1DB55AB-C21A-4637-BB3F-A12568109D35'  # 고급 랜섬웨어 보호
            )
            try {
                $actions = @($asr | ForEach-Object { 'Enabled' })
                Add-MpPreference -AttackSurfaceReductionRules_Ids $asr -AttackSurfaceReductionRules_Actions $actions -ErrorAction Stop
                $applied.Add('ASR 차단 규칙 5종')
            } catch { Write-Host "    실패: $($_.Exception.Message)" -ForegroundColor Red }
        }
    } else {
        Write-Host '  (Defender가 꺼져 있어 백신 관련 강화 항목은 건너뜁니다.)' -ForegroundColor Yellow
    }

    $rdp = Get-RegValue 'HKLM:\System\CurrentControlSet\Control\Terminal Server' 'fDenyTSConnections'
    if ($rdp -eq 0 -and (Confirm-Step '원격 데스크톱(RDP) 끄기' '다른 PC에서 이 PC로 원격 접속하는 기능을 쓰지 않는다면 끄세요.')) {
        try {
            Set-ItemProperty 'HKLM:\System\CurrentControlSet\Control\Terminal Server' -Name fDenyTSConnections -Value 1 -ErrorAction Stop
            Disable-NetFirewallRule -Group '@FirewallAPI.dll,-28752' -ErrorAction SilentlyContinue
            $applied.Add('원격 데스크톱 끄기')
        } catch { Write-Host "    실패: $($_.Exception.Message)" -ForegroundColor Red }
    }
    $ra = Get-RegValue 'HKLM:\SYSTEM\CurrentControlSet\Control\Remote Assistance' 'fAllowToGetHelp'
    if ($ra -eq 1 -and (Confirm-Step '원격 지원 끄기')) {
        try { Set-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Remote Assistance' -Name fAllowToGetHelp -Value 0 -ErrorAction Stop; $applied.Add('원격 지원 끄기') }
        catch { Write-Host "    실패: $($_.Exception.Message)" -ForegroundColor Red }
    }
    try {
        if ((Get-SmbServerConfiguration -ErrorAction Stop).EnableSMB1Protocol -and (Confirm-Step 'SMBv1(구형 파일 공유) 끄기' '랜섬웨어가 퍼지는 통로입니다. 아주 오래된 NAS·프린터 공유가 안 될 수 있습니다.')) {
            Set-SmbServerConfiguration -EnableSMB1Protocol $false -Force -ErrorAction Stop
            $applied.Add('SMBv1 끄기')
        }
    } catch { }

    $lua = Get-RegValue 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System' 'EnableLUA'
    $cpa = Get-RegValue 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System' 'ConsentPromptBehaviorAdmin'
    if (($lua -eq 0 -or $cpa -eq 0) -and (Confirm-Step '사용자 계정 컨트롤(UAC) 기본 수준으로 켜기' '재부팅 후 적용됩니다.')) {
        try {
            Set-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System' -Name EnableLUA -Value 1 -ErrorAction Stop
            Set-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System' -Name ConsentPromptBehaviorAdmin -Value 5 -ErrorAction Stop
            $applied.Add('UAC 켜기 (재부팅 필요)')
        } catch { Write-Host "    실패: $($_.Exception.Message)" -ForegroundColor Red }
    }
    try {
        $guest = Get-LocalUser -ErrorAction Stop | Where-Object { $_.SID -like '*-501' }
        if ($guest -and $guest.Enabled -and (Confirm-Step 'Guest 계정 끄기')) {
            Disable-LocalUser -SID $guest.SID -ErrorAction Stop
            $applied.Add('Guest 계정 끄기')
        }
    } catch { }

    try {
        $builtin = Get-LocalUser -ErrorAction Stop | Where-Object { $_.SID -like '*-500' }
        if ($builtin -and $builtin.Enabled -and $builtin.Name -ne $env:USERNAME -and (Confirm-Step ("기본 관리자 계정({0}) 끄기" -f $builtin.Name) '이름이 널리 알려져 공격 대상이 되는 계정입니다. 지금 로그인한 계정에는 영향이 없습니다.')) {
            Disable-LocalUser -SID $builtin.SID -ErrorAction Stop
            $applied.Add('기본 관리자 계정 끄기')
        }
    } catch { Write-Host "    실패: $($_.Exception.Message)" -ForegroundColor Red }

    if ($mpOk) {
        $ex = @(Get-RiskyExclusions)
        if ($ex.Count -gt 0) {
            Write-Host ''
            Write-Host '  ▶ 백신 검사 예외 목록 (백신이 검사하지 않는 곳)' -ForegroundColor White
            $i = 0
            foreach ($x in $ex) {
                $i++
                $tag = ''
                if ($x.Risky) { $tag = '  ⚠ 위험' }
                Write-Host ("    {0}. [{1}] {2}{3}" -f $i, @{ Path = '폴더'; Process = '프로그램'; Extension = '확장자' }[$x.Type], $x.Value, $tag)
            }
            Write-Host '    A = 전체 삭제, R = ⚠ 위험 항목만 삭제, 번호(예: 1,3) = 골라서 삭제, Enter = 건너뛰기' -ForegroundColor Gray
            $ans = (Read-Host '    선택').Trim()
            $targets = @()
            if ($ans -match '^[Aa]$') { $targets = $ex }
            elseif ($ans -match '^[Rr]$') { $targets = @($ex | Where-Object { $_.Risky }) }
            elseif ($ans -match '^\d') { foreach ($n in ($ans -split '[,\s]+')) { if ($n -match '^\d+$' -and [int]$n -ge 1 -and [int]$n -le $ex.Count) { $targets += $ex[[int]$n - 1] } } }
            $removed = 0
            foreach ($t in $targets) {
                try {
                    switch ($t.Type) {
                        'Path'      { Remove-MpPreference -ExclusionPath $t.Value -ErrorAction Stop }
                        'Process'   { Remove-MpPreference -ExclusionProcess $t.Value -ErrorAction Stop }
                        'Extension' { Remove-MpPreference -ExclusionExtension $t.Value -ErrorAction Stop }
                    }
                    $removed++
                } catch { Write-Host "    삭제 실패: $($t.Value) — $($_.Exception.Message)" -ForegroundColor Red }
            }
            if ($removed -gt 0) { $applied.Add("검사 예외 $removed 개 삭제") }
        }
    }

    # --- 크랙 흔적 정리 (실행 가로채기 · 예약 작업 · 파일 검사)
    $ifeo  = @(Get-IfeoHijacks)
    $tasks = @($Script:BadTasks)
    if (-not $Script:BadTasks) {
        $tasks = @(Get-ScheduledTask -ErrorAction SilentlyContinue | Where-Object { $_.State -ne 'Disabled' -and $_.TaskPath -notlike '\Microsoft\*' } | ForEach-Object {
            $t = $_
            foreach ($a in $t.Actions) {
                $cmd = "$($a.Execute) $($a.Arguments)"
                if ((Test-KmsIgnored "$($t.TaskName) $cmd")) { continue }
                if ($cmd -match $Script:SuspiciousPathPattern -or $cmd -match $Script:SuspiciousCmdPattern -or $cmd -match $Script:KmsPattern -or $t.TaskName -match $Script:KmsPattern) {
                    [pscustomobject]@{ Name = $t.TaskName; Path = $t.TaskPath; Cmd = $cmd }
                }
            }
        })
    }
    $kmsFiles = @($Script:KmsPaths | Where-Object { $_ -and (Test-Path -LiteralPath $_) })
    if ($Script:Settings.IgnoreKms) { $kmsFiles = @() }
    if ($ifeo.Count -gt 0 -or $tasks.Count -gt 0 -or $kmsFiles.Count -gt 0) {
        Write-Host ''
        Write-Host '  ▶ 불법 정품 인증(KMS 크랙)·악성코드 흔적' -ForegroundColor White
        foreach ($f in $ifeo) { Write-Host ("    - 실행 가로채기: {0} ({1} = {2})" -f $f.Target, $f.Name, $f.Value) -ForegroundColor Yellow }
        foreach ($t in $tasks) { Write-Host ("    - 예약 작업: {0}{1}" -f $t.Path, $t.Name) -ForegroundColor Yellow }
        foreach ($k in $kmsFiles) { Write-Host ("    - 파일: {0}" -f $k) -ForegroundColor Yellow }
        if (Confirm-Step '크랙 흔적 정리' '실행 가로채기 설정 삭제(레지스트리는 바탕화면에 백업) → 의심 예약 작업 "사용 안 함" → 남은 파일을 백신으로 검사·격리합니다. ※ 정리 후 Windows·Office 정품 인증이 풀릴 수 있습니다(바탕화면 워터마크 등). 정품 라이선스로 인증하세요.') {
            $desk = [Environment]::GetFolderPath('Desktop')
            foreach ($f in $ifeo) {
                try {
                    for ($i = 0; $i -lt $f.Keys.Count; $i++) {
                        $bk = Join-Path $desk ("IFEO_백업_{0}_{1}_{2:yyyyMMdd_HHmmss}.reg" -f $f.Target, $i, (Get-Date))
                        reg.exe export ($f.RegPaths[$i]) $bk /y | Out-Null
                        Remove-ItemProperty -LiteralPath $f.Keys[$i] -Name $f.Name -ErrorAction Stop
                        if ($f.Name -eq 'VerifierDlls') { Remove-ItemProperty -LiteralPath $f.Keys[$i] -Name GlobalFlag -ErrorAction SilentlyContinue }
                    }
                    $applied.Add("실행 가로채기 삭제: $($f.Target)")
                } catch { Write-Host "    삭제 실패: $($f.Target) — $($_.Exception.Message)" -ForegroundColor Red }
            }
            foreach ($t in $tasks) {
                try { Disable-ScheduledTask -TaskName $t.Name -TaskPath $t.Path -ErrorAction Stop | Out-Null; $applied.Add("예약 작업 사용 안 함: $($t.Name)") }
                catch { Write-Host "    실패: $($t.Name) — $($_.Exception.Message)" -ForegroundColor Red }
            }
            if ($mpOk -and $kmsFiles.Count -gt 0) {
                $left = @(Get-RiskyExclusions | Where-Object { $_.Risky })
                if ($left.Count -gt 0) { Write-Host '    ※ 위험한 백신 예외가 남아 있어 검사가 건너뛸 수 있습니다. 위 "검사 예외" 단계에서 R(위험 항목 삭제)을 먼저 하세요.' -ForegroundColor Yellow }
                foreach ($k in $kmsFiles) {
                    try { Invoke-DefenderTimed ("검사 중: " + (Split-Path $k -Leaf)) { param($j) if ($j) { Start-MpScan -ScanType CustomScan -ScanPath $k -AsJob -ErrorAction Stop } else { Start-MpScan -ScanType CustomScan -ScanPath $k -ErrorAction Stop } } }
                    catch { Write-Host "    검사 실패: $k" -ForegroundColor Red }
                }
                try { Remove-MpThreat -ErrorAction SilentlyContinue } catch { }
                $still = @($kmsFiles | Where-Object { Test-Path -LiteralPath $_ })
                if ($still.Count -gt 0) {
                    Write-Host ('    백신이 지우지 않은 파일: ' + ($still -join ', ')) -ForegroundColor Yellow
                    Write-Host '    → 재부팅 후 백신 메뉴 6번(오프라인 검사)을 권장합니다. 시스템 폴더 파일은 직접 지우지 마세요.' -ForegroundColor Gray
                } else {
                    $applied.Add('KMS 크랙 파일 격리')
                }
            }
        }
    }

    $hostsFix = @(Get-HostsFindings | Where-Object { $_.Level -ne '정보' -or $_.Broken })
    if ($hostsFix.Count -gt 0) {
        Write-Host ''
        Write-Host '  ▶ hosts 파일 정리 대상' -ForegroundColor White
        foreach ($h in $hostsFix) { Write-Host ("    - {0}   → {1}" -f $h.Raw, $h.Why) -ForegroundColor Yellow }
        if (Confirm-Step '위 항목 정리 (의심 항목 삭제, 깨진 줄은 주석 처리)' '원본은 같은 폴더에 hosts.backup_날짜 로 백업합니다. Docker·광고 차단 등 정상 항목은 그대로 둡니다.') {
            $hp = Join-Path $env:SystemRoot 'System32\drivers\etc\hosts'
            try {
                $backup = "$hp.backup_{0:yyyyMMdd_HHmmss}" -f (Get-Date)
                Copy-Item -LiteralPath $hp -Destination $backup -ErrorAction Stop
                $del = @{}; $cmt = @{}
                foreach ($h in $hostsFix) { if ($h.Broken) { $cmt[$h.Raw] = $true } else { $del[$h.Raw] = $true } }
                $keep = foreach ($ln in ((Read-HostsText) -split "`r?`n")) {
                    $k = $ln.Trim()
                    if ($del.ContainsKey($k)) { continue }
                    if ($cmt.ContainsKey($k)) { '# ' + (($k -replace '[^\x20-\x7E]', '') -replace '^\?+\s*', '').Trim(); continue }
                    $ln
                }
                [IO.File]::WriteAllText($hp, ((@($keep) -join "`r`n").TrimEnd() + "`r`n"), (New-Object Text.UTF8Encoding $false))
                ipconfig /flushdns | Out-Null
                $applied.Add("hosts 정리 $($hostsFix.Count)줄 (백업: $backup)")
            } catch {
                Write-Host "    실패: $($_.Exception.Message)" -ForegroundColor Red
                Write-Host '    (백신 실시간 보호가 hosts 수정을 막았을 수 있습니다. 메모장을 관리자 권한으로 열어 직접 고쳐도 됩니다.)' -ForegroundColor Gray
            }
        }
    }

    $hideExt = Get-RegValue 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced' 'HideFileExt'
    if ($hideExt -ne 0 -and (Confirm-Step '파일 확장자 항상 표시' '사진.jpg.exe 같은 위장 실행 파일을 알아볼 수 있게 합니다.')) {
        try { Set-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced' -Name HideFileExt -Value 0 -ErrorAction Stop; $applied.Add('확장자 표시') }
        catch { Write-Host "    실패: $($_.Exception.Message)" -ForegroundColor Red }
    }

    Write-Host ''
    if ($applied.Count -eq 0) {
        Write-Host '  적용된 항목이 없습니다.' -ForegroundColor Gray
    } else {
        Write-Host ('  적용 완료: ' + ($applied -join ', ')) -ForegroundColor Green
        Write-Host '  변경 내용은 Windows 보안 앱에서 언제든 되돌릴 수 있습니다.' -ForegroundColor Gray
    }
    Write-Host '  ※ "변조 방지"는 보안상 프로그램으로 켤 수 없습니다. Windows 보안 → 바이러스 및 위협 방지 설정에서 직접 켜세요.' -ForegroundColor Yellow
}

# ------------------------------------------------------------ 4. 긴급 대응

function Invoke-Emergency {
    Write-Host ''
    Write-Host '──────── 해킹 의심 시 긴급 대응 ────────' -ForegroundColor Red
    Write-Host '  1) 인터넷 연결을 끊습니다 (해커의 원격 조종·정보 유출 차단).'
    Write-Host '  2) 원격 제어 프로그램을 종료합니다.'
    Write-Host '  3) 백신 정의를 업데이트할 수 없으므로, 현재 정의로 전체 검사를 진행합니다.'
    $ok = Read-Host '  진행할까요? (Y/N)'
    if ($ok -notmatch '^[Yy예]') { return }

    $adapters = @(Get-NetAdapter -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq 'Up' })
    foreach ($a in $adapters) {
        try { Disable-NetAdapter -Name $a.Name -Confirm:$false -ErrorAction Stop; Write-Host "  네트워크 차단: $($a.Name)" -ForegroundColor Yellow }
        catch { Write-Host "  차단 실패: $($a.Name)" -ForegroundColor Red }
    }
    $Script:DisabledAdapters = $adapters | ForEach-Object { $_.Name }

    foreach ($tool in $Script:RemoteTools) {
        Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -like "*$tool*" } | ForEach-Object {
            try { Stop-Process -Id $_.Id -Force -ErrorAction Stop; Write-Host "  원격 프로그램 종료: $($_.ProcessName)" -ForegroundColor Yellow } catch { }
        }
    }

    if (Test-DefenderReady) {
        Write-Host '  전체 검사를 시작합니다 (1시간 이상 걸릴 수 있음)...' -ForegroundColor White
        $start = Get-Date
        try { Invoke-DefenderTimed '전체 검사 중' { param($j) if ($j) { Start-MpScan -ScanType FullScan -AsJob -ErrorAction Stop } else { Start-MpScan -ScanType FullScan -ErrorAction Stop } } } catch { Write-Host "  검사 실패: $($_.Exception.Message)" -ForegroundColor Red }
        $new = @(Get-MpThreatDetection -ErrorAction SilentlyContinue | Where-Object { $_.InitialDetectionTime -ge $start })
        if ($new.Count -gt 0) { Show-Threats } else { Write-Host '  전체 검사에서 위협이 발견되지 않았습니다.' -ForegroundColor Green }
    }

    Write-Host ''
    Write-Host '  다음 단계:' -ForegroundColor Cyan
    Write-Host '   - 휴대폰 등 "다른 기기"로 이메일 → 금융 → 기타 계정 순서로 비밀번호를 바꾸세요.'
    Write-Host '   - 금전 피해: 경찰청 사이버범죄 신고 ecrm.police.go.kr / 상담: KISA 118'
    Write-Host '   - 증상이 계속되면 백신 메뉴 6번(오프라인 검사) 또는 Windows 재설치를 권장합니다.'
    $back = Read-Host '  인터넷 연결을 다시 켤까요? (Y/N)'
    if ($back -match '^[Yy예]') { Restore-Network }
}

function Restore-Network {
    $names = $Script:DisabledAdapters
    if (-not $names) { $names = Get-NetAdapter -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq 'Disabled' } | ForEach-Object { $_.Name } }
    foreach ($n in $names) {
        try { Enable-NetAdapter -Name $n -Confirm:$false -ErrorAction Stop; Write-Host "  네트워크 연결: $n" -ForegroundColor Green } catch { }
    }
}

# ------------------------------------------------------------ 6. 프로그램 업데이트

function Get-RemoteScript([int]$TimeoutMs = 15000) {
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }
    foreach ($url in $Script:UpdateSources) {
        try {
            $req = [Net.HttpWebRequest]::Create("$url`?t=$([DateTime]::UtcNow.Ticks)")   # 캐시 방지
            $req.Timeout = $TimeoutMs
            $req.ReadWriteTimeout = $TimeoutMs
            $req.UserAgent = 'DesktopGuard-Updater'
            $resp = $req.GetResponse()
            $ms = New-Object IO.MemoryStream
            $resp.GetResponseStream().CopyTo($ms)
            $resp.Close()
            $bytes = $ms.ToArray()
            $text = [Text.Encoding]::UTF8.GetString($bytes).TrimStart([char]0xFEFF)
            if ($text -match "\`$Script:Version = '(\d+\.\d+\.\d+)'") {
                return [pscustomobject]@{ Version = [version]$Matches[1]; Bytes = $bytes; Text = $text; Url = $url }
            }
        } catch { }
    }
    return $null
}

function Test-UpdateAvailable {
    # 시작할 때 조용히 확인 (3초 안에 응답 없으면 건너뜀)
    $r = Get-RemoteScript -TimeoutMs 3000
    if ($r -and $r.Version -gt [version]$Script:Version) { $Script:PendingUpdate = $r }
}

function Invoke-SelfUpdate {
    Write-Host ''
    Write-Host '──────── 프로그램 업데이트 ────────' -ForegroundColor Cyan
    Write-Host "  현재 버전: v$Script:Version"
    Write-Host '  최신 버전을 확인하는 중...' -ForegroundColor White
    $r = Get-RemoteScript
    if (-not $r) {
        Write-Host '  업데이트 서버(GitHub)에 연결하지 못했습니다. 인터넷 연결을 확인하세요.' -ForegroundColor Red
        return
    }
    Write-Host "  최신 버전: v$($r.Version)"
    if ($r.Version -le [version]$Script:Version) {
        Write-Host '  이미 최신 버전입니다.' -ForegroundColor Green
        $Script:PendingUpdate = $null
        return
    }

    # 받은 파일 검증: 문법 오류가 없고 이 프로그램이 맞는지 확인
    $errs = $null
    [Management.Automation.Language.Parser]::ParseInput($r.Text, [ref]$null, [ref]$errs) | Out-Null
    if (@($errs).Count -gt 0 -or $r.Text -notmatch '데스크탑 가드' -or $r.Text -notmatch 'function Invoke-SecurityCheck') {
        Write-Host '  받은 파일이 올바르지 않아 업데이트를 중단했습니다. 기존 프로그램은 그대로입니다.' -ForegroundColor Red
        return
    }

    $ok = Read-Host "  v$Script:Version → v$($r.Version) 로 업데이트할까요? (Y/N)"
    if ($ok -notmatch '^[Yy예]') { return }

    $target = $PSCommandPath
    $backup = "$target.v$Script:Version.bak"
    try {
        Copy-Item -LiteralPath $target -Destination $backup -Force -ErrorAction Stop
        $bytes = $r.Bytes
        if (-not ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF)) {
            $bytes = [byte[]](0xEF, 0xBB, 0xBF) + $bytes   # Windows PowerShell이 한글을 읽도록 BOM 보장
        }
        [IO.File]::WriteAllBytes($target, $bytes)
    } catch {
        Write-Host "  업데이트 실패: $($_.Exception.Message)" -ForegroundColor Red
        if (Test-Path -LiteralPath $backup) { Copy-Item -LiteralPath $backup -Destination $target -Force -ErrorAction SilentlyContinue }
        return
    }
    Write-Host "  ✔ v$($r.Version) 설치 완료 (이전 버전 백업: $(Split-Path $backup -Leaf))" -ForegroundColor Green
    Write-Host '  새 버전으로 다시 시작합니다...' -ForegroundColor White
    Start-Sleep -Seconds 2
    Start-Process powershell.exe -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$target`""
    exit
}

function Invoke-Settings {
    Write-Host ''
    Write-Host '──────── 설정 ────────' -ForegroundColor Cyan
    $state = '점검함'
    if ($Script:Settings.IgnoreKms) { $state = '제외 (점검·정리 안 함)' }
    Write-Host "  KMS 크랙 흔적: $state"
    Write-Host '  (설정은 DesktopGuard.settings.json 에 저장되어 업데이트 후에도 유지됩니다)' -ForegroundColor Gray
    $a = Read-Host '  바꿀까요? (Y/N)'
    if ($a -match '^[Yy예]') {
        $Script:Settings.IgnoreKms = -not $Script:Settings.IgnoreKms
        Save-Settings
        $state = '점검함'
        if ($Script:Settings.IgnoreKms) { $state = '제외' }
        Write-Host "  저장했습니다: KMS 크랙 흔적 → $state" -ForegroundColor Green
    }
}

# ------------------------------------------------------------ 메인 메뉴

function Show-Menu {
    Clear-Host
    Write-Host ''
    Write-Host '  ┌──────────────────────────────────────────┐' -ForegroundColor Cyan
    Write-Host "  │       데스크탑 가드  v$Script:Version  (보안 점검)      │" -ForegroundColor Cyan
    Write-Host '  └──────────────────────────────────────────┘' -ForegroundColor Cyan
    Write-Host '   1. 전체 보안 점검 (보고서 저장)'
    Write-Host '   2. 백신 (업데이트 · 검사 · 위협 제거)'
    Write-Host '   3. 보안 강화 (권장 설정 적용)'
    Write-Host '   4. 해킹 의심 시 긴급 대응'
    Write-Host '   5. 인터넷 연결 다시 켜기'
    if ($Script:PendingUpdate) {
        Write-Host ("   6. 프로그램 업데이트  ★ 새 버전 v{0} 있음" -f $Script:PendingUpdate.Version) -ForegroundColor Yellow
    } else {
        Write-Host '   6. 프로그램 업데이트'
    }
    $kmsState = '점검함'
    if ($Script:Settings.IgnoreKms) { $kmsState = '제외' }
    Write-Host ("   7. 설정 (KMS 크랙 흔적: {0})" -f $kmsState)
    Write-Host '   0. 종료'
    Write-Host ''
}

Write-Host '업데이트 확인 중...' -ForegroundColor DarkGray
Test-UpdateAvailable

while ($true) {
    Show-Menu
    $choice = Read-Host '메뉴 번호를 입력하세요'
    switch ($choice) {
        '1' { Invoke-SecurityCheck }
        '2' { Invoke-AntivirusMenu }
        '3' { Invoke-Hardening }
        '4' { Invoke-Emergency }
        '5' { Restore-Network }
        '6' { Invoke-SelfUpdate }
        '7' { Invoke-Settings }
        '0' { exit }
        default { Write-Host '잘못된 선택입니다.' -ForegroundColor Red }
    }
    Write-Host ''
    Read-Host '계속하려면 Enter를 누르세요' | Out-Null
}
