@echo off
chcp 65001 >nul
REM ============================================================
REM  Publica NUBIS en GitHub Pages:  https://pandameteo-gt.github.io/nubis/
REM  Requiere Git y GitHub CLI (gh) con sesion iniciada (gh auth login).
REM  Se puede volver a ejecutar las veces que haga falta.
REM ============================================================
cd /d "%~dp0"
where git >nul 2>nul || (echo No se encontro Git. Instalalo con: winget install --id Git.Git -e & pause & exit /b 1)
where gh >nul 2>nul || (echo No se encontro GitHub CLI. Instalalo con: winget install --id GitHub.cli -e & pause & exit /b 1)

gh auth status >nul 2>nul || (echo Primero inicia sesion en GitHub: & gh auth login || (pause & exit /b 1))

git rev-parse --git-dir >nul 2>nul || git init -b main

REM identidad para firmar los cambios (solo en este repositorio)
git config user.name >nul 2>nul || git config user.name "pandameteo-gt"
git config user.email >nul 2>nul || git config user.email "pandameteo-gt@users.noreply.github.com"
git config core.autocrlf false

git add -A
git commit -m "Publicar NUBIS" >nul 2>nul
git rev-parse HEAD >nul 2>nul || (echo No se pudo crear el commit. & pause & exit /b 1)
git branch -M main

git remote get-url origin >nul 2>nul
if errorlevel 1 (
  echo Creando el repositorio pandameteo-gt/nubis ...
  gh repo view pandameteo-gt/nubis >nul 2>nul
  if errorlevel 1 (
    gh repo create pandameteo-gt/nubis --public --source . --remote origin --description "NUBIS - Juega con Nubis, la nube del INSIVUMEH (3D interactivo)" || (pause & exit /b 1)
  ) else (
    git remote add origin https://github.com/pandameteo-gt/nubis.git
  )
)

echo Subiendo archivos ...
git push -u origin main || (echo Error al subir. Copia el mensaje de arriba. & pause & exit /b 1)

echo Activando GitHub Pages ...
gh api -X POST repos/pandameteo-gt/nubis/pages -f "source[branch]=main" -f "source[path]=/" >nul 2>nul
gh api repos/pandameteo-gt/nubis/pages --jq ".html_url" 2>nul

echo.
echo Listo. En 1 o 2 minutos estara en:
echo    https://pandameteo-gt.github.io/nubis/
start "" "https://pandameteo-gt.github.io/nubis/"
pause
