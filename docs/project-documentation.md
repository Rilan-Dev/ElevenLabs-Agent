# ElevenLabs Agent SDK Documentation

This document explains how the code under `src/` is organised, how it behaves at runtime, and how to integrate it in an application. It is divided into the four focus areas requested by the user.

---

## 1. Core Functionality

### 1.1 High-level architecture

- **Session entry point (`Conversation`)** – `src/Converstion.ts:28` exports a `Conversation` class that inherits from `BaseConversation` (`src/BaseConversation.ts:67`). `Conversation.startSession(options)` inspects the `textOnly` flag and delegates to `TextConversation` (`src/TextConversation.ts:6`) or `VoiceConversation` (`src/VoiceConversation.ts:15`).
- **Lifecycle controller (`BaseConversation`)** – centralises connection setup, callback binding, session teardown, mode/status state, feedback throttling, and event routing (`src/BaseConversation.ts:76`, `src/BaseConversation.ts:94`, `src/BaseConversation.ts:154`, `src/BaseConversation.ts:257`).
- **Transport strategy** – `TextConversation` and `VoiceConversation` both obtain a `BaseConnection` instance from `createConnection(options)` (`src/utils/ConnectionFactory.ts:24`), which determines whether to use a WebSocket or a WebRTC backend (`src/utils/ConnectionFactory.ts:9`).
- **Utilities** – helper modules under `src/utils` provide audio encoding/decoding (`audio.ts`, `audioConcatProcessor.ts`, `rawAudioProcessor.ts`), compatibility detection (`compatibility.ts`), delay management (`applyDelay.ts`), browser audio graph setup (`input.ts`, `output.ts`), LiveKit/WebSocket transports, and feedback posting (`postOverallFeedback.ts`).

The following diagram summarises the runtime flow:

```
Conversation.startSession()
      │
      ├─> createConnection() ──► WebSocketConnection | WebRTCConnection
      │
      └─> new TextConversation | VoiceConversation
                │
                ├─> BaseConversation constructor
                │     ├─ register event handlers
                │     └─ update status/mode
                │
                └─> (Voice only) Input/Output worklets + wake lock
```

### 1.2 BaseConversation responsibilities

| Concern | Implementation |
| --- | --- |
| Default options | `getFullOptions` merges user-specified partial options with no-op callbacks and empty client tool registry (`src/BaseConversation.ts:76`). |
| Status/mode tracking | `updateStatus` and `updateMode` keep internal state and emit callbacks (`src/BaseConversation.ts:120`, `src/BaseConversation.ts:104`). |
| Feedback gating | Uses `currentEventId` vs `lastFeedbackEventId` to ensure a single like/dislike per agent response (`src/BaseConversation.ts:138`, `src/BaseConversation.ts:348`). |
| Event dispatch | `onMessage` switch handles agent transcripts, user transcripts, tentative responses, client tool calls, audio, VAD scores, pings, and forwards unknown messages to `onDebug` (`src/BaseConversation.ts:257`). |
| Client tool calls | Executes registered handlers, stringifies results, and reports success/failure via socket messages (`src/BaseConversation.ts:196`). |
| Session teardown | `endSessionWithDetails` prevents duplicate close, calls `handleEndSession`, then notifies `onDisconnect` (`src/BaseConversation.ts:94`). |

### 1.3 Conversation variants

- **TextConversation** – waits for an optional connection delay, creates a connection, and returns a `TextConversation` instance (`src/TextConversation.ts:17`). No additional audio resources are created.
- **VoiceConversation** – performs mic preflight to unlock device enumeration, applies platform-specific delay, creates the connection, instantiates `Input`/`Output` audio graphs, manages wake locks, and tears down resources on failure (`src/VoiceConversation.ts:32`, `src/VoiceConversation.ts:53`). It also overrides audio handlers to queue agent audio, fade out on interruptions, compute volume levels, and remap microphone muting depending on transport (`src/VoiceConversation.ts:96`, `src/VoiceConversation.ts:135`, `src/VoiceConversation.ts:185`).

### 1.4 Connection strategies

- **WebSocketConnection** (`src/utils/WebSocketConnection.ts:19`):
  - Builds a URL using either `agentId` or `signedUrl`, adds `source`/`version` query params from client overrides, and negotiates the `convai` subprotocol (`src/utils/WebSocketConnection.ts:55`).
  - On open, sends overrides (`constructOverrides`) and waits for `conversation_initiation_metadata`, which carries the conversation id and audio formats (`src/utils/WebSocketConnection.ts:83`).
  - Parses incoming JSON messages, validates them with `isValidSocketEvent`, and pushes them through `handleMessage` (`src/utils/WebSocketConnection.ts:101`).
  - Emits disconnection details based on socket close/error events (`src/utils/WebSocketConnection.ts:39`).

- **WebRTCConnection** (`src/utils/WebRTCConnection.ts:34`):
  - Accepts either a direct `conversationToken` or fetches one via `GET {origin}/v1/convai/conversation/token?agent_id=...&source=...&version=...` (`src/utils/WebRTCConnection.ts:84`).
  - Connects to LiveKit (`wss://livekit.rtc.elevenlabs.io` by default) and waits for `RoomEvent.Connected` before enabling the microphone (`src/utils/WebRTCConnection.ts:118`).
  - Sends overrides via LiveKit data channel (`sendMessage`) and mirrors LiveKit room events into `BaseConnection` updates (`src/utils/WebRTCConnection.ts:146`, `src/utils/WebRTCConnection.ts:166`).
  - Handles remote audio by attaching tracks to hidden `<audio>` elements and re-encoding samples through the `raw-audio-processor` worklet to reuse the existing audio callback contract (`src/utils/WebRTCConnection.ts:205`, `src/utils/WebRTCConnection.ts:237`).

### 1.5 Key utilities

- **Audio conversion** – `arrayBufferToBase64` / `base64ToArrayBuffer` provide encoding helpers (`src/utils/audio.ts:1`).
- **Audio worklets** – `loadRawAudioProcessor` and `loadAudioConcatProcessor` dynamically register inline worklets with fallback for Safari if `blob:` URLs are blocked (`src/utils/rawAudioProcessor.ts:8`, `src/utils/audioConcatProcessor.ts:6`, `src/utils/createWorkletModuleLoader.ts:1`).
- **Input graph** – Configures `AudioContext`, analyser, worklet, optional Bluetooth headset preference on iOS, and resampling through `@alexanderolsen/libsamplerate-js` when needed (`src/utils/input.ts:13`).
- **Output graph** – Builds context, analyser, gain, and worklet to concatenate incoming buffers and track playback completion (`src/utils/output.ts:5`).
- **Overrides** – Converts `SessionConfig.overrides` into the socket payload expected by the ConvAI backend (`src/utils/overrides.ts:7`).
- **Feedback** – Sends HTTP feedback requests with JSON body `{ feedback: "like" | "dislike" }` (`src/utils/postOverallFeedback.ts:3`).

### 1.6 Event contracts

- Incoming socket events are typed in `src/utils/events.ts:63` and cover user transcripts, agent responses, audio data, interruptions, tentative responses, ping, client tool calls, and VAD scores.
- Outgoing events include pong, audio chunks, feedback, client tool results, contextual updates, user messages/activity, and MCP tool approval results (`src/utils/events.ts:133`).
- All socket handlers rely on the `type` discriminator; code that extends the system must ensure event payloads match these structures.

---

## 2. User Interface Documentation

> **Note:** The repository exposes only the conversation SDK. Application code must implement the actual UI by wiring the callbacks described below.

### 2.1 Screen inventory & diagrams

The typical host application can be modelled as a single-page experience:

1. **Idle / Setup** – user selects agent or grants microphone access. No SDK interaction yet.
2. **Connecting** – call `Conversation.startSession`, show status indicator while callbacks report `status: "connecting"` (src/BaseConversation.ts:86).
3. **Active Conversation** – show transcript, microphone controls, agent waveform, tool dialogs, feedback UI. Mode toggles between `speaking` and `listening` (`src/BaseConversation.ts:104`).
4. **Disconnection / Summary** – triggered by `endSession()` or remote disconnect; display final feedback prompt or summary using stored transcript.

ASCII flow (can translate to a diagramming tool if desired):

```
[Idle] --startSession--> [Connecting]
      <---onDisconnect--/
              |
              ↓
        [Active Conversation]
          |       \
          |        `--onUnhandledClientToolCall--> [Tool Approval Modal]
          |
          `-endSession()/disconnect--> [Summary]
```

### 2.2 Component responsibilities

- **Transcript view** – subscribe to `onMessage` and append `{ source, message }` records (src/BaseConversation.ts:166).
- **Agent audio player** – in voice mode, use the provided `onAudio` callback to render audio through your own `<audio>` element or rely on the automatically attached hidden element when using WebRTC (`src/VoiceConversation.ts:107`, `src/utils/WebRTCConnection.ts:205`).
- **Microphone widget** – bind mute/unmute to `setMicMuted` and display current volume via `getInputVolume()` (voice only) (`src/VoiceConversation.ts:210`).
- **Agent activity indicator** – check `mode` and `getOutputVolume()` for visual cues (src/VoiceConversation.ts:224).
- **Feedback controls** – enable buttons only when `canSendFeedback === true`, call `sendFeedback(true/false)` (src/BaseConversation.ts:138`, `src/BaseConversation.ts:348`).
- **Tool approval modal** – when `onUnhandledClientToolCall` fires, present parameters to the user. Call `sendMCPToolApprovalResult` if the workflow requires manual approval (`src/BaseConversation.ts:217`, `src/BaseConversation.ts:341`).
- **Debug overlay (optional)** – attach to `onDebug` to surface internal events for QA (`src/BaseConversation.ts:151`).

### 2.3 Navigation & interactions

- **Start session**: Disable controls until `status` becomes `"connected"`; show spinner during `applyDelay` / connection attempts (src/TextConversation.ts:29, src/VoiceConversation.ts:32).
- **Error handling**: Use `onError` for toast notifications; on disconnect, inspect `DisconnectionDetails` to decide whether to prompt for retry (`src/BaseConversation.ts:98`, `src/utils/BaseConnection.ts:83`).
- **Voice-specific flow**: Request `getUserMedia` at user action time (button click) to satisfy browser permission models (src/VoiceConversation.ts:45).
- **Fallback for unsupported browsers**: Detect AudioWorklet availability and present fallback messaging if `createWorkletModuleLoader` throws (`src/utils/createWorkletModuleLoader.ts:1`).

---

## 3. Implementation Guide

### 3.1 Repository setup

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Run in development mode**
   ```bash
   npm run dev
   ```
   Vite serves the application (default http://localhost:5173). Ensure your browser is served over HTTPS when testing microphone access.
3. **Build for production**
   ```bash
   npm run build
   npm run preview   # optional preview server
   ```
4. **Quality tooling**
   ```bash
   npm run lint
   npm run format
   npm run test
   ```

### 3.2 Configuring sessions

`PartialOptions` combines the `SessionConfig` transport settings with optional callbacks, client tool handlers, and input preferences (`src/BaseConversation.ts:39`).

Minimum viable configuration for public agents:

```ts
const conversation = await Conversation.startSession({
  agentId: "conv_123",
  connectionType: "websocket",   // optional; defaults to websocket
  onMessage: ({ source, message }) => renderMessage(source, message),
});
```

Private or advanced setups can provide:

- `signedUrl` (for WebSocket) or `conversationToken` (for WebRTC).
- `overrides` to tweak prompts/language/voice/client metadata (`src/utils/BaseConnection.ts:58`, `src/utils/overrides.ts:7`).
- `dynamicVariables` for prompt templating.
- `customLlmExtraBody` to send extra payloads to the backend.
- `connectionDelay` to adapt microphone warm-up per platform (`src/utils/applyDelay.ts:4`).
- `clientTools` map for tool execution.

### 3.3 Voice mode integration

```ts
const conversation = await Conversation.startSession({
  agentId: "conv_123",
  textOnly: false,                    // voice is default; set true for text
  preferHeadphonesForIosDevices: true,
  onAudio: audioBase64 => playAudio(audioBase64),
  onModeChange: ({ mode }) => toggleMicIndicator(mode),
});
```

- Ensure you call this in response to a user gesture so that `navigator.mediaDevices.getUserMedia` succeeds.
- On iOS Safari if running inside an iframe, `createWorkletModuleLoader` falls back to data URLs automatically; no extra work is needed besides user interaction.
- Use `conversation.setMicMuted(true/false)` to expose mute/unmute controls (`src/VoiceConversation.ts:199`).

### 3.4 Client tool integration

```ts
const conversation = await Conversation.startSession({
  agentId: "...",
  clientTools: {
    "calendar.lookup": async ({ day }) => {
      const result = await fetch(`/api/calendar?day=${day}`).then(r => r.json());
      return result.summary;
    },
  },
  onUnhandledClientToolCall: toolCall => {
    openApprovalDialog(toolCall, decision =>
      conversation.sendMCPToolApprovalResult(toolCall.tool_call_id, decision),
    );
  },
});
```

When returning objects, they are stringified before sending back to the agent (`src/BaseConversation.ts:203`).

### 3.5 Ending sessions & cleanup

- Call `conversation.endSession()` to close gracefully (`src/BaseConversation.ts:88`).
- Voice sessions release wake locks, audio contexts, and tracks automatically during teardown (`src/VoiceConversation.ts:121`).
- Use `postOverallFeedback(conversation.getId(), true|false)` for overall session scores outside the inline like/dislike flow (`src/utils/postOverallFeedback.ts:3`).

### 3.6 Error & retry strategies

- Watch for `onError` messages for immediate issues (e.g., client tool failures, JSON parsing) (`src/BaseConversation.ts:317`).
- Inspect `DisconnectionDetails` in `onDisconnect` to differentiate agent-triggered vs error-triggered closures (`src/utils/BaseConnection.ts:40`).
- For WebRTC 401s, ensure all requests include credentials or use a signed URL (error hint surfaced in `WebRTCConnection.create`; `src/utils/WebRTCConnection.ts:104`).

---

## 4. System Requirements & Troubleshooting

### 4.1 Runtime prerequisites

- **Node.js** – version ≥ 18.18 (enforced in `package.json` engines field).
- **Browser support** – Chrome/Edge ≥ 70, Firefox ≥ 96, Safari ≥ 14.1 for AudioWorklet + WebRTC; HTTPS context required for media access.
- **APIs** – Ability to reach `https://api.elevenlabs.io` and `wss://livekit.rtc.elevenlabs.io`; ensure firewall allows WebSocket/WebRTC traffic.

### 4.2 Dependencies

- Production: `react@19.2.0`, `react-dom@19.2.0`.
- Development: TypeScript 5.9, Vite 7.1, ESLint 9.37, Prettier 3.6, Vitest 3.2, React-specific linting plugins (`package.json`).
- Peer dependencies to install in host apps: `livekit-client` (already used internally, ensure version compatibility), browsers with WebRTC + AudioWorklet.

### 4.3 Configuration checklist

- Provide exactly one of `agentId`, `signedUrl`, or `conversationToken` as required by the transport (`src/utils/BaseConnection.ts:58`).
- Supply `authorization` header token when backend agent requires authentication (`src/utils/WebSocketConnection.ts:68`).
- Use `origin` to point to self-hosted ElevenLabs-compatible endpoints if applicable (`src/utils/WebSocketConnection.ts:55`, `src/utils/WebRTCConnection.ts:84`).
- Set `livekitUrl` in restricted environments (e.g., on-prem LiveKit deployment) (`src/utils/WebRTCConnection.ts:118`).
- For voice sessions on mobile, opt into wake lock by keeping `useWakeLock` true; handle rejections gracefully (`src/VoiceConversation.ts:35`).

### 4.4 Troubleshooting guide

| Symptom | Likely cause | Mitigation |
| --- | --- | --- |
| `Failed to fetch conversation token` | Missing/invalid credentials or network block | Confirm agent configuration, supply `authorization`, inspect HTTP status (`src/utils/WebRTCConnection.ts:96`). |
| AudioWorklet load fails with CORS error in Safari iframe | `blob:` URLs rejected | Fallback to base64 data URL occurs automatically; ensure iframe `allow="microphone"` is set (`src/utils/createWorkletModuleLoader.ts:16`). |
| `Cannot send feedback` warning | Feedback already sent or no agent response yet | Wait for next agent reply; UI should disable button when `canSendFeedback` is false (`src/BaseConversation.ts:332`). |
| Silent audio output | Volume set to 0 or `interrupt` sequence still fading audio | Call `setVolume({ volume: 1 })`, ensure `fadeOutAudio` has completed (`src/VoiceConversation.ts:165`). |
| WebRTC data messages ignored | Attempted to send `user_audio_chunk` | WebRTC paths send audio via tracks; rely on worklet to publish data (`src/utils/WebRTCConnection.ts:280`). |
| Mic stays muted after session end | Browser retains track | Voice teardown stops tracks; ensure `conversation.endSession()` is called; manually stop remaining tracks if custom logic attaches additional streams (`src/VoiceConversation.ts:121`). |

---

*Document version generated on request. Update this file when extending the SDK or changing external contracts.*

# ElevenLabs Agent Application

## Overview
The ElevenLabs Agent application is a developer console that provides tools for real-time communication, audio processing, and session management.

## Features
- **Dashboard**: Overview of the application's functionality.
- **Session Management**: Handle text and voice conversations.
- **Event Logging**: View and manage application events.
- **Documentation**: Access detailed documentation.

## Utilities
- **WebRTCConnection**: Establish real-time connections using WebRTC.
- **WebSocketConnection**: Manage WebSocket connections.
- **Audio Processing**: Use `audioConcatProcessor` for audio manipulation.
- **Delay Application**: Apply delays using `applyDelay`.

## Classes
- **BaseConversation**: Base class for managing conversations.
- **TextConversation**: Handle text-based conversations.
- **VoiceConversation**: Manage voice-based conversations.

## How to Run
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the application:
   ```bash
   npm start
   ```

## Future Enhancements
- Add authentication and role-based access control.
- Optimize performance for large-scale usage.
- Integrate AI-based features for conversation analysis.
