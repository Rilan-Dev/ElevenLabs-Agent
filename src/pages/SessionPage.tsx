import React, { useEffect, useMemo, useState } from "react";
import { AudioPreview } from "../components/conversation/AudioPreview";
import { MessageList } from "../components/conversation/MessageList";
import { useConversation } from "../context/ConversationContext";
import type { PartialOptions } from "../Converstion";
import type { ConnectionType } from "../utils/BaseConnection";

type SessionFormState = {
  agentId: string;
  signedUrl: string;
  conversationToken: string;
  connectionType: ConnectionType;
  textOnly: boolean;
  preferHeadphonesForIosDevices: boolean;
  useWakeLock: boolean;
  userId: string;
  origin: string;
  authorization: string;
  livekitUrl: string;
  clientSource: string;
  clientVersion: string;
  language: string;
  voiceId: string;
  dynamicVariables: string;
};

const DEFAULT_FORM_STATE: SessionFormState = {
  agentId: "",
  signedUrl: "",
  conversationToken: "",
  connectionType: "websocket",
  textOnly: true,
  preferHeadphonesForIosDevices: true,
  useWakeLock: true,
  userId: "",
  origin: "",
  authorization: "",
  livekitUrl: "",
  clientSource: "",
  clientVersion: "",
  language: "",
  voiceId: "",
  dynamicVariables: "",
};

export function SessionPage() {
  const conversation = useConversation();
  const {
    state,
    startSession,
    endSession,
    sendUserMessage,
    sendContextualUpdate,
    sendFeedback,
    sendUserActivity,
    setMicMuted,
    setVolume,
    clearMessages,
  } = conversation;

  const [form, setForm] = useState<SessionFormState>(DEFAULT_FORM_STATE);
  const [messageDraft, setMessageDraft] = useState("");
  const [contextDraft, setContextDraft] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSendingContext, setIsSendingContext] = useState(false);
  const [contextStatus, setContextStatus] = useState<string | null>(null);

  useEffect(() => {
    if (state.status !== "connected") {
      setIsSendingContext(false);
      setContextStatus(null);
    }
  }, [state.status]);

  const isSessionActive = state.status === "connected";

  const handleStart = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setContextStatus(null);

    const sessionOptions: PartialOptions = {
      textOnly: form.textOnly,
      preferHeadphonesForIosDevices: form.preferHeadphonesForIosDevices,
      useWakeLock: form.useWakeLock,
    };

    if (form.userId.trim()) sessionOptions.userId = form.userId.trim();
    if (form.origin.trim()) sessionOptions.origin = form.origin.trim();
    if (form.authorization.trim()) sessionOptions.authorization = form.authorization.trim();
    if (form.livekitUrl.trim()) sessionOptions.livekitUrl = form.livekitUrl.trim();

    if (form.conversationToken.trim()) {
      sessionOptions.conversationToken = form.conversationToken.trim();
      sessionOptions.connectionType = "webrtc";
    } else if (form.signedUrl.trim()) {
      sessionOptions.signedUrl = form.signedUrl.trim();
      sessionOptions.connectionType = "websocket";
    } else if (form.agentId.trim()) {
      sessionOptions.agentId = form.agentId.trim();
      sessionOptions.connectionType = form.connectionType;
    } else {
      setFormError("Provide an agent ID, signed URL, or conversation token.");
      return;
    }

    if (form.clientSource || form.clientVersion || form.language || form.voiceId) {
      const overrides: NonNullable<PartialOptions["overrides"]> = {
        ...(sessionOptions.overrides ?? {}),
      };

      if (form.language) {
        overrides.agent = {
          ...(overrides.agent ?? {}),
          language: form.language as any,
        };
      }

      if (form.voiceId) {
        overrides.tts = {
          ...(overrides.tts ?? {}),
          voiceId: form.voiceId,
        };
      }

      if (form.clientSource || form.clientVersion) {
        overrides.client = {
          ...(overrides.client ?? {}),
          source: form.clientSource || overrides.client?.source,
          version: form.clientVersion || overrides.client?.version,
        };
      }

      sessionOptions.overrides = overrides;
    }

    if (form.dynamicVariables.trim()) {
      try {
        const parsed = JSON.parse(form.dynamicVariables);
        if (typeof parsed !== "object" || Array.isArray(parsed) || parsed === null) {
          throw new Error("Dynamic variables must be an object.");
        }
        sessionOptions.dynamicVariables = parsed;
      } catch (error) {
        setFormError(
          error instanceof Error ? error.message : "Invalid JSON provided for dynamic variables."
        );
        return;
      }
    }

    try {
      setIsSubmitting(true);
      await startSession(sessionOptions);
      setContextStatus(null);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Unable to start the session.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendMessage = () => {
    if (!messageDraft.trim()) return;
    sendUserMessage(messageDraft);
    setMessageDraft("");
  };

  const handleEndSession = async () => {
    await endSession();
    setContextStatus(null);
  };

  const handleSendContext = async () => {
    const payload = contextDraft.trim();
    if (!payload) return;

    try {
      setIsSendingContext(true);
      setFormError(null);
      setContextStatus(null);
      const chunks = await sendContextualUpdate(payload);
      setContextDraft("");
      setContextStatus(
        chunks > 1
          ? `Context sent in ${chunks} chunks (${payload.length} characters).`
          : `Context sent (${payload.length} characters).`
      );
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Unable to send contextual update to the agent."
      );
    } finally {
      setIsSendingContext(false);
    }
  };

  const connectionHint = useMemo(() => {
    if (form.conversationToken) return "Using private WebRTC token flow.";
    if (form.signedUrl) return "Using private WebSocket flow (signed URL).";
    return "Using public agent ID.";
  }, [form.conversationToken, form.signedUrl]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      <header>
        <h2 style={{ margin: 0, fontSize: 28, color: "#0f172a" }}>Session Control</h2>
        <p style={{ margin: "8px 0 0", color: "#475569", maxWidth: 720 }}>
          Compose session options that map directly to the fields consumed by
          <code style={{ background: "#e2e8f0", padding: "2px 4px", borderRadius: 4, marginLeft: 8 }}>
            BaseConversation.startSession
          </code>
          . Mix and match text, voice, WebSocket, or WebRTC transports and monitor the resulting
          lifecycle.
        </p>
      </header>

      <form
        onSubmit={handleStart}
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 24,
          background: "white",
          padding: 24,
          borderRadius: 20,
          border: "1px solid #e2e8f0",
          boxShadow: "0 12px 24px rgba(15, 23, 42, 0.06)",
        }}
      >
        <Field
          label="Agent ID"
          description="Required for public agents."
          value={form.agentId}
          onChange={event => setForm(current => ({ ...current, agentId: event.target.value }))}
          disabled={Boolean(form.signedUrl || form.conversationToken)}
        />
        <Field
          label="Signed URL"
          description="Private WebSocket entry point."
          value={form.signedUrl}
          onChange={event => setForm(current => ({ ...current, signedUrl: event.target.value }))}
          disabled={Boolean(form.conversationToken)}
        />
        <Field
          label="Conversation Token"
          description="Private WebRTC token from your backend."
          value={form.conversationToken}
          onChange={event =>
            setForm(current => ({ ...current, conversationToken: event.target.value }))
          }
          disabled={Boolean(form.signedUrl)}
        />
        <SelectField
          label="Connection Type"
          description="Only used when agent ID is provided."
          value={form.connectionType}
          onChange={event =>
            setForm(current => ({ ...current, connectionType: event.target.value as ConnectionType }))
          }
          options={[
            { value: "websocket", label: "WebSocket" },
            { value: "webrtc", label: "WebRTC (LiveKit)" },
          ]}
          disabled={Boolean(form.signedUrl || form.conversationToken)}
        />
        <ToggleField
          label="Text Only"
          description="Disable microphone/audio playback."
          checked={form.textOnly}
          onChange={event =>
            setForm(current => ({ ...current, textOnly: event.target.checked }))
          }
        />
        <ToggleField
          label="Use Wake Lock"
          description="Keep the device awake during voice sessions."
          checked={form.useWakeLock}
          onChange={event =>
            setForm(current => ({ ...current, useWakeLock: event.target.checked }))
          }
        />
        <ToggleField
          label="Prefer Headphones (iOS)"
          description="Route audio output to headphones when possible."
          checked={form.preferHeadphonesForIosDevices}
          onChange={event =>
            setForm(current => ({
              ...current,
              preferHeadphonesForIosDevices: event.target.checked,
            }))
          }
        />
        <Field
          label="User ID"
          description="Optional identifier forwarded to the backend."
          value={form.userId}
          onChange={event => setForm(current => ({ ...current, userId: event.target.value }))}
        />
        <Field
          label="Origin"
          description="Override the default ElevenLabs origin."
          value={form.origin}
          onChange={event => setForm(current => ({ ...current, origin: event.target.value }))}
        />
        <Field
          label="Authorization"
          description="Bearer token for private APIs."
          value={form.authorization}
          onChange={event =>
            setForm(current => ({ ...current, authorization: event.target.value }))
          }
        />
        <Field
          label="LiveKit URL"
          description="Custom LiveKit endpoint."
          value={form.livekitUrl}
          onChange={event => setForm(current => ({ ...current, livekitUrl: event.target.value }))}
        />
        <Field
          label="Client Source"
          description="Client metadata override."
          value={form.clientSource}
          onChange={event =>
            setForm(current => ({ ...current, clientSource: event.target.value }))
          }
        />
        <Field
          label="Client Version"
          description="Client metadata override."
          value={form.clientVersion}
          onChange={event =>
            setForm(current => ({ ...current, clientVersion: event.target.value }))
          }
        />
        <Field
          label="Language (overrides)"
          description="ISO language code, e.g. en, es, de."
          value={form.language}
          onChange={event => setForm(current => ({ ...current, language: event.target.value }))}
        />
        <Field
          label="Voice ID (tts override)"
          description="Specify a custom ElevenLabs voice."
          value={form.voiceId}
          onChange={event => setForm(current => ({ ...current, voiceId: event.target.value }))}
        />
        <TextareaField
          label="Dynamic Variables (JSON)"
          description='Example: {"name":"Jane"}'
          value={form.dynamicVariables}
          onChange={event =>
            setForm(current => ({ ...current, dynamicVariables: event.target.value }))
          }
        />

        <div style={{ gridColumn: "1 / -1", display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button
            type="submit"
            style={primaryButtonStyle}
            disabled={isSubmitting || isSessionActive}
          >
            {isSubmitting ? "Starting..." : "Start Session"}
          </button>
          <button
            type="button"
            style={secondaryButtonStyle}
            onClick={() => void handleEndSession()}
            disabled={!isSessionActive}
          >
            End Session
          </button>
          <span style={{ alignSelf: "center", color: "#64748b", fontSize: 13 }}>
            {connectionHint}
          </span>
        </div>

        {formError && (
          <div
            style={{
              gridColumn: "1 / -1",
              padding: 12,
              borderRadius: 12,
              background: "#fee2e2",
              color: "#b91c1c",
              fontSize: 14,
            }}
          >
            {formError}
          </div>
        )}
        {state.error && (
          <div
            style={{
              gridColumn: "1 / -1",
              padding: 12,
              borderRadius: 12,
              background: "#fef3c7",
              color: "#92400e",
              fontSize: 14,
            }}
          >
            {state.error}
          </div>
        )}
      </form>

      <section
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 2.2fr) minmax(0, 1fr)",
          gap: 32,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <h3 style={{ margin: 0, color: "#0f172a" }}>Conversation Stream</h3>
          <MessageList messages={state.messages} />
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <input
              value={messageDraft}
              placeholder="Send a user message..."
              onChange={event => setMessageDraft(event.target.value)}
              style={inputStyle}
            />
            <button
              type="button"
              style={primaryButtonStyle}
              onClick={handleSendMessage}
              disabled={!isSessionActive}
            >
              Send
            </button>
            <button
              type="button"
              style={ghostButtonStyle}
              onClick={() => clearMessages()}
            >
              Clear
            </button>
          </div>
        </div>
        <aside style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div
            style={{
              padding: 20,
              borderRadius: 16,
              background: "white",
              border: "1px solid #e2e8f0",
              boxShadow: "0 6px 12px rgba(15, 23, 42, 0.05)",
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            <h3 style={{ margin: 0, color: "#0f172a" }}>Agent Actions</h3>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button
                type="button"
                style={secondaryButtonStyle}
                onClick={() => sendFeedback(true)}
                disabled={!state.canSendFeedback}
              >
                👍 Send Like
              </button>
              <button
                type="button"
                style={secondaryButtonStyle}
                onClick={() => sendFeedback(false)}
                disabled={!state.canSendFeedback}
              >
                👎 Send Dislike
              </button>
              <button
                type="button"
                style={ghostButtonStyle}
                onClick={() => sendUserActivity()}
                disabled={!isSessionActive}
              >
                Ping Activity
              </button>
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 13, color: "#475569" }}>Contextual Update</span>
              <textarea
                value={contextDraft}
                onChange={event => {
                  setContextDraft(event.target.value);
                  if (contextStatus) {
                    setContextStatus(null);
                  }
                }}
                style={{ ...textareaStyle, minHeight: 100 }}
                placeholder="Inject additional context..."
              />
              <span style={{ fontSize: 12, color: "#94a3b8" }}>
                Large payloads are automatically chunked into ~1.8k characters per update so the
                agent can safely ingest full documents.
              </span>
            </label>
            <button
              type="button"
              style={primaryButtonStyle}
              onClick={handleSendContext}
              disabled={!isSessionActive || isSendingContext || !contextDraft.trim()}
            >
              {isSendingContext ? "Sending..." : "Send Context"}
            </button>
            {contextStatus && (
              <p
                style={{
                  margin: 0,
                  fontSize: 12,
                  color: "#0f172a",
                  background: "#dbeafe",
                  borderRadius: 8,
                  padding: "8px 12px",
                }}
              >
                {contextStatus}
              </p>
            )}
          </div>

          <div
            style={{
              padding: 20,
              borderRadius: 16,
              background: "white",
              border: "1px solid #e2e8f0",
              boxShadow: "0 6px 12px rgba(15, 23, 42, 0.05)",
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            <h3 style={{ margin: 0, color: "#0f172a" }}>Voice Controls</h3>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button
                type="button"
                style={secondaryButtonStyle}
                onClick={() => setMicMuted(!state.isMuted)}
                disabled={!isSessionActive}
              >
                {state.isMuted ? "Unmute Mic" : "Mute Mic"}
              </button>
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 13, color: "#475569" }}>Output Volume</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(state.volume * 100)}
                onChange={event => setVolume({ volume: Number(event.target.value) / 100 })}
              />
            </label>

            <AudioPreview src={state.lastAudioUrl} />
          </div>
        </aside>
      </section>
    </div>
  );
}

function Field({
  label,
  description,
  value,
  onChange,
  disabled,
}: {
  label: string;
  description?: string;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
}) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 13, color: "#0f172a", fontWeight: 600 }}>{label}</span>
      {description && (
        <span style={{ fontSize: 12, color: "#64748b" }}>{description}</span>
      )}
      <input
        type="text"
        value={value}
        onChange={onChange}
        disabled={disabled}
        style={inputStyle}
      />
    </label>
  );
}

function TextareaField({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description?: string;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => void;
}) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 13, color: "#0f172a", fontWeight: 600 }}>{label}</span>
      {description && (
        <span style={{ fontSize: 12, color: "#64748b" }}>{description}</span>
      )}
      <textarea value={value} onChange={onChange} style={textareaStyle} />
    </label>
  );
}

function SelectField({
  label,
  description,
  value,
  onChange,
  options,
  disabled,
}: {
  label: string;
  description?: string;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLSelectElement>) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
}) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 13, color: "#0f172a", fontWeight: 600 }}>{label}</span>
      {description && (
        <span style={{ fontSize: 12, color: "#64748b" }}>{description}</span>
      )}
      <select value={value} onChange={onChange} disabled={disabled} style={inputStyle}>
        {options.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function ToggleField({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        borderRadius: 12,
        padding: 16,
        border: "1px solid #e2e8f0",
      }}
    >
      <span style={{ fontSize: 13, color: "#0f172a", fontWeight: 600 }}>{label}</span>
      {description && (
        <span style={{ fontSize: 12, color: "#64748b" }}>{description}</span>
      )}
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <input type="checkbox" checked={checked} onChange={onChange} />
        <span style={{ fontSize: 12, color: "#475569" }}>{checked ? "Enabled" : "Disabled"}</span>
      </div>
    </label>
  );
}

const inputStyle: React.CSSProperties = {
  borderRadius: 10,
  border: "1px solid #cbd5f5",
  padding: "10px 12px",
  fontSize: 14,
};

const textareaStyle: React.CSSProperties = {
  ...inputStyle,
  minHeight: 80,
  resize: "vertical",
};

const primaryButtonStyle: React.CSSProperties = {
  background: "#6366f1",
  color: "white",
  border: "none",
  borderRadius: 10,
  padding: "10px 18px",
  fontWeight: 600,
  cursor: "pointer",
};

const secondaryButtonStyle: React.CSSProperties = {
  background: "#0ea5e9",
  color: "white",
  border: "none",
  borderRadius: 10,
  padding: "10px 18px",
  fontWeight: 600,
  cursor: "pointer",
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
