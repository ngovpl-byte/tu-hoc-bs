@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================================
echo   TU DONG RENDER KHI CO THAY DOI (WATCHER -> GITHUB + TURSO -> RENDER)
echo ============================================================================
echo   - Theo doi: public/, views/, routes/, services/, db/seedCatalog.js, server.js
echo   - Tu dong:  import-catalog + sync Turso (neu doi catalog) + git push main
echo   - Nhan Ctrl+C de dung.
echo ============================================================================
echo.

node scripts\auto-deploy-watch.js --debounce 15
pause
