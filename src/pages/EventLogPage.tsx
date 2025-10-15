import React, { useMemo, useState } from "react";
import { useConversation } from "../context/ConversationContext";

type LevelFilter = "all" | "info" | "debug" | "error";

export function EventLogPage() {
  const { state, clearEvents } = useConversation();
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<LevelFilter>("all");

  const filteredEvents = useMemo(() => {
    return state.events.filter(event => {
      const matchesLevel = level === "all" || event.level === level;
      const payloadString = JSON.stringify(event.payload ?? {}).toLowerCase();
      const matchesQuery =
        query.trim().length === 0 ||
        event.label.toLowerCase().includes(query.toLowerCase()) ||
        payloadString.includes(query.toLowerCase());
      return matchesLevel && matchesQuery;
    });
  }, [state.events, level, query]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <header>
        <h2 style={{ margin: 0, fontSize: 28, color: "#0f172a" }}>Event Inspector</h2>
        <p style={{ margin: "8px 0 0", color: "#475569", maxWidth: 720 }}>
          Every callback configured on <code>BaseConversation</code> is streamed here – status
          transitions, debug payloads, audio chunks, and disconnection details. Use filters to
          zero in on specific phases of the session lifecycle.
        </p>
      </header>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          background: "white",
          padding: 16,
          borderRadius: 16,
          border: "1px solid #e2e8f0",
        }}
      >
        <input
          placeholder="Filter by text or payload"
          value={query}
          onChange={event => setQuery(event.target.value)}
          style={inputStyle}
        />
        <select
          value={level}
          onChange={event => setLevel(event.target.value as LevelFilter)}
          style={inputStyle}
        >
          <option value="all">All levels</option>
          <option value="info">Info</option>
          <option value="debug">Debug</option>
          <option value="error">Error</option>
        </select>
        <button type="button" style={ghostButtonStyle} onClick={() => clearEvents()}>
          Clear log
        </button>
        <span style={{ alignSelf: "center", color: "#64748b", fontSize: 13 }}>
          Showing {filteredEvents.length} of {state.events.length} events
        </span>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 12,
          maxHeight: "70vh",
          overflow: "auto",
          paddingRight: 4,
        }}
      >
        {filteredEvents.length === 0 ? (
          <div
            style={{
              padding: 24,
              borderRadius: 16,
              border: "1px dashed #cbd5f5",
              color: "#475569",
              background: "white",
            }}
          >
            No events match the current filters.
          </div>
        ) : (
          filteredEvents
            .slice()
            .reverse()
            .map(event => (
              <article
                key={event.id}
                style={{
                  borderRadius: 16,
                  background: "white",
                  border: `1px solid ${levelColor(event.level)}`,
                  padding: 16,
                  boxShadow: "0 4px 8px rgba(15, 23, 42, 0.05)",
                }}
              >
                <header
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    marginBottom: 8,
                  }}
                >
                  <span
                    style={{
                      background: levelColor(event.level),
                      color: "white",
                      borderRadius: 999,
                      padding: "2px 8px",
                      fontSize: 12,
                      letterSpacing: 0.6,
                      textTransform: "uppercase",
                    }}
                  >
                    {event.level}
                  </span>
                  <span style={{ fontSize: 12, color: "#64748b" }}>
                    {new Date(event.timestamp).toLocaleTimeString()} • #{event.id}
                  </span>
                </header>
                <strong style={{ display: "block", color: "#0f172a", marginBottom: 8 }}>
                  {event.label}
                </strong>
                {event.payload != null && (
                  <pre
                    style={{
                      background: "#0f172a",
                      color: "#f8fafc",
                      padding: 12,
                      borderRadius: 12,
                      fontSize: 12,
                      margin: 0,
                      overflowX: "auto",
                    }}
                  >
                    {JSON.stringify(event.payload, null, 2)}
                  </pre>
                )}
              </article>
            ))
        )}
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  borderRadius: 10,
  border: "1px solid #cbd5f5",
  padding: "10px 12px",
  fontSize: 14,
};

const ghostButtonStyle: React.CSSProperties = {
  background: "transparent",
  color: "#0f172a",
  border: "1px solid #cbd5f5",
  borderRadius: 10,
  padding: "10px 18px",
  fontWeight: 600,
  cursor: "pointer",
};

function levelColor(level: "info" | "debug" | "error") {
  switch (level) {
    case "error":
      return "#ef4444";
    case "debug":
      return "#6366f1";
    default:
      return "#22c55e";
  }
}
