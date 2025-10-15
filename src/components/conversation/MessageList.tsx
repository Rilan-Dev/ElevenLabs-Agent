import React from "react";
import type { ConversationMessage } from "../../hooks/useConversationSession";

type MessageListProps = {
  messages: ConversationMessage[];
};

const badgeColors: Record<ConversationMessage["source"], string> = {
  ai: "#0ea5e9",
  user: "#22c55e",
};

export function MessageList({ messages }: MessageListProps) {
  if (messages.length === 0) {
    return (
      <div
        style={{
          padding: 16,
          background: "white",
          borderRadius: 12,
          border: "1px dashed #cbd5f5",
          color: "#475569",
        }}
      >
        No messages yet. Start a session and send a message to see the exchange.
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      {messages.map(message => {
        const badge = message.isContext
          ? { color: "#f97316", label: "Context" }
          : message.source === "ai"
          ? { color: badgeColors.ai, label: "Agent" }
          : { color: badgeColors.user, label: "You" };

        return (
          <article
            key={message.id}
            style={{
              padding: 16,
              borderRadius: 12,
              background: "white",
              border: message.isContext ? "1px solid #fcd34d" : "1px solid #e2e8f0",
              boxShadow: "0 1px 1px rgba(15, 23, 42, 0.05)",
            }}
          >
            <header
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: 8,
                alignItems: "baseline",
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  padding: "2px 8px",
                  borderRadius: 999,
                  background: badge.color,
                  color: "white",
                  textTransform: "uppercase",
                  letterSpacing: 0.8,
                }}
              >
                {badge.label}
              </span>
              <span
                style={{
                  fontSize: 12,
                  color: "#64748b",
                }}
              >
                {new Date(message.timestamp).toLocaleTimeString()}
                {message.isLocal ? " • pending" : ""}
              </span>
            </header>
            <p
              style={{
                margin: 0,
                fontSize: 15,
                lineHeight: 1.5,
                color: "#0f172a",
                whiteSpace: "pre-wrap",
              }}
            >
              {message.text}
            </p>
          </article>
        );
      })}
    </div>
  );
}
