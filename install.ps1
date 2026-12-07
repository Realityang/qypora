param([string]$TyporaPath = 'C:\Program Files\Typora', [switch]$Uninstall)
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$windowFile = Join-Path $TyporaPath 'resources\window.html'
if (!(Test-Path -LiteralPath $windowFile)) { throw "Cannot find $windowFile" }
$html = [IO.File]::ReadAllText($windowFile)
$start = '<!-- typora-reading-questions:start -->'
$end = '<!-- typora-reading-questions:end -->'
$pattern = '(?s)' + [regex]::Escape($start) + '.*?' + [regex]::Escape($end)
$clean = [regex]::Replace($html, $pattern, '')
if ($Uninstall) {
    [IO.File]::WriteAllText($windowFile, $clean, $utf8)
    Write-Output 'Uninstalled. Restart Typora. Your question data and exports are preserved.'
    exit
}
if (!$clean.Contains('window.reqnode') -or !$clean.Contains('id="context-menu"')) { throw 'Unsupported Typora layout; no changes made.' }
$pluginDir = Join-Path $env:APPDATA 'Typora\reading-questions\plugin'
[IO.Directory]::CreateDirectory($pluginDir) | Out-Null
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'core.js') -Destination $pluginDir -Force
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'plugin.js') -Destination $pluginDir -Force
$loader = @'
<!-- typora-reading-questions:start --><script>
window.addEventListener('load',function(){try{var r=window.reqnode;if(!r)return;var p=r('path').join(r('process').env.APPDATA,'Typora','reading-questions','plugin','plugin.js');(0,eval)(r('fs').readFileSync(p,'utf8'));}catch(e){console.error('[reading-questions]',e);}});
</script><!-- typora-reading-questions:end -->
'@
$backup = "$windowFile.reading-questions.bak"
if (!(Test-Path -LiteralPath $backup)) { Copy-Item -LiteralPath $windowFile -Destination $backup }
if (!$clean.Contains('</body>')) { throw 'Missing body end tag; no changes made.' }
[IO.File]::WriteAllText($windowFile, $clean.Replace('</body>', "$loader</body>"), $utf8)
Write-Output "Installed. Restart Typora to load. Backup: $backup"
