$ProgressPreference = 'SilentlyContinue'
$dir = "$env:TEMP\unsplash_check"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$map = @{
  "paris" = "1502602898657-3e91760cbb34"
  "tokyo" = "1540959733332-eab4deabeeaf"
  "bali" = "1537996194471-e657df975ab4"
  "rome" = "1552832230-c0197dd311b5"
  "kyoto" = "1493976040374-85c8e12f0c0e"
  "goa" = "1599661046289-e31897846e41"
}
foreach ($k in $map.Keys) {
  $id = $map[$k]
  $url = "https://images.unsplash.com/photo-$id?auto=format&fit=crop&w=400&q=60"
  $out = Join-Path $dir "$k.jpg"
  Invoke-WebRequest -Uri $url -OutFile $out -UseBasicParsing
  Write-Output "$k -> $out"
}
