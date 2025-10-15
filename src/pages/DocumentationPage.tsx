import React from "react";

const sectionStyle: React.CSSProperties = {
  background: "white",
  border: "1px solid #e2e8f0",
  borderRadius: 16,
  padding: 24,
  boxShadow: "0 8px 16px rgba(15, 23, 42, 0.05)",
};

export function DocumentationPage() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <header>
        <h2 style={{ margin: 0, fontSize: 28, color: "#0f172a" }}>
          Internal Documentation
        </h2>
        <p style={{ margin: "8px 0 0", color: "#475569", maxWidth: 720 }}>
          A curated digest of the SDK files that power this console. The full markdown
          source lives in <code>docs/project-documentation.md</code>; open it from your IDE
          for exhaustive explanations, sequence diagrams, and integration recipes.
        </p>
      </header>

      <section style={sectionStyle}>
        <h3 style={{ marginTop: 0, color: "#0f172a" }}>1. Conversation Entry Point</h3>
        <p style={{ color: "#475569", lineHeight: 1.6 }}>
          <code>src/Converstion.ts</code> exports the <code>Conversation</code> class. Its static
          <code>startSession</code> method inspects <code>options.textOnly</code> to bootstrap either a
          <code>TextConversation</code> or <code>VoiceConversation</code>. This indirection allows the UI to
          stay agnostic about the underlying transport while still exposing shared methods like
          <code>sendUserMessage</code>, <code>sendFeedback</code>, and <code>endSession</code>.
        </p>
        <ul style={listStyle}>
          <li>Imports <code>createConnection</code> so both conversation variants use the same factory.</li>
          <li>Exports type aliases (mode, callbacks, client tools) consumed throughout the console.</li>
          <li>Maintains parity with ElevenLabs' published SDK, simplifying future upgrades.</li>
        </ul>
      </section>

      <section style={sectionStyle}>
        <h3 style={{ marginTop: 0, color: "#0f172a" }}>2. Base Conversation Lifecycle</h3>
        <p style={{ color: "#475569", lineHeight: 1.6 }}>
          <code>src/BaseConversation.ts</code> centralises state transitions, feedback throttling, and
          event routing. The console mirrors these responsibilities through hooks so that UI state
          faithfully reflects transport callbacks.
        </p>
        <ul style={listStyle}>
          <li><strong>Lifecycle.</strong> <code>updateStatus</code> and <code>endSessionWithDetails</code> fire the status cards.</li>
          <li><strong>Messaging.</strong> <code>handleAgentResponse</code> and <code>handleUserTranscript</code> populate the stream.</li>
          <li><strong>Feedback.</strong> <code>sendFeedback</code> references <code>currentEventId</code> vs <code>lastFeedbackEventId</code>.</li>
          <li><strong>Tools.</strong> <code>handleClientToolCall</code> executes callbacks from the Session form.</li>
        </ul>
        <p style={{ color: "#475569", lineHeight: 1.6 }}>
          Studying this class clarifies why the UI exposes toggles for feedback, contextual updates,
          user activity pings, and MCP tool approvals.
        </p>
      </section>

      <section style={sectionStyle}>
        <h3 style={{ marginTop: 0, color: "#0f172a" }}>3. Voice-Specific Enhancements</h3>
        <p style={{ color: "#475569", lineHeight: 1.6 }}>
          <code>src/VoiceConversation.ts</code> extends <code>BaseConversation</code> with Web Audio plumbing:
          input/output worklets, wake locks, microphone muting, and volume analysis. The Session page
          surfaces these features via live VAD scores, mic toggles, and waveform-derived volume bars.
        </p>
        <ul style={listStyle}>
          <li><strong>Audio Worklets.</strong> <code>onInputWorkletMessage</code> streams PCM chunks to the backend.</li>
          <li><strong>Playback.</strong> <code>addAudioBase64Chunk</code> buffers agent audio unless WebRTC handles it.</li>
          <li><strong>Silence Detection.</strong> <code>calculateVolume</code> powers the dashboard's voice metrics.</li>
          <li><strong>Wake Lock.</strong> Guarded <code>navigator.wakeLock</code> usage maps to the UI's "Use Wake Lock" toggle.</li>
        </ul>
      </section>

      <section style={sectionStyle}>
        <h3 style={{ marginTop: 0, color: "#0f172a" }}>4. Recommended Reading Order</h3>
        <ol style={{ ...listStyle, paddingLeft: 20 }}>
          <li>
            <strong>docs/project-documentation.md</strong> – complete architecture overview, dependency map,
            and integration checklist.
          </li>
          <li>
            <strong>src/utils/ConnectionFactory.ts</strong> – how WebSocket vs WebRTC transports are selected.
          </li>
          <li>
            <strong>src/utils/events.ts</strong> – type guards for all socket events mirrored in the Event log.
          </li>
          <li>
            <strong>src/utils/input.ts / output.ts</strong> – audio graph helpers referenced by voice sessions.
          </li>
        </ol>
        <p style={{ color: "#475569", lineHeight: 1.6 }}>
          Pair these references with the live console to experiment quickly: tweak session overrides,
          inspect emitted events, and iterate on client tool handlers without leaving the browser.
        </p>
      </section>
    </div>
  );
}

const listStyle: React.CSSProperties = {
  margin: "12px 0 0",
  paddingLeft: 18,
  color: "#475569",
  lineHeight: 1.6,
};
