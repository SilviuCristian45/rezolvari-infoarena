$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$cli = '.local/tools/node_modules/@electric-sql/pglite-socket/dist/scripts/server.js'
if (-not (Test-Path -LiteralPath $cli)) {
  throw 'Instalează motorul local conform secțiunii «Pornire pe Windows» din README.'
}
if (-not (Test-Path -LiteralPath 'node_modules/fastify')) { throw 'Rulează npm ci.' }

foreach ($port in @(15437, 3001)) {
  if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
    throw "Portul $port este ocupat."
  }
}
if (-not (Test-Path -LiteralPath 'server/.env')) {
  $jwt = node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
  [IO.File]::WriteAllLines((Join-Path (Get-Location) 'server/.env'), [string[]]@(
    'DATABASE_URL=postgresql://postgres@127.0.0.1:15437/postgres'
    'DB_SSL=false'
    "JWT_SECRET=$jwt"
    'HOST=127.0.0.1'
    'PORT=3001'
    'NODE_ENV=development'
    'ENABLE_DEMO_ACCOUNTS=true'
    'TRUST_PROXY=false'
  ))
}

$env:DATABASE_URL = 'postgresql://postgres@127.0.0.1:15437/postgres'
$env:DB_SSL = 'false'
$env:HOST = '127.0.0.1'
$env:PORT = '3001'
$env:NODE_ENV = 'development'
$env:ENABLE_DEMO_ACCOUNTS = 'true'
$env:TRUST_PROXY = 'false'
$node = (Get-Command node.exe).Source
$db = $null
$app = $null
try {
  $db = Start-Process -FilePath $node -ArgumentList @($cli,'--db=.local/postgres','--host=127.0.0.1','--port=15437','--max-connections=6') -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -RedirectStandardOutput .local/db.log -RedirectStandardError .local/db-error.log -PassThru
  Set-Content -LiteralPath .local/db.pid -Value $db.Id
  for ($attempt = 0; $attempt -lt 30; $attempt++) {
    if (Select-String -Quiet -Path .local/db.log -Pattern '127.0.0.1:15437') { break }
    if ($db.HasExited) { throw 'Baza de date s-a oprit. Consultă .local/db-error.log.' }
    Start-Sleep -Milliseconds 250
  }
  & $node server/init-db.js
  if ($LASTEXITCODE -ne 0) { throw 'Inițializarea bazei a eșuat.' }
  $app = Start-Process -FilePath $node -ArgumentList 'server/index.js' -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -RedirectStandardOutput .local/app.log -RedirectStandardError .local/app-error.log -PassThru
  Set-Content -LiteralPath .local/app.pid -Value $app.Id
  for ($attempt = 0; $attempt -lt 30; $attempt++) {
    if ($app.HasExited) { throw 'Aplicația s-a oprit. Consultă .local/app-error.log.' }
    try {
      $null = Invoke-RestMethod -Uri 'http://127.0.0.1:3001/api/problems' -TimeoutSec 2
      Write-Output 'Aplicația rulează la http://127.0.0.1:3001/'
      return
    } catch { Start-Sleep -Milliseconds 250 }
  }
  throw 'Aplicația nu răspunde pe portul 3001.'
} catch {
  foreach ($process in @($app, $db)) {
    if ($process -and -not $process.HasExited) { Stop-Process -InputObject $process }
  }
  throw
}
