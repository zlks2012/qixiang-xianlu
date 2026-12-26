# 用 Windows 自带 OCR 引擎提取截图文字（支持中文），用于定位界面问题
import base64
import os
import subprocess
import sys
import tempfile

IMG = sys.argv[1] if len(sys.argv) > 1 else r'C:\Users\Administrator\.workbuddy-ai\clipboard-images\clipboard-2026-12-26T12-45-45-389Z-3a48206c.png'

# 读取图片为 base64，避免 PowerShell 脚本里出现非 ASCII 路径
with open(IMG, 'rb') as f:
    b64 = base64.b64encode(f.read()).decode('ascii')

# 在脚本临时目录写入图片（ASCII 路径）
tmpdir = tempfile.mkdtemp(prefix='qxocr-')
tmpimg = os.path.join(tmpdir, 'shot.png')
with open(tmpimg, 'wb') as f:
    f.write(base64.b64decode(b64))

ps = r'''
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Foundation, ContentType = WindowsRuntime]

function Await($WinRtTask, $ResultType) {
  $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
  })[0]
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  $netTask.Result
}

$path = "IMGPATH"
$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($path)) ([Windows.Storage.StorageFile])
$stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])

$langs = [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages | ForEach-Object { $_.LanguageTag }
$tag = if ($langs -contains 'zh-Hans-CN') { 'zh-Hans-CN' } elseif ($langs -contains 'zh-Hans') { 'zh-Hans' } elseif ($langs -contains 'en-US') { 'en-US' } else { $langs[0] }
$lang = New-Object Windows.Globalization.Language $tag
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang)
if (-not $engine) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
if (-not $engine) { Write-Output 'NO_ENGINE'; exit 1 }
$result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
Write-Output 'LANG:' $tag
foreach ($line in $result.Lines) {
  $t = ($line.Words | ForEach-Object { $_.Text }) -join ''
  if ($t.Trim()) {
    $w = $line.Words | Select-Object -First 1
    $x = [int]($w.BoundingRect.X)
    $y = [int]($w.BoundingRect.Y)
    Write-Output ("[{0},{1}] {2}" -f $x, $y, $t)
  }
}
'''

ps = ps.replace('IMGPATH', tmpimg.replace('\\', '\\'))
script = os.path.join(tmpdir, 'ocr.ps1')
with open(script, 'w', encoding='utf-8-sig') as f:
    f.write(ps)

r = subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script],
                   capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120)
print(r.stdout)
if r.stderr.strip():
    print('STDERR:', r.stderr.strip()[:600], file=sys.stderr)
