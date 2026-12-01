const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const { shell } = require('electron');

// Strictly predefined, allowlisted Windows desktop applications.
// Arbitrary AI-generated shell commands are never executed.
const APPROVED_APPS = {
  chrome: {
    label: 'Google Chrome',
    command: 'cmd.exe',
    args: ['/c', 'start', '""', 'chrome'],
  },
  edge: {
    label: 'Microsoft Edge',
    command: 'cmd.exe',
    args: ['/c', 'start', '""', 'msedge'],
  },
  explorer: {
    label: 'File Explorer',
    command: 'explorer.exe',
    args: [],
  },
  notepad: {
    label: 'Notepad',
    command: 'notepad.exe',
    args: [],
  },
  vscode: {
    label: 'Visual Studio Code',
    command: 'cmd.exe',
    args: ['/c', 'start', '""', 'code'],
  },
  calculator: {
    label: 'Calculator',
    command: 'calc.exe',
    args: [],
  },
  paint: {
    label: 'Paint',
    command: 'mspaint.exe',
    args: [],
  },
  settings: {
    label: 'Windows Settings',
    command: 'cmd.exe',
    args: ['/c', 'start', '""', 'ms-settings:'],
  },
};

function launchApprovedApp(appId, workspaceDir) {
  if (appId === 'workspace') {
    const target = workspaceDir || path.resolve(process.cwd(), 'maya_workspace');
    shell.openPath(target);
    return { ok: true, message: `Opened MAYA Workspace folder: ${target}` };
  }

  const entry = APPROVED_APPS[appId];
  if (!entry) {
    return { ok: false, message: `App "${appId}" is not in the approved desktop allowlist.` };
  }

  if (process.platform !== 'win32') {
    return {
      ok: false,
      message: `Windows launcher for ${entry.label} is only active on Windows 10/11.`,
    };
  }

  const child = spawn(entry.command, entry.args, {
    detached: true,
    stdio: 'ignore',
    windowsHide: false,
  });
  child.unref();
  return { ok: true, message: `Launched ${entry.label}.` };
}

function openExternalUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return { ok: false, message: 'Invalid website URL.' };
  }
  if (!['https:', 'http:'].includes(parsed.protocol)) {
    return { ok: false, message: 'Only http/https URLs are allowed.' };
  }
  shell.openExternal(parsed.toString());
  return { ok: true, message: `Opened ${parsed.toString()} in your default laptop browser.` };
}

function triggerSafeKeyAction(action) {
  if (process.platform !== 'win32') {
    return { ok: false, message: 'Desktop key controls are only active on Windows 10/11.' };
  }
  const keyMap = {
    play_pause: 179, // VK_MEDIA_PLAY_PAUSE
    next_track: 176, // VK_MEDIA_NEXT_TRACK
    prev_track: 177, // VK_MEDIA_PREV_TRACK
    volume_up: 175, // VK_VOLUME_UP
    volume_down: 174, // VK_VOLUME_DOWN
    volume_mute: 173, // VK_VOLUME_MUTE
  };

  if (keyMap[action]) {
    const vk = keyMap[action];
    const ps = `$w = New-Object -ComObject WScript.Shell; $code = '[DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);'; $t = Add-Type -MemberDefinition $code -Name 'Kbd' -Namespace 'Win32' -PassThru; $t::keybd_event(${vk},0,0,[UIntPtr]::Zero); $t::keybd_event(${vk},0,2,[UIntPtr]::Zero)`;
    const child = spawn('powershell.exe', ['-NoProfile', '-Command', ps], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
    return { ok: true, message: `Triggered Windows media/volume control: ${action}` };
  }

  return { ok: false, message: `Action "${action}" is not in the safe key allowlist.` };
}

function switchWindow(titleHint) {
  if (process.platform !== 'win32') {
    return { ok: false, message: 'Window switching is only active on Windows 10/11.' };
  }
  const safeHint = String(titleHint || '')
    .replace(/["'`$\\;]/g, '')
    .trim()
    .slice(0, 60);
  if (!safeHint) {
    return { ok: false, message: 'Window title hint is required.' };
  }

  const psScript = `$ws = New-Object -ComObject WScript.Shell; $ws.AppActivate('${safeHint.replace(/'/g, "''")}')`;
  const child = spawn('powershell.exe', ['-NoProfile', '-Command', psScript], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();
  return { ok: true, message: `Focused window matching "${safeHint}".` };
}

async function searchApprovedFiles(approvedFolder, query) {
  if (!approvedFolder) {
    return { ok: false, files: [], message: 'Select an approved folder first.' };
  }
  const needle = String(query || '').toLowerCase();
  const matches = [];

  async function walk(dir, depth) {
    if (depth > 3 || matches.length >= 60) return;
    const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (matches.length >= 60) break;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath, depth + 1);
      } else if (!needle || entry.name.toLowerCase().includes(needle)) {
        matches.push({ name: entry.name, path: fullPath });
      }
    }
  }

  await walk(path.resolve(approvedFolder), 0);
  return { ok: true, files: matches, message: `Found ${matches.length} matching file(s).` };
}

async function organizeFiles(approvedFolder, confirmed) {
  if (!approvedFolder) {
    return { ok: false, moved: 0, message: 'Select an approved folder first.' };
  }
  if (!confirmed) {
    return {
      ok: false,
      requiresConfirmation: true,
      moved: 0,
      message: 'Explicit user confirmation is required before organizing files.',
    };
  }

  const root = path.resolve(approvedFolder);
  const buckets = {
    Images: ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'],
    Videos: ['.mp4', '.mov', '.mkv', '.webm'],
    Audio: ['.mp3', '.wav', '.m4a', '.ogg'],
    Documents: ['.pdf', '.txt', '.md', '.docx', '.xlsx', '.pptx', '.csv', '.json', '.html', '.srt'],
  };

  const entries = await fs.readdir(root, { withFileTypes: true });
  let moved = 0;

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    const targetBucket = Object.entries(buckets).find(([, exts]) => exts.includes(ext))?.[0];
    if (!targetBucket) continue;

    const destDir = path.join(root, targetBucket);
    await fs.mkdir(destDir, { recursive: true });
    const srcPath = path.join(root, entry.name);
    const destPath = path.join(destDir, entry.name);

    // Never silently overwrite existing files
    const exists = await fs
      .access(destPath)
      .then(() => true)
      .catch(() => false);
    if (exists) continue;

    await fs.rename(srcPath, destPath);
    moved += 1;
  }

  return { ok: true, moved, message: `Safely organized ${moved} file(s) into category folders.` };
}

module.exports = {
  launchApprovedApp,
  openExternalUrl,
  triggerSafeKeyAction,
  switchWindow,
  searchApprovedFiles,
  organizeFiles,
};
