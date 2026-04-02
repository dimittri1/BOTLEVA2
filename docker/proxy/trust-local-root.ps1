$certPath = Join-Path $PSScriptRoot "..\\..\\docker-data\\caddy\\caddy\\pki\\authorities\\local\\root.crt"
$resolvedPath = [System.IO.Path]::GetFullPath($certPath)

if (-not (Test-Path $resolvedPath)) {
  Write-Error "Certificado local do Caddy não encontrado em $resolvedPath. Suba o docker compose primeiro."
  exit 1
}

certutil -user -addstore Root $resolvedPath | Out-Null
Write-Host "Certificado local do Caddy importado em Root do utilizador atual"
Write-Host "Agora podes abrir https://localhost:3000 sem aviso no browser desta máquina."
