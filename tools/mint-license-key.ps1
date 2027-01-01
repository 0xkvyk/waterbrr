param(
  [string]$wbSub = 'founder@contrapoise.com',
  [int]$wbDays = 365,
  [string]$wbPlan = 'CTRP-PASS'
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Core
function ConvertFrom-WbB64Url {
  param(
    [string]$wbStr
  )
  $wbS1 =
    $wbStr.Replace('-', '+')
  $wbS2 =
    $wbS1.Replace('_', '/')
  $wbMod =
    $wbS2.Length % 4
  if ($wbMod -gt 0) {
    $wbPadLen =
      4 - $wbMod
    $wbPad =
      '=' * $wbPadLen
    $wbS2 =
      $wbS2 + $wbPad
  }
  return [Convert]::FromBase64String(
    $wbS2
  )
}
function ConvertTo-WbB64Url {
  param(
    [byte[]]$wbBuf
  )
  $wbRaw =
    [Convert]::ToBase64String(
      $wbBuf
    )
  $wbT =
    $wbRaw.TrimEnd('=')
  $wbP =
    $wbT.Replace('+', '-')
  return $wbP.Replace('/', '_')
}
$wbKeyFile =
  [System.IO.Path]::Combine(
    $env:USERPROFILE,
    '.contrapoise\ctrp-root-keypair.json'
  )
$wbRaw =
  [System.IO.File]::ReadAllText(
    $wbKeyFile
  )
$wbJwkObj =
  ConvertFrom-Json -InputObject $wbRaw
$wbRawX =
  ConvertFrom-WbB64Url -wbStr $wbJwkObj.x
$wbRawY =
  ConvertFrom-WbB64Url -wbStr $wbJwkObj.y
$wbRawD =
  ConvertFrom-WbB64Url -wbStr $wbJwkObj.d
$wbBlob =
  New-Object byte[] 104
$wbHdr =
  [byte[]]@(0x45, 0x43, 0x53, 0x32, 0x20, 0x00, 0x00, 0x00)
[Array]::Copy(
  $wbHdr,
  0,
  $wbBlob,
  0,
  8
)
[Array]::Copy(
  $wbRawX,
  0,
  $wbBlob,
  8,
  32
)
[Array]::Copy(
  $wbRawY,
  0,
  $wbBlob,
  40,
  32
)
[Array]::Copy(
  $wbRawD,
  0,
  $wbBlob,
  72,
  32
)
$wbFmt =
  [System.Security.Cryptography.CngKeyBlobFormat]::EccPrivateBlob
$wbImported =
  [System.Security.Cryptography.CngKey]::Import(
    $wbBlob,
    $wbFmt
  )
$wbSigner =
  New-Object System.Security.Cryptography.ECDsaCng(
    $wbImported
  )
$wbSigner.HashAlgorithm =
  [System.Security.Cryptography.CngAlgorithm]::Sha256
$wbNow =
  [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$wbDayMs =
  [int64]86400000
$wbSpan =
  ([int64]$wbDays) * $wbDayMs
$wbExp =
  $wbNow + $wbSpan
$wbJ1 =
  '{"sub":"' + $wbSub
$wbJ2 =
  $wbJ1 + '","plan":"'
$wbJ3 =
  $wbJ2 + $wbPlan
$wbJ4 =
  $wbJ3 + '","iat":'
$wbJ5 =
  $wbJ4 + [string]$wbNow
$wbJ6 =
  $wbJ5 + ',"exp":'
$wbPayload =
  $wbJ6 + [string]$wbExp + '}'
$wbPayloadBytes =
  [System.Text.Encoding]::UTF8.GetBytes(
    $wbPayload
  )
$wbPart2 =
  ConvertTo-WbB64Url -wbBuf $wbPayloadBytes
$wbSignIn =
  'CTRP1.' + $wbPart2
$wbSignBytes =
  [System.Text.Encoding]::ASCII.GetBytes(
    $wbSignIn
  )
$wbSig =
  $wbSigner.SignData(
    $wbSignBytes
  )
$wbPart3 =
  ConvertTo-WbB64Url -wbBuf $wbSig
$wbSigner.Dispose()
$wbImported.Dispose()
$wbPrefix =
  $wbSignIn + '.'
Write-Output ($wbPrefix + $wbPart3)