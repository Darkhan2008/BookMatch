param(
  [Parameter(Mandatory = $true)]
  [string]$ConfigDirectory
)

$ErrorActionPreference = "Stop"
$serviceName = "postgresql-x64-17"
$postgresRoot = "C:\Program Files\PostgreSQL\17"
$postgresBin = Join-Path $postgresRoot "bin"
$dataDirectory = Join-Path $postgresRoot "data"
$hbaPath = Join-Path $dataDirectory "pg_hba.conf"
$configPath = Join-Path $dataDirectory "postgresql.conf"
$psqlPath = Join-Path $postgresBin "psql.exe"
$utf8WithoutBom = New-Object -TypeName System.Text.UTF8Encoding -ArgumentList $false
New-Item -ItemType Directory -Force -Path $ConfigDirectory | Out-Null
$envPath = Join-Path $ConfigDirectory "server.env"
$errorPath = Join-Path $ConfigDirectory "setup-error.log"

function Stop-LocalSetup([string]$Message) {
  [System.IO.File]::WriteAllText($errorPath, $Message, $utf8WithoutBom)
  throw $Message
}

$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object -TypeName Security.Principal.WindowsPrincipal -ArgumentList $identity
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Stop-LocalSetup "The setup process did not receive administrator privileges."
}
if (-not (Test-Path -LiteralPath $hbaPath) -or -not (Test-Path -LiteralPath $psqlPath)) {
  Stop-LocalSetup "PostgreSQL 17 configuration or client executable was not found."
}
if (Test-Path -LiteralPath $envPath) {
  Stop-LocalSetup "Configuration already exists at the target path; refusing to overwrite it."
}
if ((Get-Service -Name $serviceName).Status -ne "Running") {
  Stop-LocalSetup "The PostgreSQL service is not running."
}

$backupDirectory = Join-Path $ConfigDirectory "postgres-config-backup"
New-Item -ItemType Directory -Force -Path $backupDirectory | Out-Null
$backupSuffix = Get-Date -Format "yyyyMMdd-HHmmss"
$hbaBackup = Join-Path $backupDirectory "pg_hba-$backupSuffix.conf"
$configBackup = Join-Path $backupDirectory "postgresql-$backupSuffix.conf"
Copy-Item -LiteralPath $hbaPath -Destination $hbaBackup
Copy-Item -LiteralPath $configPath -Destination $configBackup

$originalHba = [System.IO.File]::ReadAllText($hbaPath)
$originalConfig = [System.IO.File]::ReadAllText($configPath)
$trustRule = "host postgres postgres 127.0.0.1/32 trust"
$trustWasAdded = $false

try {
  $listenPattern = "(?m)^\s*#?\s*listen_addresses\s*=.*$"
  if ([regex]::IsMatch($originalConfig, $listenPattern)) {
    $listenRegex = New-Object -TypeName System.Text.RegularExpressions.Regex -ArgumentList $listenPattern
    $localConfig = $listenRegex.Replace(
      $originalConfig,
      "listen_addresses = 'localhost'",
      1
    )
  } else {
    $localConfig = $originalConfig.TrimEnd() + "`r`nlisten_addresses = 'localhost'`r`n"
  }
  [System.IO.File]::WriteAllText($configPath, $localConfig, $utf8WithoutBom)

  $trustWasAdded = $true
  [System.IO.File]::WriteAllText(
    $hbaPath,
    $trustRule + "`r`n" + $originalHba,
    $utf8WithoutBom
  )
  Restart-Service -Name $serviceName -Force
  (Get-Service -Name $serviceName).WaitForStatus("Running", [TimeSpan]::FromSeconds(30))

  $randomBytes = New-Object byte[] 32
  $randomGenerator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  try {
    $randomGenerator.GetBytes($randomBytes)
    $applicationPassword = [System.BitConverter]::ToString($randomBytes).Replace("-", "").ToLowerInvariant()
  } finally {
    $randomGenerator.Dispose()
    [Array]::Clear($randomBytes, 0, $randomBytes.Length)
  }

  $sql = @"
DO `$bookmatch_setup`$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bookmatch_app')
    OR EXISTS (SELECT 1 FROM pg_database WHERE datname = 'bookmatch') THEN
    RAISE EXCEPTION 'BookMatch role or database already exists; refusing to overwrite';
  END IF;
END
`$bookmatch_setup`$;
CREATE ROLE bookmatch_app LOGIN PASSWORD '$applicationPassword';
CREATE DATABASE bookmatch OWNER bookmatch_app;
"@

  $startInfo = New-Object System.Diagnostics.ProcessStartInfo
  $startInfo.FileName = $psqlPath
  $startInfo.Arguments = "-X -q -w -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 5432 -U postgres -d postgres"
  $startInfo.UseShellExecute = $false
  $startInfo.RedirectStandardInput = $true
  $startInfo.RedirectStandardOutput = $true
  $startInfo.RedirectStandardError = $true
  $startInfo.CreateNoWindow = $true
  $process = New-Object System.Diagnostics.Process
  $process.StartInfo = $startInfo
  [void]$process.Start()
  $process.StandardInput.WriteLine($sql)
  $process.StandardInput.Close()
  $standardOutput = $process.StandardOutput.ReadToEnd()
  $standardError = $process.StandardError.ReadToEnd()
  $process.WaitForExit()
  if ($process.ExitCode -ne 0) {
    throw "Could not create the BookMatch database: $standardError $standardOutput"
  }

  $connectionString = "DATABASE_URL=`"postgresql://bookmatch_app:$applicationPassword@localhost:5432/bookmatch?schema=public`"`r`n"
  [System.IO.Directory]::CreateDirectory($ConfigDirectory) | Out-Null
  [System.IO.File]::WriteAllText($envPath, $connectionString, $utf8WithoutBom)
  Remove-Variable applicationPassword
  Remove-Item -LiteralPath $errorPath -Force -ErrorAction SilentlyContinue
} catch {
  [System.IO.File]::WriteAllText($errorPath, $_.Exception.Message, $utf8WithoutBom)
  throw
} finally {
  if ($trustWasAdded) {
    [System.IO.File]::WriteAllText($hbaPath, $originalHba, $utf8WithoutBom)
    Restart-Service -Name $serviceName -Force
    (Get-Service -Name $serviceName).WaitForStatus("Running", [TimeSpan]::FromSeconds(30))
  }
}

Write-Output "Local PostgreSQL is restricted to localhost."
Write-Output "BookMatch database and app role are ready."
Write-Output "Private connection settings saved outside the project folder."
