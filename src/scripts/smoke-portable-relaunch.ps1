$ErrorActionPreference = 'Stop'
$workspaceRoot = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$version = (Get-Content -LiteralPath (Join-Path $workspaceRoot 'package.json') -Raw | ConvertFrom-Json).version
$executablePath = Join-Path $workspaceRoot "release/Przystan-$version-Przenosna.exe"
$normalInstances = Get-CimInstance Win32_Process -Filter "Name = 'Przystan.exe'" | Where-Object { $_.CommandLine -notmatch '--type=|--przystan-test-profile' }
if ($normalInstances) { throw 'Zamknij poprzednia Przystan przed testem zwyklego ponownego uruchomienia.' }
Remove-Item -LiteralPath Env:PRZYSTAN_DATA_DIR -ErrorAction SilentlyContinue
Remove-Item -LiteralPath Env:PRZYSTAN_DESKTOP_TEST -ErrorAction SilentlyContinue
Remove-Item -LiteralPath Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
$firstLauncher = Start-Process -FilePath $executablePath -WorkingDirectory $workspaceRoot -WindowStyle Hidden -PassThru
$rootProcess = $null
$expectedTitle = 'Przystań — Twój stół RPG'
try {
    $deadline = (Get-Date).AddSeconds(60)
    while ((Get-Date) -lt $deadline) {
        $launchedRoot = Get-CimInstance Win32_Process -Filter "Name = 'Przystan.exe'" | Where-Object { $_.ParentProcessId -eq $firstLauncher.Id -and $_.CommandLine -notmatch '--type=' } | Select-Object -First 1
        if ($launchedRoot) {
            $rootProcess = Get-Process -Id $launchedRoot.ProcessId
            if ($rootProcess.MainWindowTitle -eq $expectedTitle) { break }
        }
        Start-Sleep -Milliseconds 500
    }
    if (-not $rootProcess -or $rootProcess.MainWindowTitle -ne $expectedTitle) { throw 'Nie otwarto glownego okna Przystani.' }
    $runtimeDirectory = Split-Path -Parent $launchedRoot.ExecutablePath
    $archive = Join-Path $runtimeDirectory 'resources/app.asar'
    if (-not (Test-Path -LiteralPath $archive)) { throw 'Brak plikow pierwszej instancji.' }
    $archiveHash = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash
    $secondLauncher = Start-Process -FilePath $executablePath -WorkingDirectory $workspaceRoot -WindowStyle Hidden -PassThru
    if (-not $secondLauncher.WaitForExit(30000)) { throw 'Drugi launcher nie przekazal sterowania istniejacej aplikacji.' }
    if ($secondLauncher.ExitCode -ne 0) { throw "Drugi launcher zakonczyl sie bledem: $($secondLauncher.ExitCode)" }
    $rootProcess.Refresh()
    if ($rootProcess.HasExited) { throw 'Pierwsza instancja zostala przerwana.' }
    if (-not (Test-Path -LiteralPath $archive)) { throw 'Ponowne uruchomienie usunelo pliki dzialajacej aplikacji.' }
    if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $archiveHash) { throw 'Ponowne uruchomienie zmienilo pliki dzialajacej aplikacji.' }
    Write-Output "Przystan ${version}: ponowne zwykle uruchomienie przekazalo sterowanie pierwszej instancji. Pliki sa zachowane, program pozostaje otwarty."
    Write-Output "PID aplikacji: $($rootProcess.Id); PID launchera: $($firstLauncher.Id)"
} catch {
    if ($rootProcess -and -not $rootProcess.HasExited) { $rootProcess.CloseMainWindow() | Out-Null }
    throw
}
