# MAYA AI — Windows 10/11 Desktop Installation & Build Guide

MAYA AI is structured as a single unified desktop application combining the React holographic interface, Node.js Gemini Live & Computer-Use server, Playwright browser automation, safe Windows desktop actions, and an Electron desktop shell with NSIS Windows installer packaging.

> **Important Honesty Note:** In Google AI Studio's Linux cloud environment, the full-stack web application runs live on port 3000, while Windows `.exe` installer packaging must be executed on a Windows 10/11 machine (or Windows CI runner) with Node.js 22+ installed.

---

## 1. Prerequisites on Windows 10 / 11

1. Install **Node.js 22 LTS** from https://nodejs.org
2. Obtain a **Gemini API Key** from Google AI Studio and set it in `.env` at the project root:
   ```env
   GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
   PORT=3000
   ```

---

## 2. Install Dependencies & Playwright Browser

Open **PowerShell** in the project root folder and run:

```powershell
npm install
npx playwright install chromium
npm run build
```

This installs all frontend/backend packages, builds the production React bundle into `dist/`, and downloads Chromium for Playwright's headed browser automation (`MAYA_HEADED=true`).

---

## 3. Run MAYA AI Desktop App in Development Mode

```powershell
cd desktop
npm install
npm start
```

This opens the MAYA AI Electron window (`1440x900`), automatically starts the local Node.js backend on `127.0.0.1:3000`, activates desktop screen capture (`desktopCapturer`), and enables the global Emergency STOP shortcut (`Ctrl+Shift+X`).

---

## 4. Build the Windows Installer (`MAYA AI Setup.exe`)

From the `desktop/` folder, run:

```powershell
npm run dist:win
```

When `electron-builder` finishes successfully, your Windows NSIS installer will be created at:

```text
desktop/dist/MAYA AI Setup 1.0.0.exe
```

Double-click `MAYA AI Setup 1.0.0.exe` to install MAYA AI on any Windows 10/11 PC with a Start Menu entry and Desktop shortcut.

---

## 5. Safety & Privacy Guarantees

- **No hidden audio recording**: Microphone capture starts only when you click the Microphone button.
- **No password harvesting**: MAYA pauses whenever a login or CAPTCHA appears so you can sign in yourself.
- **Confirmation gates**: File deletion, renaming, overwriting, form submissions, and uploads pause for explicit approval.
- **Emergency STOP**: Click **Emergency STOP** in the top bar or press `Ctrl+Shift+X` at any time.
