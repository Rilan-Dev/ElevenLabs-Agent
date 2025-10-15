import React from "react";
import { StatusPanel } from "../components/conversation/StatusPanel";
import { useConversation } from "../context/ConversationContext";

export function DashboardPage() {
  const conversation = useConversation();
  const {
    messages,
    events,
    lastAudioUrl,
    status,
    conversationId,
    connectionType,
  } = conversation.state;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      <header>
        <h2 style={{ margin: 0, fontSize: 28, color: "#0f172a" }}>Welcome back</h2>
        <p style={{ margin: "8px 0 0", color: "#475569", maxWidth: 640 }}>
          This console gives you direct access to the ElevenLabs Agent SDK. Configure and
          launch sessions, inspect low-level events, and review inline documentation for
          <code style={{ background: "#e2e8f0", padding: "2px 4px", borderRadius: 4, marginLeft: 8 }}>
            BaseConversation.ts
          </code>
          ,{" "}
          <code style={{ background: "#e2e8f0", padding: "2px 4px", borderRadius: 4 }}>
            VoiceConversation.ts
          </code>
          , and the session entry point in{" "}
          <code style={{ background: "#e2e8f0", padding: "2px 4px", borderRadius: 4 }}>
            Converstion.ts
          </code>
          .
        </p>
      </header>

      <StatusPanel state={conversation.state} />

      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 24,
        }}
      >
        <SummaryCard
          title="Messages"
          value={messages.length.toString()}
          description="Total messages exchanged in the active session."
        />
        <SummaryCard
          title="Event Log Entries"
          value={events.length.toString()}
          description="Debug, status, and transport events captured so far."
        />
        <SummaryCard
          title="Audio Stream"
          value={lastAudioUrl ? "Received" : "Pending"}
          description="Voice responses appear once the agent streams audio."
        />
        <SummaryCard
          title="Session Snapshot"
          value={status === "connected" ? "Live" : "Idle"}
          description={
            conversationId
              ? `Conversation ${conversationId} via ${connectionType ?? "unknown"}`
              : "Start a session from the Session view."
          }
        />
      </section>

      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: 24,
        }}
      >
        <QuickStartCard
          title="1. Configure"
          items={[
            "Navigate to the Session page.",
            "Provide an agent ID or authentication token.",
            "Choose WebSocket (text/voice) or WebRTC (LiveKit) connection.",
          ]}
        />
        <QuickStartCard
          title="2. Interact"
          items={[
            "Send user messages or contextual updates.",
            "Toggle microphone access in voice mode.",
            "Capture VAD scores, volumes, and raw events.",
          ]}
        />
        <QuickStartCard
          title="3. Inspect"
          items={[
            "Open the Events view to tail the socket feed.",
            "Review the documentation summary for core class responsibilities.",
            "Iterate quickly using the feedback utilities in BaseConversation.",
          ]}
        />
      </section>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  description,
}: {
  title: string;
  value: string;
  description: string;
}) {
  return (
    <div
      style={{
        padding: 24,
        borderRadius: 16,
        background: "white",
        border: "1px solid #e2e8f0",
        boxShadow: "0 4px 8px rgba(15, 23, 42, 0.04)",
      }}
    >
      <h3 style={{ margin: 0, color: "#0f172a", fontSize: 16 }}>{title}</h3>
      <p style={{ fontSize: 32, fontWeight: 600, margin: "8px 0", color: "#6366f1" }}>
        {value}
      </p>
      <p style={{ margin: 0, color: "#475569", fontSize: 14 }}>{description}</p>
    </div>
  );
}

function QuickStartCard({ title, items }: { title: string; items: string[] }) {
  return (
    <div
      style={{
        padding: 24,
        borderRadius: 16,
        background: "white",
        border: "1px solid #e2e8f0",
        boxShadow: "0 4px 8px rgba(15, 23, 42, 0.04)",
      }}
    >
      <h3 style={{ margin: 0, color: "#0f172a", fontSize: 18 }}>{title}</h3>
      <ul style={{ margin: "12px 0 0", paddingLeft: 20, color: "#475569", lineHeight: 1.6 }}>
        {items.map(item => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
