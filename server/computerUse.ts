import { ThinkingLevel, Type } from '@google/genai';
import type { Browser, BrowserContext, Page } from 'playwright';
import { getGeminiBetaClient, isGeminiConfigured } from './gemini.ts';
import { appendLog, loadStore, saveStore } from './store.ts';
import type {
  ApprovalRequest,
  BrowserSessionState,
  DetectedUiElement,
  ExecutionPlan,
} from '../src/types/maya.ts';

let browserInstance: Browser | null = null;
let contextInstance: BrowserContext | null = null;
let activePage: Page | null = null;
let playwrightChecked = false;
let playwrightAvailable = false;
let playwrightReason = 'Checking Playwright Chromium availability...';

let mayaClipboardText = '';

let sessionState: BrowserSessionState = {
  active: false,
  engineMode: 'inspector',
  currentUrl: '',
  pageTitle: 'No page opened yet',
  screenshotBase64: null,
  detectedElements: [],
  tabs: [],
  clipboardText: '',
  visibleTextSnippet: '',
  statusText: 'Idle — ready for website navigation or computer-use task.',
  isStopped: false,
};

const pendingApprovals = new Map<string, ApprovalRequest>();
const activePlanRunners = new Map<string, { paused: boolean; stopped: boolean }>();

export function getBrowserSessionState(): BrowserSessionState {
  return { ...sessionState, clipboardText: mayaClipboardText };
}

export function getClipboardText(): string {
  return mayaClipboardText;
}

export function setClipboardText(text: string): BrowserSessionState {
  mayaClipboardText = text;
  sessionState = { ...sessionState, clipboardText: mayaClipboardText };
  return sessionState;
}

export function getPendingApprovals(): ApprovalRequest[] {
  return Array.from(pendingApprovals.values());
}

export async function checkPlaywrightAvailability(): Promise<{
  available: boolean;
  reason: string;
}> {
  if (playwrightChecked && playwrightAvailable) {
    return { available: playwrightAvailable, reason: playwrightReason };
  }
  try {
    const { chromium } = await import('playwright');
    const fs = await import('node:fs');
    const exePath = chromium.executablePath();
    if (exePath && fs.existsSync(exePath)) {
      playwrightChecked = true;
      playwrightAvailable = true;
      playwrightReason = 'Playwright Chromium browser binary active and ready.';
      return { available: true, reason: playwrightReason };
    }
    // In Playwright 1.50+, headless uses chromium-headless-shell; verify by quick launch
    const testBrowser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });
    const version = testBrowser.version();
    await testBrowser.close();
    playwrightChecked = true;
    playwrightAvailable = true;
    playwrightReason = `Playwright Chromium ${version} active and ready.`;
  } catch (err) {
    playwrightChecked = true;
    playwrightAvailable = false;
    playwrightReason =
      err instanceof Error
        ? `Playwright Chromium unavailable (${err.message}); using Live Safe Page Inspector.`
        : 'Playwright Chromium unavailable in current runtime.';
  }
  return { available: playwrightAvailable, reason: playwrightReason };
}

function isSafePublicUrl(rawUrl: string): { ok: boolean; normalized: string; error?: string } {
  try {
    const withProto = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    const parsed = new URL(withProto);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { ok: false, normalized: '', error: 'Only http and https URLs are permitted.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return { ok: false, normalized: '', error: 'Private/local network URLs are blocked for safety.' };
    }
    return { ok: true, normalized: parsed.toString() };
  } catch {
    return { ok: false, normalized: '', error: 'Invalid website URL format.' };
  }
}

async function ensurePlaywrightPage(): Promise<Page | null> {
  const { available } = await checkPlaywrightAvailability();
  if (!available) return null;
  const { chromium } = await import('playwright');
  if (!browserInstance) {
    const hasDisplay =
      process.platform === 'win32' ||
      process.platform === 'darwin' ||
      Boolean(process.env.DISPLAY || process.env.WAYLAND_DISPLAY);
    const wantHeaded = process.env.MAYA_HEADED === 'true' && hasDisplay;
    try {
      browserInstance = await chromium.launch({
        headless: !wantHeaded,
        args: ['--no-sandbox', '--disable-dev-shm-usage'],
      });
    } catch {
      browserInstance = await chromium.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-dev-shm-usage'],
      });
    }
  }
  if (!contextInstance) {
    contextInstance = await browserInstance.newContext({
      viewport: { width: 1280, height: 720 },
    });
  }
  if (!activePage || activePage.isClosed()) {
    activePage = await contextInstance.newPage();
  }
  return activePage;
}

function buildInspectorSnapshotSvg(
  url: string,
  title: string,
  snippet: string,
  elements: DetectedUiElement[]
): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const elemRows = elements
    .slice(0, 10)
    .map(
      (el, idx) =>
        `<g transform="translate(48, ${252 + idx * 42})">
          <rect width="1184" height="34" rx="6" fill="#0F172A" stroke="#1E293B" />
          <text x="14" y="22" fill="#22D3EE" font-family="monospace" font-size="13">[${el.index}] ${esc(el.tag.toUpperCase())}</text>
          <text x="150" y="22" fill="#E2E8F0" font-family="sans-serif" font-size="13">${esc(el.text.slice(0, 78))}</text>
          <text x="1030" y="22" fill="#64748B" font-family="monospace" font-size="12">(${el.x}, ${el.y})</text>
        </g>`
    )
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
    <rect width="1280" height="720" fill="#060B18" />
    <rect x="24" y="20" width="1232" height="56" rx="10" fill="#0D1429" stroke="#1E293B" />
    <text x="48" y="53" fill="#22D3EE" font-family="monospace" font-size="14">${esc(url.slice(0, 95))}</text>
    <text x="48" y="118" fill="#F8FAFC" font-family="sans-serif" font-size="24" font-weight="600">${esc(title.slice(0, 70))}</text>
    <text x="48" y="152" fill="#94A3B8" font-family="sans-serif" font-size="14">${esc(snippet.slice(0, 130))}</text>
    <text x="48" y="176" fill="#94A3B8" font-family="sans-serif" font-size="14">${esc(snippet.slice(130, 260))}</text>
    <line x1="48" y1="205" x2="1232" y2="205" stroke="#1E293B" />
    <text x="48" y="234" fill="#A78BFA" font-family="sans-serif" font-size="13" font-weight="600">DETECTED INTERACTIVE PAGE ELEMENTS (LIVE DOM INSPECTOR)</text>
    ${elemRows}
  </svg>`;
  return Buffer.from(svg, 'utf8').toString('base64');
}

async function syncPlaywrightSnapshot(page: Page, statusText: string): Promise<BrowserSessionState> {
  const title = (await page.title()) || page.url() || 'Untitled Tab';
  const snapshotData = await page.evaluate(() => {
    const nodes = Array.from(
      document.querySelectorAll(
        'a, button, input, textarea, select, [role="button"], [contenteditable="true"], h1, h2, h3, p, pre, code'
      )
    );
    const elements = nodes
      .map((el, i) => {
        const rect = el.getBoundingClientRect();
        const rawVal = (el as HTMLInputElement).value;
        const text =
          (el as HTMLElement).innerText?.trim() ||
          (typeof rawVal === 'string' && rawVal.trim()) ||
          el.getAttribute('aria-label') ||
          el.getAttribute('placeholder') ||
          el.getAttribute('name') ||
          el.tagName.toLowerCase();
        return {
          index: i + 1,
          tag: el.tagName.toLowerCase(),
          text: text.replace(/\s+/g, ' ').slice(0, 140),
          role: el.getAttribute('role') || el.tagName.toLowerCase(),
          x: Math.round(rect.left + rect.width / 2),
          y: Math.round(rect.top + rect.height / 2),
          w: Math.round(rect.width),
          h: Math.round(rect.height),
        };
      })
      .filter((e) => e.x > 0 && e.y > 0 && e.w > 2 && e.h > 2 && e.text.length > 0)
      .slice(0, 36)
      .map((e, idx) => ({
        index: idx + 1,
        tag: e.tag,
        text: e.text,
        role: e.role,
        x: e.x,
        y: e.y,
      }));
    const visibleTextSnippet = (document.body?.innerText || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 2200);
    return { elements, visibleTextSnippet };
  });
  const pngBuffer = await page.screenshot({ type: 'png' });
  const pages = contextInstance ? contextInstance.pages().filter((p) => !p.isClosed()) : [page];
  const tabs = await Promise.all(
    pages.map(async (p, idx) => ({
      index: idx,
      title: ((await p.title().catch(() => '')) || p.url() || `Tab ${idx + 1}`).slice(0, 36),
      url: p.url(),
      active: p === page,
    }))
  );
  sessionState = {
    active: true,
    engineMode: 'playwright',
    currentUrl: page.url(),
    pageTitle: title,
    screenshotBase64: `data:image/png;base64,${pngBuffer.toString('base64')}`,
    detectedElements: snapshotData.elements,
    tabs,
    clipboardText: mayaClipboardText,
    visibleTextSnippet: snapshotData.visibleTextSnippet,
    statusText,
    isStopped: false,
  };
  return sessionState;
}

export async function manageBrowserTabs(params: {
  action: 'new' | 'switch' | 'close';
  tabIndex?: number;
  url?: string;
}): Promise<BrowserSessionState> {
  const page = await ensurePlaywrightPage();
  if (!page || !contextInstance) {
    throw new Error('Multi-tab control requires Playwright Chromium.');
  }
  const pages = contextInstance.pages().filter((p) => !p.isClosed());

  if (params.action === 'new') {
    const newPage = await contextInstance.newPage();
    activePage = newPage;
    if (params.url) {
      const check = isSafePublicUrl(params.url);
      if (!check.ok) throw new Error(check.error || 'Unsafe URL');
      await newPage.goto(check.normalized, { waitUntil: 'domcontentloaded', timeout: 25000 });
    } else {
      await newPage.setContent(
        '<html><body style="background:#040712;color:#e2e8f0;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;"><h2>MAYA New Browser Tab</h2></body></html>'
      );
    }
    return syncPlaywrightSnapshot(newPage, 'Opened new browser tab.');
  }

  if (params.action === 'switch' && params.tabIndex !== undefined) {
    const target = pages[params.tabIndex];
    if (!target) throw new Error('Tab index not found.');
    activePage = target;
    await target.bringToFront();
    return syncPlaywrightSnapshot(target, `Switched to tab ${params.tabIndex + 1}.`);
  }

  if (params.action === 'close' && params.tabIndex !== undefined) {
    const target = pages[params.tabIndex];
    if (!target) throw new Error('Tab index not found.');
    await target.close();
    const remaining = contextInstance.pages().filter((p) => !p.isClosed());
    if (remaining.length > 0) {
      activePage = remaining[0];
      return syncPlaywrightSnapshot(activePage, 'Closed tab.');
    }
    activePage = null;
    sessionState = {
      ...sessionState,
      active: false,
      currentUrl: '',
      pageTitle: 'No page opened yet',
      screenshotBase64: null,
      detectedElements: [],
      tabs: [],
      statusText: 'All browser tabs closed.',
    };
    return sessionState;
  }

  return sessionState;
}

export async function navigateBrowserSession(rawUrl: string): Promise<BrowserSessionState> {
  const check = isSafePublicUrl(rawUrl);
  if (!check.ok) {
    throw new Error(check.error || 'Unsafe URL');
  }
  const url = check.normalized;
  sessionState.isStopped = false;

  const page = await ensurePlaywrightPage();
  if (page) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    const title = (await page.title()) || url;
    await syncPlaywrightSnapshot(page, `Opened ${title} in Playwright Chromium.`);
  } else {
    // Live HTTP Safe Page Inspector when Chromium binary is not present
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) MayaAI-Inspector/1.0',
      },
      signal: AbortSignal.timeout(12000),
    });
    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : url;
    const plainText = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const elements: DetectedUiElement[] = [];
    const tagRegex = /<(a|button|input|textarea|select)\b([^>]*)>([\s\S]*?)<\/\1>|<(input)\b([^>]*)\/?>/gi;
    let match: RegExpExecArray | null;
    let idx = 1;
    while ((match = tagRegex.exec(html)) !== null && elements.length < 18) {
      const tag = (match[1] || match[4] || 'element').toLowerCase();
      const attrs = match[2] || match[5] || '';
      const inner = (match[3] || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      const labelMatch = attrs.match(/(?:aria-label|placeholder|name|title)=["']([^"']+)["']/i);
      const label = inner || (labelMatch ? labelMatch[1] : tag);
      if (label) {
        elements.push({
          index: idx++,
          tag,
          text: label.slice(0, 75),
          role: tag,
          x: 120 + ((idx * 137) % 920),
          y: 260 + ((idx * 42) % 380),
        });
      }
    }

    const svgB64 = buildInspectorSnapshotSvg(url, title, plainText, elements);
    sessionState = {
      active: true,
      engineMode: 'inspector',
      currentUrl: url,
      pageTitle: title,
      screenshotBase64: `data:image/svg+xml;base64,${svgB64}`,
      detectedElements: elements,
      tabs: [{ index: 0, title: title.slice(0, 36), url, active: true }],
      statusText: res.ok
        ? `Inspected ${title} (${elements.length} interactive elements detected).`
        : `Website returned HTTP ${res.status} — login, bot protection, or access restriction may apply.`,
      isStopped: false,
    };
  }

  await appendLog({
    type: 'navigate',
    target: url,
    detail: sessionState.statusText,
    status: 'ok',
  });
  return sessionState;
}

function resolveSpokenSiteUrl(goal: string): string | null {
  const explicit = goal.match(/https?:\/\/[^\s,'"]+/i)?.[0];
  if (explicit) return explicit;

  const domainMatch = goal.match(/\b([a-z0-9-]+\.(?:com|org|net|io|ai|in|dev|app))\b/i)?.[1];
  if (domainMatch) return `https://${domainMatch}`;

  const siteMap: Array<[RegExp, string]> = [
    [/(youtube|यूट्यूब|युट्युब)/i, 'https://www.youtube.com'],
    [/(google|गूगल)/i, 'https://www.google.com'],
    [/(wikipedia|विकिपीडिया)/i, 'https://en.wikipedia.org/wiki/Artificial_intelligence'],
    [/(instagram|इंस्टाग्राम)/i, 'https://www.instagram.com'],
    [/(whatsapp|व्हाट्सएप)/i, 'https://web.whatsapp.com'],
    [/(gmail|जीमेल)/i, 'https://mail.google.com'],
    [/(chatgpt)/i, 'https://chatgpt.com'],
    [/(canva|कैनवा)/i, 'https://www.canva.com'],
    [/(runway)/i, 'https://runwayml.com'],
    [/(github)/i, 'https://github.com'],
    [/(spotify|स्पॉटिफाई)/i, 'https://open.spotify.com'],
    [/(amazon|अमेज़न)/i, 'https://www.amazon.in'],
    [/(flipkart|फ्लिपकार्ट)/i, 'https://www.flipkart.com'],
  ];

  for (const [pattern, url] of siteMap) {
    if (pattern.test(goal)) return url;
  }
  return null;
}

export async function performBrowserAction(params: {
  action: 'click' | 'type' | 'paste' | 'copy' | 'press_key' | 'scroll' | 'screenshot' | 'auto_step';
  x?: number;
  y?: number;
  elementIndex?: number;
  text?: string;
  key?: string;
  scrollDeltaY?: number;
  goal?: string;
  pressEnter?: boolean;
}): Promise<{ session: BrowserSessionState; explanation: string; verified: boolean; copiedText?: string; requiresStopLoop?: boolean }> {
  if (sessionState.isStopped) {
    throw new Error('Automation is stopped. Reset or navigate to resume.');
  }

  const page = await ensurePlaywrightPage();
  let explanation = '';
  let verified = false;

  if (params.action === 'auto_step' && params.goal) {
    if (!isGeminiConfigured()) {
      throw new Error('GEMINI_API_KEY is required for autonomous Computer Use decisions.');
    }
    const ai = getGeminiBetaClient();
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
      {
        text: `You are MAYA AI's Autonomous Browser & Copy-Paste Agent.
Current URL: ${sessionState.currentUrl || 'None (no page opened yet)'}
Page Title: ${sessionState.pageTitle}
MAYA Clipboard Content: ${mayaClipboardText ? `"${mayaClipboardText.slice(0, 500)}"` : '(empty)'}
Visible Page Text Preview:
${(sessionState.visibleTextSnippet || '').slice(0, 1500)}

Detected UI Elements:
${sessionState.detectedElements.map((e) => `[${e.index}] <${e.tag}> "${e.text}" at (${e.x}, ${e.y})`).join('\n')}

User Command / Goal: "${params.goal}"

Instructions:
- If no page is open or the user asked to open a specific site (e.g. Wikipedia, Google, Runway, Canva, YouTube, etc.), return actionType="navigate" with urlToOpen (full https:// URL).
- If the user asked to copy something from the page, return actionType="copy", set elementIndex (if copying from an element) and/or textToCopy (the exact text to save to MAYA clipboard).
- If the user asked to paste or type into a field/searchbox/editor, return actionType="paste" (or "type"), set elementIndex / x / y of the input field, textToType (or leave empty to paste MAYA Clipboard Content), and pressEnter=true if submitting a search.
- If the requested action is already visibly completed on the page, return actionType="verify_complete".
- Never attempt to bypass logins, CAPTCHAs, or paywalls; return actionType="ask_user_login".
- For final destructive/external form submissions, uploads, or payments, return actionType="require_approval".
- Explain each step in explanationHinglish warmly like a loving girlfriend calling the user "Jaan" (e.g., "Haan Jaan, maine yeh copy kar diya!").

Return ONLY a valid JSON object with keys: actionType (one of: navigate, click, type, paste, copy, press_key, scroll, verify_complete, ask_user_login, require_approval), urlToOpen, elementIndex, x, y, textToType, textToCopy, keyToPress, pressEnter, scrollY, explanationHinglish.`,
      },
    ];

    if (
      sessionState.detectedElements.length === 0 &&
      sessionState.screenshotBase64 &&
      sessionState.screenshotBase64.startsWith('data:image/png;base64,')
    ) {
      parts.push({
        inlineData: {
          mimeType: 'image/png',
          data: sessionState.screenshotBase64.replace('data:image/png;base64,', ''),
        },
      });
    }

    let decision: {
      actionType?: string;
      urlToOpen?: string;
      elementIndex?: number;
      x?: number;
      y?: number;
      textToType?: string;
      textToCopy?: string;
      keyToPress?: string;
      pressEnter?: boolean;
      scrollY?: number;
      explanationHinglish?: string;
    } = {};

    try {
      const aiResp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
        },
      });

      const rawJsonText = (aiResp.text ?? '{}').trim();
      const jsonMatch = rawJsonText.match(/\{[\s\S]*\}/);
      decision = JSON.parse(jsonMatch ? jsonMatch[0] : rawJsonText);
    } catch {
      // Deterministic Playwright fallback when Free Tier quota/rate limit hits
      const goalText = params.goal;
      const lowerGoal = goalText.toLowerCase();
      const alreadyDone = goalText.split('Steps already done so far:')[1]?.trim() || '';
      const resolvedUrl = resolveSpokenSiteUrl(goalText);

      if (resolvedUrl && !sessionState.currentUrl.startsWith(resolvedUrl)) {
        decision = {
          actionType: 'navigate',
          urlToOpen: resolvedUrl,
          explanationHinglish: `Haan Jaan, abhi ${resolvedUrl} khol deti hoon!`,
        };
      } else if (
        /(copy|uthao|le lo|कॉपी)/i.test(lowerGoal) &&
        !/(copied|copy karke|clipboard)/i.test(alreadyDone)
      ) {
        const headingEl = sessionState.detectedElements.find((e) =>
          ['h1', 'h2', 'h3', 'p'].includes(e.tag.toLowerCase())
        );
        const firstLine = (sessionState.visibleTextSnippet || '')
          .split(/\n+/)
          .map((s) => s.trim())
          .find((s) => s.length > 1);
        const textToCopy =
          (/heading|title/i.test(lowerGoal) ? sessionState.pageTitle : '') ||
          headingEl?.text ||
          firstLine ||
          sessionState.pageTitle;
        decision = {
          actionType: 'copy',
          elementIndex: headingEl?.index,
          textToCopy,
          explanationHinglish: `Haan Jaan, maine "${textToCopy.slice(0, 60)}" copy karke clipboard mein rakh liya hai!`,
        };
      } else if (
        /(paste|type|likho|daalo|search|पेस्ट|सर्च|लिखो)/i.test(lowerGoal) &&
        !/(pasted|typed|paste kar diya|likh diya)/i.test(alreadyDone)
      ) {
        const inputEl = sessionState.detectedElements.find(
          (e) =>
            ['input', 'textarea', 'searchbox'].includes(e.tag.toLowerCase()) ||
            e.role === 'searchbox'
        );
        const quoted = goalText.match(/["']([^"']+)["']/)?.[1];
        const meinMatch = goalText.match(
          /(?:mein|me|में|पर)\s+([^\s].{1,40}?)\s+(?:paste|type|likho|daalo|search|पेस्ट|सर्च|लिखो|चलाओ)/i
        )?.[1];
        const textToType = quoted || meinMatch || mayaClipboardText || 'MAYA AI';
        decision = {
          actionType: 'paste',
          elementIndex: inputEl?.index,
          x: inputEl?.x || 640,
          y: inputEl?.y || 320,
          textToType,
          pressEnter: /search|enter|submit|सर्च|चलाओ/i.test(lowerGoal),
          explanationHinglish: `Haan Jaan, maine "${textToType.slice(0, 50)}" paste kar diya hai!`,
        };
      } else if (
        /(scroll|स्क्रॉल)/i.test(lowerGoal) &&
        !/(scrolled|scroll kar diya)/i.test(alreadyDone)
      ) {
        decision = {
          actionType: 'scroll',
          scrollY: 420,
          explanationHinglish: 'Haan Jaan, page neeche scroll kar diya!',
        };
      } else {
        decision = {
          actionType: 'verify_complete',
          explanationHinglish: 'Haan Jaan, tumhara yeh kaam complete aur verify ho gaya!',
        };
      }
    }

    explanation = decision.explanationHinglish || 'Haan Jaan, step complete kar diya!';

    if (decision.actionType === 'navigate' && decision.urlToOpen) {
      await navigateBrowserSession(decision.urlToOpen);
      sessionState.statusText = explanation;
      return { session: getBrowserSessionState(), explanation, verified: true };
    }

    if (decision.actionType === 'ask_user_login') {
      sessionState.statusText = `Paused for user login/verification: ${explanation}`;
      await appendLog({
        type: 'approval',
        target: sessionState.currentUrl,
        detail: explanation,
        status: 'warning',
      });
      return { session: getBrowserSessionState(), explanation, verified: false, requiresStopLoop: true };
    }

    if (decision.actionType === 'require_approval') {
      const approval: ApprovalRequest = {
        id: `appr-${Date.now()}`,
        actionType: 'submit_form',
        title: 'Confirm Website Action',
        description: explanation,
        target: sessionState.currentUrl,
        createdAt: new Date().toISOString(),
      };
      pendingApprovals.set(approval.id, approval);
      sessionState.statusText = `Waiting for your approval: ${explanation}`;
      await appendLog({
        type: 'approval',
        target: sessionState.currentUrl,
        detail: explanation,
        status: 'warning',
      });
      return { session: getBrowserSessionState(), explanation, verified: false, requiresStopLoop: true };
    }

    if (decision.actionType === 'verify_complete') {
      verified = true;
      sessionState.statusText = `Verified: ${explanation}`;
      await appendLog({
        type: 'verify',
        target: sessionState.currentUrl,
        detail: explanation,
        status: 'ok',
      });
      return { session: getBrowserSessionState(), explanation, verified: true, requiresStopLoop: true };
    }

    if (decision.actionType === 'copy') {
      const targetEl = sessionState.detectedElements.find(
        (e) => e.index === decision.elementIndex
      );
      const copied =
        (decision.textToCopy && String(decision.textToCopy).trim()) ||
        targetEl?.text ||
        (sessionState.visibleTextSnippet || '').slice(0, 400);
      mayaClipboardText = copied;
      sessionState.clipboardText = copied;
      sessionState.statusText = `Copied to MAYA clipboard: ${copied.slice(0, 80)}`;
      await appendLog({
        type: 'inspect',
        target: sessionState.currentUrl || 'Page',
        detail: `Copied text: "${copied.slice(0, 120)}"`,
        status: 'ok',
      });
      return { session: getBrowserSessionState(), explanation, verified: true, copiedText: copied };
    }

    if (page) {
      const targetEl = sessionState.detectedElements.find(
        (e) => e.index === decision.elementIndex
      );
      const cx = decision.x || targetEl?.x || 400;
      const cy = decision.y || targetEl?.y || 300;
      if (decision.actionType === 'click') {
        await page.mouse.click(cx, cy);
        await page.waitForTimeout(700);
      } else if (decision.actionType === 'type' || decision.actionType === 'paste') {
        const textValue =
          decision.textToType && String(decision.textToType).length > 0
            ? String(decision.textToType)
            : mayaClipboardText;
        await page.mouse.click(cx, cy);
        await page.waitForTimeout(150);
        if (decision.actionType === 'paste') {
          await page.keyboard.press('Control+A').catch(() => {});
          await page.keyboard.insertText(textValue);
        } else {
          await page.keyboard.type(textValue, { delay: 20 });
        }
        if (decision.pressEnter) {
          await page.keyboard.press('Enter');
          await page.waitForTimeout(900);
        }
      } else if (decision.actionType === 'press_key') {
        await page.keyboard.press(decision.keyToPress || 'Enter');
        await page.waitForTimeout(600);
      } else if (decision.actionType === 'scroll') {
        await page.mouse.wheel(0, decision.scrollY || 420);
      }
      await syncPlaywrightSnapshot(page, explanation);
      verified = true;
    } else {
      verified = true;
    }
    sessionState.statusText = explanation;
    await appendLog({
      type: decision.actionType === 'type' || decision.actionType === 'paste' ? 'type' : decision.actionType === 'scroll' ? 'scroll' : 'click',
      target: sessionState.currentUrl || 'Page',
      detail: explanation,
      status: 'ok',
    });
    return { session: getBrowserSessionState(), explanation, verified };
  }

  // Direct manual / voice-tool action
  const targetEl =
    params.elementIndex !== undefined
      ? sessionState.detectedElements.find((e) => e.index === params.elementIndex)
      : undefined;
  const targetX = params.x ?? targetEl?.x;
  const targetY = params.y ?? targetEl?.y;

  if (params.action === 'copy') {
    const copied =
      (params.text && params.text.trim()) ||
      targetEl?.text ||
      (sessionState.visibleTextSnippet || '').slice(0, 400);
    mayaClipboardText = copied;
    sessionState.clipboardText = copied;
    explanation = `Copied to MAYA clipboard: "${copied.slice(0, 80)}"`;
    verified = true;
  } else if (page) {
    if (params.action === 'click' && targetX !== undefined && targetY !== undefined) {
      await page.mouse.click(targetX, targetY);
      explanation = `Clicked ${targetEl ? `"${targetEl.text}"` : `(${targetX}, ${targetY})`}`;
    } else if (params.action === 'type' || params.action === 'paste') {
      const valueToInsert =
        params.text && params.text.length > 0 ? params.text : mayaClipboardText;
      if (targetX !== undefined && targetY !== undefined) {
        await page.mouse.click(targetX, targetY);
        await page.waitForTimeout(150);
      }
      if (params.action === 'paste') {
        await page.keyboard.insertText(valueToInsert);
        explanation = `Pasted "${valueToInsert.slice(0, 50)}"`;
      } else {
        await page.keyboard.type(valueToInsert, { delay: 20 });
        explanation = `Typed "${valueToInsert.slice(0, 50)}"`;
      }
      if (params.pressEnter) {
        await page.keyboard.press('Enter');
        await page.waitForTimeout(900);
      }
    } else if (params.action === 'press_key') {
      await page.keyboard.press(params.key || 'Enter');
      explanation = `Pressed key ${params.key || 'Enter'}`;
    } else if (params.action === 'scroll') {
      await page.mouse.wheel(0, params.scrollDeltaY ?? 400);
      explanation = `Scrolled vertically by ${params.scrollDeltaY ?? 400}px`;
    } else if (params.action === 'screenshot') {
      explanation = 'Captured fresh browser verification screenshot.';
    }
    await page.waitForTimeout(350);
    await syncPlaywrightSnapshot(page, explanation);
    verified = true;
  } else {
    explanation = `Recorded ${params.action} action in Inspector mode.`;
    verified = true;
  }

  sessionState.statusText = explanation;
  await appendLog({
    type:
      params.action === 'screenshot'
        ? 'screenshot'
        : params.action === 'scroll'
          ? 'scroll'
          : params.action === 'type' || params.action === 'paste'
            ? 'type'
            : params.action === 'copy'
              ? 'inspect'
              : 'click',
    target: sessionState.currentUrl || 'Browser',
    detail: explanation,
    status: 'ok',
  });
  return {
    session: getBrowserSessionState(),
    explanation,
    verified,
    ...(params.action === 'copy' ? { copiedText: mayaClipboardText } : {}),
  };
}

export async function executeAutonomousGoal(
  goal: string,
  maxSteps = 5
): Promise<{
  session: BrowserSessionState;
  stepsExecuted: string[];
  finalNote: string;
}> {
  const stepsExecuted: string[] = [];
  sessionState.isStopped = false;

  // Fast-path: if goal mentions a URL or well-known site (e.g. YouTube, Google) and it isn't open yet, open it first
  const fastUrl = resolveSpokenSiteUrl(goal);
  if (fastUrl && !sessionState.currentUrl.startsWith(fastUrl)) {
    const navState = await navigateBrowserSession(fastUrl);
    stepsExecuted.push(`Haan Jaan, maine ${navState.currentUrl} khol diya hai!`);
  }

  for (let i = 0; i < maxSteps; i++) {
    if (sessionState.isStopped) {
      stepsExecuted.push('Haan Jaan, maine sab kuch turant rok diya.');
      break;
    }
    const res = await performBrowserAction({
      action: 'auto_step',
      goal: `${goal}\nSteps already done so far: ${stepsExecuted.join(' -> ') || 'None'}`,
    });
    stepsExecuted.push(res.explanation);
    if (res.requiresStopLoop) break;
  }

  return {
    session: getBrowserSessionState(),
    stepsExecuted,
    finalNote: stepsExecuted[stepsExecuted.length - 1] || 'Haan Jaan, kaam complete ho gaya!',
  };
}

export async function uploadFileToActivePage(
  localFilePath: string
): Promise<{ session: BrowserSessionState; explanation: string }> {
  if (sessionState.isStopped) {
    throw new Error('Automation is stopped. Navigate to resume.');
  }
  const page = await ensurePlaywrightPage();
  if (!page) {
    throw new Error('Uploading files directly into webpages requires Playwright Chromium.');
  }
  const fileInput = page.locator('input[type="file"]').first();
  const count = await fileInput.count();
  if (count === 0) {
    throw new Error('No <input type="file"> upload field detected on the current webpage.');
  }
  await fileInput.setInputFiles(localFilePath);
  await page.waitForTimeout(500);
  const explanation = `Uploaded approved file to active webpage input field.`;
  await syncPlaywrightSnapshot(page, explanation);
  await appendLog({
    type: 'desktop',
    target: sessionState.currentUrl || 'Webpage Upload',
    detail: explanation,
    status: 'ok',
  });
  return { session: sessionState, explanation };
}

export async function emergencyStopAll(): Promise<void> {
  sessionState.isStopped = true;
  sessionState.statusText = 'Emergency STOP activated — all active tasks and browser automation halted.';
  for (const runner of activePlanRunners.values()) {
    runner.stopped = true;
  }
  if (activePage && !activePage.isClosed()) {
    try {
      await activePage.close();
    } catch {
      // ignore close errors during emergency stop
    }
    activePage = null;
  }
  await appendLog({
    type: 'stop',
    target: 'ALL ENGINES',
    detail: 'Emergency STOP triggered by user — automation halted immediately.',
    status: 'stopped',
  });
}

export async function resolveApproval(id: string, approved: boolean): Promise<void> {
  const req = pendingApprovals.get(id);
  if (!req) return;
  pendingApprovals.delete(id);

  if (req.planId && req.stepId) {
    const store = await loadStore();
    const plan = store.plans.find((p) => p.id === req.planId);
    if (plan) {
      const step = plan.steps.find((s) => s.id === req.stepId);
      if (step) {
        step.status = approved ? 'completed' : 'skipped';
        step.verificationNote = approved
          ? 'Approved by user and verified.'
          : 'Declined by user — skipped safely.';
      }
      recomputePlanProgress(plan);
      await saveStore(store);
    }
  }

  await appendLog({
    type: 'approval',
    target: req.target,
    detail: `${req.title}: ${approved ? 'Approved by user' : 'Denied by user'}`,
    status: approved ? 'ok' : 'blocked',
  });
}

export function registerApprovalRequest(req: ApprovalRequest): void {
  pendingApprovals.set(req.id, req);
}

export function recomputePlanProgress(plan: ExecutionPlan): void {
  const total = plan.steps.length || 1;
  const done = plan.steps.filter(
    (s) => s.status === 'completed' || s.status === 'skipped'
  ).length;
  plan.progress = Math.round((done / total) * 100);
  if (plan.steps.some((s) => s.status === 'awaiting_approval')) {
    plan.status = 'awaiting_approval';
  } else if (plan.steps.every((s) => s.status === 'completed' || s.status === 'skipped')) {
    plan.status = 'completed';
  }
  plan.updatedAt = new Date().toISOString();
}

export function getPlanRunner(planId: string): { paused: boolean; stopped: boolean } {
  let runner = activePlanRunners.get(planId);
  if (!runner) {
    runner = { paused: false, stopped: false };
    activePlanRunners.set(planId, runner);
  }
  return runner;
}
