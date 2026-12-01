import AdmZip from 'adm-zip';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT_FILES = [
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'index.html',
  'metadata.json',
  '.env.example',
  'WINDOWS_SETUP.md',
  'server.ts',
];

const ROOT_DIRS = ['server', 'src', 'public', 'desktop', 'dist'];

const EXCLUDED_DIR_NAMES = new Set([
  'node_modules',
  '.git',
  'dist-win',
  'maya_workspace',
  'data',
]);

async function addDirectoryRecursive(
  zip: AdmZip,
  absDir: string,
  zipPrefix: string
): Promise<void> {
  let entries;
  try {
    entries = await fs.readdir(absDir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (EXCLUDED_DIR_NAMES.has(entry.name)) continue;
    const absPath = path.join(absDir, entry.name);
    const relZipPath = path.posix.join(zipPrefix, entry.name);

    if (entry.isDirectory()) {
      await addDirectoryRecursive(zip, absPath, relZipPath);
    } else if (entry.isFile()) {
      const data = await fs.readFile(absPath);
      zip.addFile(relZipPath, data);
    }
  }
}

function buildLaunchBat(): string {
  return [
    '@echo off',
    'title MAYA AI - Starting...',
    'cd /d "%~dp0"',
    'if not exist ".env" (',
    '  if exist ".env.example" copy /y ".env.example" ".env" >nul',
    ')',
    'if exist "desktop\\node_modules\\.bin\\electron.cmd" (',
    '  cd /d "%~dp0desktop"',
    '  call node_modules\\.bin\\electron.cmd .',
    '  exit /b %ERRORLEVEL%',
    ')',
    'start "" "http://127.0.0.1:3000"',
    'if exist "dist\\index.html" (',
    '  set NODE_ENV=production',
    ')',
    'call npx tsx server.ts',
    '',
  ].join('\r\n');
}

function buildLaunchVbs(): string {
  return [
    'Set WshShell = CreateObject("WScript.Shell")',
    'strPath = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)',
    'WshShell.CurrentDirectory = strPath',
    'WshShell.Run """" & strPath & "\\Launch-MAYA-AI.bat""", 0, False',
    '',
  ].join('\r\n');
}

function buildInstallBat(): string {
  return [
    '@echo off',
    'setlocal EnableExtensions',
    'title MAYA AI - Windows Laptop Setup',
    'color 0B',
    'cd /d "%~dp0"',
    'echo.',
    'echo  =========================================================',
    'echo     MAYA AI - Autonomous Personal Desktop AI Installer',
    'echo  =========================================================',
    'echo.',
    'where node >nul 2>&1',
    'if %ERRORLEVEL% NEQ 0 (',
    '  echo [1/5] Node.js not found. Installing Node.js LTS via winget...',
    '  where winget >nul 2>&1',
    '  if %ERRORLEVEL% EQU 0 (',
    '    winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements',
    '    for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "[Environment]::GetEnvironmentVariable(\'Path\',\'Machine\') + \';\' + [Environment]::GetEnvironmentVariable(\'Path\',\'User\')"`) do set "PATH=%%P"',
    '  ) else (',
    '    echo Please install Node.js LTS from https://nodejs.org and re-run INSTALL-MAYA-AI.bat.',
    '    start "" "https://nodejs.org"',
    '    pause',
    '    exit /b 1',
    '  )',
    ') else (',
    '  echo [1/5] Node.js detected.',
    ')',
    '',
    'if not exist ".env" (',
    '  if exist ".env.example" copy /y ".env.example" ".env" >nul',
    ')',
    'findstr /c:"MY_GEMINI_API_KEY" ".env" >nul 2>&1',
    'if %ERRORLEVEL% EQU 0 (',
    '  echo.',
    '  echo [Optional] Paste your free Google AI Studio GEMINI_API_KEY ^(or press Enter to skip^):',
    '  set "USER_GKEY="',
    '  set /p "USER_GKEY=GEMINI_API_KEY: "',
    '  if not "%USER_GKEY%"=="" (',
    '    powershell -NoProfile -Command "$c = Get-Content \'.env\' -Raw; $c = $c -replace \'MY_GEMINI_API_KEY\', $env:USER_GKEY; Set-Content \'.env\' $c -Encoding UTF8"',
    '    echo Saved API key to .env!',
    '  )',
    ')',
    'echo.',
    'echo [2/5] Installing MAYA AI core engine packages...',
    'call npm install --no-audit --no-fund',
    'if %ERRORLEVEL% NEQ 0 (',
    '  echo Failed during npm install. Check internet connection and retry.',
    '  pause',
    '  exit /b 1',
    ')',
    '',
    'if not exist "dist\\index.html" (',
    '  echo Building MAYA AI frontend...',
    '  call npm run build',
    ')',
    '',
    'echo.',
    'echo [3/5] Installing Chromium browser automation engine...',
    'call npx playwright install chromium',
    '',
    'echo.',
    'echo [4/5] Installing Windows Desktop Electron shell...',
    'pushd desktop',
    'call npm install --no-audit --no-fund',
    'popd',
    '',
    'echo.',
    'echo [5/5] Creating Desktop and Start Menu shortcuts...',
    'set "MAYA_DIR=%cd%"',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $desk = [Environment]::GetFolderPath(\'Desktop\'); $s1 = $ws.CreateShortcut((Join-Path $desk \'MAYA AI.lnk\')); $s1.TargetPath = \'wscript.exe\'; $s1.Arguments = \'\"\' + $env:MAYA_DIR + \'\\Launch-MAYA-AI.vbs\"\'; $s1.WorkingDirectory = $env:MAYA_DIR; $s1.Description = \'MAYA AI Personal Desktop Assistant\'; $s1.Save(); $sm = Join-Path $env:APPDATA \'Microsoft\\Windows\\Start Menu\\Programs\'; $s2 = $ws.CreateShortcut((Join-Path $sm \'MAYA AI.lnk\')); $s2.TargetPath = \'wscript.exe\'; $s2.Arguments = \'\"\' + $env:MAYA_DIR + \'\\Launch-MAYA-AI.vbs\"\'; $s2.WorkingDirectory = $env:MAYA_DIR; $s2.Save()"',
    '',
    'echo.',
    'echo  =========================================================',
    'echo    MAYA AI Installed! Shortcut added to your Desktop.',
    'echo    Tip: Add GEMINI_API_KEY inside .env if needed.',
    'echo  =========================================================',
    'echo.',
    'wscript.exe "%~dp0Launch-MAYA-AI.vbs"',
    'exit /b 0',
    '',
  ].join('\r\n');
}

export async function buildMayaBundleZipBuffer(): Promise<Buffer> {
  const rootDir = process.cwd();
  const zip = new AdmZip();

  for (const fileName of ROOT_FILES) {
    const absPath = path.join(rootDir, fileName);
    try {
      const content = await fs.readFile(absPath);
      zip.addFile(fileName, content);
    } catch {
      // skip missing optional files
    }
  }

  for (const dirName of ROOT_DIRS) {
    const absDir = path.join(rootDir, dirName);
    await addDirectoryRecursive(zip, absDir, dirName);
  }

  zip.addFile('Launch-MAYA-AI.bat', Buffer.from(buildLaunchBat(), 'utf8'));
  zip.addFile('Launch-MAYA-AI.vbs', Buffer.from(buildLaunchVbs(), 'utf8'));
  zip.addFile('INSTALL-MAYA-AI.bat', Buffer.from(buildInstallBat(), 'utf8'));

  return zip.toBuffer();
}

export async function buildSelfExtractingWindowsInstaller(): Promise<string> {
  const zipBuffer = await buildMayaBundleZipBuffer();
  const base64Zip = zipBuffer.toString('base64');
  const wrappedLines = base64Zip.match(/.{1,120}/g)?.join('\r\n') || base64Zip;

  const headerScript = [
    '@echo off',
    'setlocal EnableExtensions',
    'title MAYA AI - One-Click All-in-One Laptop Installer',
    'color 0B',
    'echo.',
    'echo  ==============================================================',
    'echo     MAYA AI - All-in-One Windows Laptop Installer',
    'echo     Installing directly into %%LOCALAPPDATA%%\\MAYA-AI ...',
    'echo  ==============================================================',
    'echo.',
    'set "MAYA_SELF=%~f0"',
    'set "MAYA_ZIP=%TEMP%\\maya-ai-bundle-%RANDOM%.zip"',
    'set "MAYA_DIR=%LOCALAPPDATA%\\MAYA-AI"',
    '',
    'echo [1/2] Unpacking embedded MAYA AI bundle from this single file...',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "' +
      '$raw = [System.IO.File]::ReadAllText($env:MAYA_SELF); ' +
      '$marker = \':: ===MAYA_PAYLOAD_\' + \'BEGIN===\'; ' +
      '$idx = $raw.LastIndexOf($marker); ' +
      'if ($idx -lt 0) { throw \'Embedded payload missing.\' }; ' +
      '$b64 = ($raw.Substring($idx + $marker.Length)) -replace \'\\s+\', \'\'; ' +
      '$bytes = [System.Convert]::FromBase64String($b64); ' +
      '[System.IO.File]::WriteAllBytes($env:MAYA_ZIP, $bytes); ' +
      'if (!(Test-Path $env:MAYA_DIR)) { New-Item -ItemType Directory -Path $env:MAYA_DIR -Force | Out-Null }; ' +
      'Expand-Archive -Path $env:MAYA_ZIP -DestinationPath $env:MAYA_DIR -Force; ' +
      'Remove-Item $env:MAYA_ZIP -Force -ErrorAction SilentlyContinue"',
    'if %ERRORLEVEL% NEQ 0 (',
    '  echo Extraction failed! Please verify PowerShell is enabled on Windows.',
    '  pause',
    '  exit /b 1',
    ')',
    '',
    'echo [2/2] Running automated MAYA AI Laptop Setup...',
    'call "%MAYA_DIR%\\INSTALL-MAYA-AI.bat"',
    'exit /b %ERRORLEVEL%',
    '',
    ':: ===MAYA_PAYLOAD_BEGIN===',
  ].join('\r\n');

  return `${headerScript}\r\n${wrappedLines}\r\n`;
}
