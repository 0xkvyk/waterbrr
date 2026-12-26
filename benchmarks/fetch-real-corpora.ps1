$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

if (-not (Test-Path -LiteralPath 'manifest.json')) {
  throw 'Run from waterbrr root: powershell -ExecutionPolicy Bypass -File benchmarks/fetch-real-corpora.ps1'
}

$repoRoot =
  (Get-Location).Path
$cacheDir =
  Join-Path -Path $repoRoot -ChildPath 'src/extension/bench-cache-local'
if (-not (Test-Path -LiteralPath $cacheDir)) {
  New-Item -ItemType Directory -Path $cacheDir -Force | Out-Null
}
$noBom =
  [bool]0
$utf8NoBom =
  New-Object System.Text.UTF8Encoding(
    $noBom
  )

function Fetch-Bytes {
  param(
    [string[]]$Urls,
    [string]$Label
  )
  $headers = @{
    'User-Agent' = 'waterbrr-real-bench/1.4.2'
    'Accept' = 'application/json, text/plain, */*'
  }
  $tmpDir =
    [System.IO.Path]::GetTempPath()
  $guidStr =
    [Guid]::NewGuid().ToString('N')
  $tmpName =
    'wb-dl-' +
    $guidStr +
    '.bin'
  $tmpFile =
    Join-Path -Path $tmpDir -ChildPath (
      $tmpName
    )
  try {
    $uEnum =
      $Urls.GetEnumerator()
    while ($uEnum.MoveNext()) {
      $u =
        [string]$uEnum.Current
      try {
        $reqParams = @{
          Uri =
            $u
          Headers =
            $headers
          OutFile =
            $tmpFile
          UseBasicParsing =
            [bool]1
          TimeoutSec = 60
        }
        Invoke-WebRequest @reqParams
        if (Test-Path -LiteralPath $tmpFile) {
          $rawBytes =
            [System.IO.File]::ReadAllBytes(
              $tmpFile
            )
          if ($rawBytes.Length -gt 200) {
            $shaAlg =
              [System.Security.Cryptography.SHA256]::Create()
            $hBytes =
              $shaAlg.ComputeHash(
                $rawBytes
              )
            $shaAlg.Dispose()
            $shaHex =
              [BitConverter]::ToString(
                $hBytes
              ).Replace('-', '').Substring(0, 16)
            return @{
              bytes =
                $rawBytes
              sha =
                $shaHex
            }
          }
        }
      } catch {}
    }
  } finally {
    if (Test-Path -LiteralPath $tmpFile) {
      Remove-Item -LiteralPath $tmpFile -Force
    }
  }
  throw (
    'Failed to fetch ' +
    $Label
  )
}

$nl =
  [string][char]10
$ranksPath =
  Join-Path -Path $cacheDir -ChildPath 'o200k-ranks.js'
if (-not (Test-Path -LiteralPath $ranksPath)) {
  $tik =
    Fetch-Bytes -Label 'o200k_base.tiktoken' -Urls @(
      'https://openaipublic.blob.core.windows.net/encodings/o200k_base.tiktoken'
    )
  $cr =
    [string][char]13
  $crlf =
    $cr +
    $nl
  $tikTxt =
    [System.Text.Encoding]::UTF8.GetString(
      $tik.bytes
    ).Replace(
      $crlf,
      $nl
    ).Trim()
  $cnt =
    $tikTxt.Split(
      [char]10
    ).Length
  $b64 =
    [Convert]::ToBase64String(
      [System.Text.Encoding]::UTF8.GetBytes(
        $tikTxt
      )
    )
  $rJs =
    'globalThis.__WB_O200K_META = { ranks: ' +
    [string]$cnt +
    ", sha256: '" +
    [string]$tik.sha +
    "' }" +
    $nl +
    "globalThis.__WB_O200K_TIKTOKEN_B64 = '" +
    $b64 +
    "'" +
    $nl
  [System.IO.File]::WriteAllText(
    $ranksPath,
    $rJs,
    $utf8NoBom
  )
}

$hp =
  Fetch-Bytes -Label 'HotpotQA' -Urls @(
    'https://datasets-server.huggingface.co/rows?dataset=hotpotqa%2Fhotpot_qa&config=distractor&split=validation&offset=0&length=35',
    'https://datasets-server.huggingface.co/first-rows?dataset=hotpotqa%2Fhotpot_qa&config=distractor&split=validation'
  )
$pii =
  Fetch-Bytes -Label 'AI4Privacy' -Urls @(
    'https://datasets-server.huggingface.co/rows?dataset=ai4privacy%2Fpii-masking-200k&config=default&split=train&offset=0&length=80',
    'https://datasets-server.huggingface.co/first-rows?dataset=ai4privacy%2Fpii-masking-200k&config=default&split=train'
  )
$ap =
  Fetch-Bytes -Label 'LogHub Apache' -Urls @(
    'https://raw.githubusercontent.com/logpai/loghub/master/Apache/Apache_2k.log'
  )
$ssh =
  Fetch-Bytes -Label 'LogHub OpenSSH' -Urls @(
    'https://raw.githubusercontent.com/logpai/loghub/master/OpenSSH/OpenSSH_2k.log'
  )
$lx =
  Fetch-Bytes -Label 'LogHub Linux' -Urls @(
    'https://raw.githubusercontent.com/logpai/loghub/master/Linux/Linux_2k.log'
  )
$vs =
  Fetch-Bytes -Label 'GitHub vscode issues' -Urls @(
    'https://api.github.com/repos/microsoft/vscode/issues?per_page=30&state=all'
  )
$rc =
  Fetch-Bytes -Label 'GitHub react commits' -Urls @(
    'https://api.github.com/repos/facebook/react/commits?per_page=30'
  )
$np =
  Fetch-Bytes -Label 'NPM search' -Urls @(
    'https://registry.npmjs.org/-/v1/search?text=opentelemetry&size=25'
  )

$nowUtc =
  (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
$outLines = @(
  'globalThis.__WB_REAL_PROVENANCE = {',
  (
    "  fetchedAt: '" +
    $nowUtc +
    "',"
  ),
  (
    "  hotpotSha: '" +
    [string]$hp.sha +
    "',"
  ),
  (
    "  piiSha: '" +
    [string]$pii.sha +
    "',"
  ),
  (
    "  apacheSha: '" +
    [string]$ap.sha +
    "',"
  ),
  (
    "  sshSha: '" +
    [string]$ssh.sha +
    "',"
  ),
  (
    "  linuxSha: '" +
    [string]$lx.sha +
    "',"
  ),
  (
    "  vscodeSha: '" +
    [string]$vs.sha +
    "',"
  ),
  (
    "  reactSha: '" +
    [string]$rc.sha +
    "',"
  ),
  (
    "  npmSha: '" +
    [string]$np.sha +
    "'"
  ),
  '}',
  (
    "globalThis.__WB_REAL_HOTPOT_B64 = '" +
    [Convert]::ToBase64String(
      $hp.bytes
    ) +
    "'"
  ),
  (
    "globalThis.__WB_REAL_PII_B64 = '" +
    [Convert]::ToBase64String(
      $pii.bytes
    ) +
    "'"
  ),
  (
    "globalThis.__WB_REAL_APACHE_B64 = '" +
    [Convert]::ToBase64String(
      $ap.bytes
    ) +
    "'"
  ),
  (
    "globalThis.__WB_REAL_SSH_B64 = '" +
    [Convert]::ToBase64String(
      $ssh.bytes
    ) +
    "'"
  ),
  (
    "globalThis.__WB_REAL_LINUX_B64 = '" +
    [Convert]::ToBase64String(
      $lx.bytes
    ) +
    "'"
  ),
  (
    "globalThis.__WB_REAL_VSCODE_B64 = '" +
    [Convert]::ToBase64String(
      $vs.bytes
    ) +
    "'"
  ),
  (
    "globalThis.__WB_REAL_REACT_B64 = '" +
    [Convert]::ToBase64String(
      $rc.bytes
    ) +
    "'"
  ),
  (
    "globalThis.__WB_REAL_NPM_B64 = '" +
    [Convert]::ToBase64String(
      $np.bytes
    ) +
    "'"
  ),
  ''
)

$corpText =
  [string]::Join(
    $nl,
    $outLines
  )
$corpOut =
  Join-Path -Path $cacheDir -ChildPath 'real-corpora.js'
[System.IO.File]::WriteAllText(
  $corpOut,
  $corpText,
  $utf8NoBom
)
Write-Host '[CACHED] Official o200k_base.tiktoken + 8 real public datasets ready.' -ForegroundColor Green