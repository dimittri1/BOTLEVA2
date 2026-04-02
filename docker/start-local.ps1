param(
  [string]$ProjectName = "botleva-dev",
  [int]$HttpsPort = 3001,
  [int]$HttpPort = 3081,
  [string]$PublicEmbedHost = $env:BOTLEVA_PUBLIC_HOST
)

$ErrorActionPreference = "Stop"

$rootDir = Split-Path -Parent $PSScriptRoot
$generatedEnvPath = Join-Path $rootDir ".env.local.generated"
$certDir = Join-Path $rootDir "docker\\proxy\\certs\\generated\\local"
$rootCaPath = Join-Path $certDir "rootCA.crt"

function Read-EnvFile {
  param([string]$Path)

  $map = [ordered]@{}
  if (-not (Test-Path $Path)) {
    return $map
  }

  foreach ($line in Get-Content $Path) {
    if ([string]::IsNullOrWhiteSpace($line)) {
      continue
    }

    if ($line.TrimStart().StartsWith("#")) {
      continue
    }

    $parts = $line -split "=", 2
    if ($parts.Count -ne 2) {
      continue
    }

    $map[$parts[0].Trim()] = $parts[1]
  }

  return $map
}

function Get-PrimaryIPv4 {
  $ip = Get-NetIPConfiguration |
    Where-Object { $_.NetAdapter.Status -eq "Up" -and $_.IPv4Address -and $_.IPv4DefaultGateway } |
    ForEach-Object { $_.IPv4Address.IPAddress } |
    Where-Object { $_ -notmatch '^(127\.|169\.254\.|172\.22\.)' } |
    Select-Object -First 1

  if (-not $ip) {
    $ip = Get-NetIPAddress -AddressFamily IPv4 |
      Where-Object {
        $_.IPAddress -notmatch '^(127\.|169\.254\.|172\.22\.)' -and
        $_.ValidLifetime -gt 0
      } |
      Select-Object -ExpandProperty IPAddress -First 1
  }

  if (-not $ip) {
    throw "Nao foi possivel detectar o IP IPv4 principal da maquina."
  }

  return $ip
}

function Import-LocalCertificate {
  param([string]$Path)

  if (-not (Test-Path $Path)) {
    return
  }

  try {
    if (Get-Command Import-Certificate -ErrorAction SilentlyContinue) {
      Import-Certificate -FilePath $Path -CertStoreLocation "Cert:\\CurrentUser\\Root" | Out-Null
      return
    }

    & certutil -user -addstore Root $Path | Out-Null
  } catch {
    Write-Warning "Nao foi possivel importar o certificado local automaticamente: $($_.Exception.Message)"
  }
}

$baseEnvPath = if (Test-Path (Join-Path $rootDir ".env.vm")) {
  Join-Path $rootDir ".env.vm"
} else {
  Join-Path $rootDir ".env.example"
}

$hostIp = Get-PrimaryIPv4
$envMap = Read-EnvFile $baseEnvPath
$publicOriginHost = if ([string]::IsNullOrWhiteSpace($PublicEmbedHost)) { $hostIp } else { $PublicEmbedHost.Trim() }
$certHosts = @("localhost", "127.0.0.1", $hostIp)

if ($publicOriginHost -and ($certHosts -notcontains $publicOriginHost)) {
  $certHosts += $publicOriginHost
}

& node (Join-Path $rootDir "docker\\generate-certs.mjs") `
  --output-dir $certDir `
  --hosts ($certHosts -join ",")

$envMap["COMPOSE_PROJECT_NAME"] = $ProjectName
$envMap["HTTPS_PORT"] = "$HttpsPort"
$envMap["HTTP_PORT"] = "$HttpPort"
$envMap["PROXY_TLS_MODE"] = "files"
$envMap["PROXY_SERVER_NAMES"] = ($certHosts -join ",")
$envMap["TLS_CERT_FILE"] = "/certs/generated/local/server.crt"
$envMap["TLS_KEY_FILE"] = "/certs/generated/local/server.key"
$envMap["PUBLIC_APP_URL"] = "https://localhost:${HttpsPort}"
$envMap["PUBLIC_EMBED_URL"] = "https://${publicOriginHost}:${HttpsPort}"
$envMap["VITE_PUBLIC_APP_URL"] = ""

$lines = $envMap.GetEnumerator() | ForEach-Object {
  "$($_.Key)=$($_.Value)"
}

Set-Content -Path $generatedEnvPath -Value $lines -Encoding ascii

Push-Location $rootDir
try {
  & docker compose --env-file $generatedEnvPath up --build -d
  Import-LocalCertificate -Path $rootCaPath
} finally {
  Pop-Location
}

Write-Host ""
Write-Host "BotLeva local ativo."
Write-Host "Painel: https://localhost:${HttpsPort}"
Write-Host "Embed publico: https://${publicOriginHost}:${HttpsPort}"
Write-Host "Root CA: $rootCaPath"
Write-Host "Env gerado: $generatedEnvPath"
