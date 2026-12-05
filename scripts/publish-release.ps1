param(
  [ValidateSet("patch", "minor", "major")]
  [string]$Bump = "patch"
)

$ErrorActionPreference = "Stop"

Write-Host "🌿 마음숲 새 버전 자동 배포를 시작합니다 ($Bump)..." -ForegroundColor Green

# 1. Bump package.json version & create git commit + tag
npm version $Bump -m "chore(release): v%s"

$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
$tag = "v$version"

# 2. Build Windows installer + portable + latest.yml
Write-Host "📦 Windows 설치파일(v$version)을 빌드합니다..." -ForegroundColor Cyan
npm run dist:win

# 3. Push commit and tag to GitHub
Write-Host "🚀 GitHub에 소스코드와 태그($tag)를 푸시합니다..." -ForegroundColor Cyan
git push origin main --follow-tags

# 4. Publish GitHub Release with auto-updater artifacts
Write-Host "🎉 GitHub Releases에 설치파일 및 자동 업데이트 메타데이터(latest.yml)를 업로드합니다..." -ForegroundColor Cyan
gh release create $tag `
  "release/MaumForest-Setup-$version.exe" `
  "release/MaumForest-Setup-$version.exe.blockmap" `
  "release/MaumForest-Portable-$version.exe" `
  "release/latest.yml" `
  --title "마음숲 가계도·생태도 $tag" `
  --notes "마음숲 사례관리 가계도·생태도 $tag 업데이트입니다. 기존 설치 프로그램에서 자동으로 업데이트됩니다."

Write-Host "✅ $tag 배포 완료! 설치된 프로그램에서 다음 실행 시 자동 업데이트됩니다." -ForegroundColor Green
