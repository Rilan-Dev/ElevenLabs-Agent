import React from "react";
import type { ConversationSessionState } from "../../hooks/useConversationSession";

type StatusPanelProps = {
  state: ConversationSessionState;
  onRefreshAudio?: () => void;
};

export function StatusPanel({ state }: StatusPanelProps) {
  const statusColor = mapStatusToColor(state.status);
  const modeColor = state.mode === "speaking" ? "#10b981" : "#6366f1";

  return (
    <section
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
        gap: 16,
        marginBottom: 32,
      }}
    >
      <StatusCard
        label="Status"
        value={state.status.toUpperCase()}
        accent={statusColor}
        description={renderStatusDescription(state.status)}
      />
      <StatusCard
        label="Mode"
        value={state.mode.toUpperCase()}
        accent={modeColor}
        description={
          state.mode === "speaking"
            ? "Agent is playing back audio."
            : "Agent is ready to listen."
        }
      />
      <StatusCard
        label="Conversation ID"
        value={state.conversationId ?? "—"}
        accent="#f97316"
        description="Use this identifier to trace logs on the backend."
      />
      <StatusCard
        label="Connection"
        value={state.connectionType ?? "—"}
        accent="#0ea5e9"
        description="WebSocket for text/low-latency voice, WebRTC for LiveKit streams."
      />
      <StatusCard
        label="Can Send Feedback"
        value={state.canSendFeedback ? "Yes" : "No"}
        accent={state.canSendFeedback ? "#22c55e" : "#ef4444"}
        description="Feedback must be sent once per agent response."
      />
      <StatusCard
        label="Voice Metrics"
        value={`Mic ${formatPercentage(state.inputVolume)} / Agent ${formatPercentage(
          state.outputVolume
        )}`}
        accent="#14b8a6"
        description="Live volume estimates, available in voice mode."
      />
      <StatusCard
        label="VAD Score"
        value={state.vadScore != null ? state.vadScore.toFixed(2) : "—"}
        accent="#8b5cf6"
        description="Voice activity detection score (0-1)."
      />
      <StatusCard
        label="Mic"
        value={state.isMuted ? "Muted" : "Live"}
        accent={state.isMuted ? "#ef4444" : "#22c55e"}
        description="Toggle microphone in the Session view."
      />
    </section>
  );
}

function StatusCard({
  label,
  value,
  accent,
  description,
}: {
  label: string;
  value: string;
  accent: string;
  description: string;
}) {
  return (
    <div
      style={{
        borderRadius: 16,
        padding: 20,
        background: "white",
        border: "1px solid #e2e8f0",
        boxShadow: "0 4px 8px rgba(15, 23, 42, 0.04)",
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <span style={{ fontSize: 12, color: "#64748b", letterSpacing: 1 }}>{label}</span>
      <span
        style={{
          fontSize: 18,
          fontWeight: 600,
          color: accent,
          wordBreak: "break-word",
        }}
      >
        {value}
      </span>
      <p style={{ margin: 0, color: "#475569", fontSize: 13, lineHeight: 1.5 }}>
        {description}
      </p>
    </div>
  );
}

function mapStatusToColor(status: ConversationSessionState["status"]) {
  switch (status) {
    case "connecting":
      return "#facc15";
    case "connected":
      return "#22c55e";
    case "disconnecting":
      return "#fb923c";
    default:
      return "#94a3b8";
  }
}

function renderStatusDescription(status: ConversationSessionState["status"]) {
  switch (status) {
    case "connecting":
      return "Negotiating connection with the ElevenLabs service.";
    case "connected":
      return "Session is live – send user input or interact with tools.";
    case "disconnecting":
      return "Tearing down resources.";
    case "disconnected":
    default:
      return "Idle. Configure a session and select Start to begin.";
  }
}

function formatPercentage(value: number) {
  return `${Math.round(value * 100)}%`;
}
