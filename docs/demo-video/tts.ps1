param([string]$LinesJson)
Add-Type -AssemblyName System.Speech
$lines = Get-Content -Raw -Encoding UTF8 $LinesJson | ConvertFrom-Json
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(44100, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
foreach ($l in $lines) {
    $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $s.SelectVoice('Microsoft Zira Desktop')
    $s.Rate = 0
    $s.SetOutputToWaveFile($l.path, $fmt)
    $s.Speak($l.say)
    $s.Dispose()
}
