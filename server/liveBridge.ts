import type { Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import {
  Behavior,
  FunctionResponseScheduling,
  Modality,
  ThinkingLevel,
  type FunctionDeclaration,
  type LiveServerMessage,
  Type,
} from '@google/genai';
import { buildMayaSystemInstruction, getGeminiBetaClient, isGeminiConfigured } from './gemini.ts';
import { appendLog, loadStore } from './store.ts';
import {
  emergencyStopAll,
  executeAutonomousGoal,
  getBrowserSessionState,
  manageBrowserTabs,
  navigateBrowserSession,
  performBrowserAction,
} from './computerUse.ts';
import type { FemaleVoiceName, LanguageMode } from '../src/types/maya.ts';

interface LiveConfigMessage {
  type: 'init' | 'audio' | 'text' | 'video' | 'interrupt' | 'close';
  language?: LanguageMode;
  voice?: FemaleVoiceName;
  extendedThinking?: boolean;
  data?: string;
  text?: string;
}

const LIVE_TOOLS: FunctionDeclaration[] = [
  {
    name: 'openWebsite',
    description:
      'Opens any public website URL in MAYA browser so the user can watch MAYA control it.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: { type: Type.STRING, description: 'Full website URL or domain to open.' },
      },
      required: ['url'],
    },
  },
  {
    name: 'browserClick',
    description:
      'Clicks an element by its elementIndex or (x, y) coordinates on the currently open webpage.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        elementIndex: { type: Type.INTEGER },
        x: { type: Type.INTEGER },
        y: { type: Type.INTEGER },
      },
    },
  },
  {
    name: 'browserCopyFromPage',
    description:
      'Copies text from the active webpage (elementIndex or explicit text) into MAYA clipboard so it can be pasted anywhere next.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        elementIndex: { type: Type.INTEGER },
        textToCopy: { type: Type.STRING },
      },
    },
  },
  {
    name: 'browserTypeOrPaste',
    description:
      'Types or pastes text (or MAYA clipboard content when useClipboard=true) into an input field on the active webpage.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        text: { type: Type.STRING, description: 'Text to type or paste.' },
        useClipboard: { type: Type.BOOLEAN, description: 'If true, pastes what MAYA copied earlier.' },
        elementIndex: { type: Type.INTEGER },
        x: { type: Type.INTEGER },
        y: { type: Type.INTEGER },
        pressEnter: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: 'browserScroll',
    description: 'Scrolls the active webpage up or down.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        deltaY: { type: Type.INTEGER, description: 'Positive to scroll down, negative to scroll up.' },
      },
    },
  },
  {
    name: 'manageBrowserTabs',
    description: 'Opens a new tab, switches between open tabs, or closes a tab.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, description: 'One of: new, switch, close' },
        tabIndex: { type: Type.INTEGER },
        url: { type: Type.STRING },
      },
      required: ['action'],
    },
  },
  {
    name: 'runAutonomousWebTask',
    description:
      'Executes a multi-step spoken automation instruction automatically (e.g. "open website, copy summary, go to another site and paste it"). Always call this when user tells MAYA to perform a sequence of copy/paste/click/navigation steps.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        goal: { type: Type.STRING, description: 'Full user automation goal in Hinglish/English.' },
      },
      required: ['goal'],
    },
  },
  {
    name: 'createTaskPlan',
    description:
      'Creates a visible multi-step execution plan in the Smart Task Planner for any complex user command.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        goal: { type: Type.STRING, description: 'The user goal to plan.' },
      },
      required: ['goal'],
    },
  },
  {
    name: 'stopAllAutomation',
    description:
      'Immediately stops all running browser and desktop automation when the user says Stop everything.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: { type: Type.STRING },
      },
    },
  },
];

export function attachLiveWebSocketServer(httpServer: HttpServer): void {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/live' });

  wss.on('connection', (clientWs: WebSocket) => {
    let liveSession: Awaited<ReturnType<ReturnType<typeof getGeminiBetaClient>['live']['connect']>> | null = null;
    let isClosing = false;

    const safeSend = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    clientWs.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as LiveConfigMessage;

        if (msg.type === 'init') {
          if (!isGeminiConfigured()) {
            safeSend({
              type: 'error',
              message: 'GEMINI_API_KEY is missing. Configure it in Settings > Secrets.',
            });
            return;
          }

          const store = await loadStore();
          const language = msg.language || store.memory.preferredLanguage;
          const voice = msg.voice || store.memory.preferredVoice;
          const useThinking = Boolean(msg.extendedThinking);
          const ai = getGeminiBetaClient();

          const model = useThinking ? 'gemini-3.8-live-extended-thinking' : 'gemini-3.8-live';

          const liveSystemInstruction = `${buildMayaSystemInstruction(language, store.memory.customNotes)}

ACTION EXECUTION PRIORITY:
- Whenever the user tells you to open a website, click something, copy text, paste text, scroll, switch tabs, or automate a task ("yahan jaake paste karo", "yahan se copy karo", "yeh site kholo"), IMMEDIATELY invoke your browser automation tools (openWebsite, browserCopyFromPage, browserTypeOrPaste, browserClick, manageBrowserTabs, or runAutonomousWebTask) while giving a short friendly Hinglish update! Do not just talk — actually run the tool.`;

          const config: Record<string, unknown> = {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: voice },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: liveSystemInstruction,
          };

          if (useThinking) {
            config.thinkingConfig = { thinkingLevel: ThinkingLevel.MEDIUM };
            config.tools = [{ functionDeclarations: LIVE_TOOLS }];
          } else {
            config.tools = [
              {
                functionDeclarations: LIVE_TOOLS.map(({ behavior: _b, ...rest }) => rest),
              },
            ];
          }

          liveSession = await ai.live.connect({
            model,
            config,
            callbacks: {
              onopen: () => {
                safeSend({ type: 'ready', model, voice, language });
              },
              onmessage: async (message: LiveServerMessage) => {
                const sc = message.serverContent;
                if (sc?.inputTranscription?.text) {
                  safeSend({ type: 'inputTranscript', text: sc.inputTranscription.text });
                }
                if (sc?.outputTranscription?.text) {
                  safeSend({ type: 'outputTranscript', text: sc.outputTranscription.text });
                }
                for (const part of sc?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    safeSend({ type: 'audio', data: part.inlineData.data });
                  }
                }
                if (sc?.interrupted) {
                  safeSend({ type: 'interrupted' });
                }
                if (sc?.turnComplete) {
                  safeSend({ type: 'turnComplete' });
                }
                if (sc?.interactionStatus) {
                  safeSend({ type: 'interactionStatus', status: sc.interactionStatus });
                }

                for (const call of message.toolCall?.functionCalls ?? []) {
                  let resultObj: Record<string, unknown> = { ok: true };
                  const args = (call.args || {}) as Record<string, unknown>;
                  try {
                    if (call.name === 'openWebsite') {
                      const url = String(args.url || '');
                      const browserState = await navigateBrowserSession(url);
                      safeSend({ type: 'toolEvent', name: 'openWebsite', data: browserState });
                      resultObj = {
                        openedUrl: browserState.currentUrl,
                        title: browserState.pageTitle,
                        elements: browserState.detectedElements.slice(0, 15),
                      };
                    } else if (call.name === 'browserClick') {
                      const res = await performBrowserAction({
                        action: 'click',
                        elementIndex: args.elementIndex ? Number(args.elementIndex) : undefined,
                        x: args.x ? Number(args.x) : undefined,
                        y: args.y ? Number(args.y) : undefined,
                      });
                      safeSend({ type: 'toolEvent', name: 'browserUpdated', data: res.session });
                      resultObj = { explanation: res.explanation, url: res.session.currentUrl };
                    } else if (call.name === 'browserCopyFromPage') {
                      const res = await performBrowserAction({
                        action: 'copy',
                        elementIndex: args.elementIndex ? Number(args.elementIndex) : undefined,
                        text: args.textToCopy ? String(args.textToCopy) : undefined,
                      });
                      safeSend({ type: 'toolEvent', name: 'browserUpdated', data: res.session });
                      resultObj = { copiedText: res.copiedText, explanation: res.explanation };
                    } else if (call.name === 'browserTypeOrPaste') {
                      const res = await performBrowserAction({
                        action: args.useClipboard ? 'paste' : 'type',
                        text: args.text ? String(args.text) : undefined,
                        elementIndex: args.elementIndex ? Number(args.elementIndex) : undefined,
                        x: args.x ? Number(args.x) : undefined,
                        y: args.y ? Number(args.y) : undefined,
                        pressEnter: Boolean(args.pressEnter),
                      });
                      safeSend({ type: 'toolEvent', name: 'browserUpdated', data: res.session });
                      resultObj = { explanation: res.explanation, url: res.session.currentUrl };
                    } else if (call.name === 'browserScroll') {
                      const res = await performBrowserAction({
                        action: 'scroll',
                        scrollDeltaY: args.deltaY ? Number(args.deltaY) : 420,
                      });
                      safeSend({ type: 'toolEvent', name: 'browserUpdated', data: res.session });
                      resultObj = { explanation: res.explanation };
                    } else if (call.name === 'manageBrowserTabs') {
                      const browserState = await manageBrowserTabs({
                        action: (String(args.action || 'new') as 'new' | 'switch' | 'close'),
                        tabIndex: args.tabIndex !== undefined ? Number(args.tabIndex) : undefined,
                        url: args.url ? String(args.url) : undefined,
                      });
                      safeSend({ type: 'toolEvent', name: 'browserUpdated', data: browserState });
                      resultObj = { activeUrl: browserState.currentUrl, tabCount: browserState.tabs.length };
                    } else if (call.name === 'runAutonomousWebTask') {
                      const goal = String(args.goal || '');
                      const autoRes = await executeAutonomousGoal(goal, 5);
                      safeSend({ type: 'toolEvent', name: 'browserUpdated', data: autoRes.session });
                      resultObj = {
                        stepsExecuted: autoRes.stepsExecuted,
                        finalNote: autoRes.finalNote,
                        currentUrl: autoRes.session.currentUrl,
                        clipboardText: autoRes.session.clipboardText,
                      };
                    } else if (call.name === 'createTaskPlan') {
                      const goal = String(args.goal || '');
                      safeSend({ type: 'toolEvent', name: 'createTaskPlan', data: { goal } });
                      resultObj = { queuedPlanForGoal: goal };
                    } else if (call.name === 'stopAllAutomation') {
                      await emergencyStopAll();
                      safeSend({ type: 'toolEvent', name: 'stopAllAutomation', data: {} });
                      resultObj = { stopped: true, session: getBrowserSessionState() };
                    }
                  } catch (toolErr) {
                    resultObj = {
                      error: toolErr instanceof Error ? toolErr.message : 'Tool execution error',
                    };
                  }

                  liveSession?.sendToolResponse({
                    functionResponses: [
                      {
                        id: call.id,
                        name: call.name,
                        response: resultObj,
                        ...(useThinking
                          ? { scheduling: FunctionResponseScheduling.WHEN_IDLE }
                          : {}),
                      },
                    ],
                  });
                }
              },
              onerror: (err) => {
                safeSend({
                  type: 'error',
                  message: err instanceof Error ? err.message : 'Live session error',
                });
              },
              onclose: () => {
                if (!isClosing) {
                  safeSend({ type: 'closed' });
                }
              },
            },
          });

          await appendLog({
            type: 'desktop',
            target: 'Gemini Live Voice',
            detail: `Connected Live voice session (${voice}, ${language})`,
            status: 'ok',
          });
        } else if (msg.type === 'audio' && msg.data && liveSession) {
          liveSession.sendRealtimeInput({
            audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (msg.type === 'video' && msg.data && liveSession) {
          liveSession.sendRealtimeInput({
            video: { data: msg.data, mimeType: 'image/jpeg' },
          });
        } else if (msg.type === 'text' && msg.text && liveSession) {
          liveSession.sendRealtimeInput({ text: msg.text });
        } else if (msg.type === 'close') {
          isClosing = true;
          liveSession?.close();
          liveSession = null;
        }
      } catch (err) {
        safeSend({
          type: 'error',
          message: err instanceof Error ? err.message : 'Failed to process voice stream',
        });
      }
    });

    clientWs.on('close', () => {
      isClosing = true;
      try {
        liveSession?.close();
      } catch {
        // ignore cleanup errors
      }
      liveSession = null;
    });
  });
}
