$ErrorActionPreference = "Stop"

$files = @(
  "src\controllers\donor-hospital.controller.ts",
  "src\controllers\inter-hospital-zkp.controller.ts",
  "src\controllers\recipient-hospital.controller.ts",
  "src\controllers\zkp-patient-doctor.controller.ts",
  "src\routes\admin.ts",
  "src\routes\admin\emergency.ts",
  "src\routes\admin\hospitals.ts",
  "src\routes\admin\reports.ts",
  "src\routes\doctor.ts",
  "src\routes\zkpHospitalRoutes.ts"
)

$baseDir = "C:\Users\devul\Desktop\Projects\Major project\Organ\backend"

foreach ($file in $files) {
  $path = Join-Path $baseDir $file
  if (Test-Path $path) {
    Write-Host "Processing: $file" -ForegroundColor Cyan
    $content = Get-Content $path -Raw
    
    $content = $content -replace '(?m)^(\s+)(res\.json\([^\)]+\);)(\s+\}\s+catch)', '$1return $2$3'
    $content = $content -replace '(?m)^(\s+)(res\.status\([^\)]+\)\.json\([^\)]+\);)(\s+\}\s+catch)', '$1return $2$3'
    
    Set-Content $path $content -NoNewline
    Write-Host "Fixed: $file" -ForegroundColor Green
  } else {
    Write-Host "Not found: $file" -ForegroundColor Yellow
  }
}

Write-Host "`nAll files processed!" -ForegroundColor Green
