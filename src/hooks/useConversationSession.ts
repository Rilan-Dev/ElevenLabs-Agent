import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Conversation,
  type Mode,
  type PartialOptions,
  type Role,
  type Status,
} from "../Converstion";
import type {
  ConnectionType,
  DisconnectionDetails,
} from "../utils/BaseConnection";

export type ConversationMessage = {
  id: number;
  source: Role;
  text: string;
  timestamp: number;
  isLocal?: boolean;
  isContext?: boolean;
};

export type ConversationEvent = {
  id: number;
  label: string;
  payload?: unknown;
  timestamp: number;
  level: "info" | "debug" | "error";
};

type StartSessionOptions = PartialOptions;

type SetVolumeArgs = {
  volume: number;
};

export interface ConversationSessionState {
  status: Status;
  mode: Mode;
  conversationId?: string;
  canSendFeedback: boolean;
  messages: ConversationMessage[];
  events: ConversationEvent[];
  lastAudioUrl?: string;
  vadScore?: number;
  error?: string;
  isMuted: boolean;
  connectionType?: ConnectionType;
  inputVolume: number;
  outputVolume: number;
  volume: number;
}

export interface ConversationSessionApi {
  state: ConversationSessionState;
  startSession: (options: StartSessionOptions) => Promise<void>;
  endSession: () => Promise<void>;
  sendUserMessage: (text: string) => void;
  sendContextualUpdate: (text: string) => Promise<number>;
  sendFeedback: (like: boolean) => void;
  sendUserActivity: () => void;
  setMicMuted: (muted: boolean) => void;
  setVolume: (args: SetVolumeArgs) => void;
  clearMessages: () => void;
  clearEvents: () => void;
}

const MAX_ENTRIES = 500;
const DEFAULT_CONTEXT_CHUNK_SIZE = 1800;

function chunkContext(text: string, chunkSize = DEFAULT_CONTEXT_CHUNK_SIZE) {
  const normalized = text.replace(/\r\n/g, "\n");
  if (normalized.length <= chunkSize) {
    return [normalized];
  }

  const chunks: string[] = [];
  let pointer = 0;

  while (pointer < normalized.length) {
    const upperBound = Math.min(pointer + chunkSize, normalized.length);
    let sliceEnd = upperBound;

    if (upperBound < normalized.length) {
      const lastNewline = normalized.lastIndexOf("\n", upperBound - 1);
      if (lastNewline > pointer + chunkSize * 0.5) {
        sliceEnd = lastNewline + 1;
      }
    }

    if (sliceEnd <= pointer) {
      sliceEnd = upperBound;
    }

    const piece = normalized.slice(pointer, sliceEnd);
    const cleaned = piece.trim();
    if (cleaned) {
      chunks.push(cleaned);
    }
    pointer = sliceEnd;
  }

  return chunks;
}

export function useConversationSession(): ConversationSessionApi {
  const conversationRef = useRef<Conversation | null>(null);
  const audioUrlRef = useRef<string | undefined>(null);
  const animationFrameRef = useRef<number | null>(null);
  const messageIdRef = useRef(0);
  const eventIdRef = useRef(0);

  const [status, setStatus] = useState<Status>("disconnected");
  const [mode, setMode] = useState<Mode>("listening");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [canSendFeedback, setCanSendFeedback] = useState(false);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [events, setEvents] = useState<ConversationEvent[]>([]);
  const [lastAudioUrl, setLastAudioUrl] = useState<string | undefined>();
  const [vadScore, setVadScore] = useState<number | undefined>();
  const [error, setError] = useState<string | undefined>();
  const [isMuted, setIsMuted] = useState(false);
  const [connectionType, setConnectionType] = useState<ConnectionType | undefined>();
  const [inputVolume, setInputVolume] = useState(0);
  const [outputVolume, setOutputVolume] = useState(0);
  const [volumeSetting, setVolumeSetting] = useState(1);

  const cleanupAudioUrl = useCallback(() => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = undefined;
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanupAudioUrl();
      if (animationFrameRef.current != null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [cleanupAudioUrl]);

  const stopVolumeTracking = useCallback(() => {
    if (animationFrameRef.current != null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  }, []);

  const pushEvent = useCallback(
    (event: Omit<ConversationEvent, "id" | "timestamp"> & { timestamp?: number }) => {
      const newEvent: ConversationEvent = {
        id: ++eventIdRef.current,
        timestamp: event.timestamp ?? Date.now(),
        ...event,
      };
      setEvents(prev => {
        const next = [...prev, newEvent];
        if (next.length > MAX_ENTRIES) {
          next.shift();
        }
        return next;
      });
    },
    []
  );

  const updateVolumes = useCallback(() => {
    const conversation = conversationRef.current;
    if (!conversation || typeof window === "undefined" || typeof requestAnimationFrame !== "function") {
      return;
    }

    try {
      const nextInput = conversation.getInputVolume?.() ?? 0;
      const nextOutput = conversation.getOutputVolume?.() ?? 0;
      setInputVolume(nextInput);
      setOutputVolume(nextOutput);
    } catch (err) {
      // ignore audio sampling issues
    }

    animationFrameRef.current = requestAnimationFrame(updateVolumes);
  }, []);

  const appendMessage = useCallback((prev: ConversationMessage[], message: ConversationMessage) => {
    const next = [...prev, message];
    if (next.length > MAX_ENTRIES) {
      next.shift();
    }
    return next;
  }, []);

  const resetStateBeforeStart = useCallback(() => {
    messageIdRef.current = 0;
    eventIdRef.current = 0;
    setMessages([]);
    setEvents([]);
    setError(undefined);
    setConversationId(undefined);
    setLastAudioUrl(undefined);
    setCanSendFeedback(false);
    setMode("listening");
    setVadScore(undefined);
    setIsMuted(false);
    setConnectionType(undefined);
    setVolumeSetting(1);
    cleanupAudioUrl();
  }, [cleanupAudioUrl]);

  const handleDisconnect = useCallback(
    (details: DisconnectionDetails) => {
      stopVolumeTracking();
      conversationRef.current = null;
      setStatus("disconnected");
      pushEvent({
        label: "disconnected",
        payload: details,
        level: details.reason === "error" ? "error" : "info",
      });
    },
    [pushEvent, stopVolumeTracking]
  );

  const startSession = useCallback(
    async (options: StartSessionOptions) => {
      if (
        !options.agentId &&
        !options.signedUrl &&
        !options.conversationToken
      ) {
        throw new Error(
          "Provide either an agentId, signedUrl, or conversationToken to start a session."
        );
      }

      if (conversationRef.current) {
        await conversationRef.current.endSession();
        conversationRef.current = null;
      }

      resetStateBeforeStart();
      setStatus("connecting");

      const userCallbacks = {
        onConnect: options.onConnect,
        onStatusChange: options.onStatusChange,
        onModeChange: options.onModeChange,
        onMessage: options.onMessage,
        onAudio: options.onAudio,
        onError: options.onError,
        onDisconnect: options.onDisconnect,
        onDebug: options.onDebug,
        onCanSendFeedbackChange: options.onCanSendFeedbackChange,
        onVadScore: options.onVadScore,
      };

      const resolvedConnectionType: ConnectionType | undefined =
        options.connectionType ??
        (options.conversationToken
          ? "webrtc"
          : options.signedUrl
          ? "websocket"
          : options.connectionType);

      const startOptions: PartialOptions = {
        ...options,
        onConnect: payload => {
          setConversationId(payload.conversationId);
          pushEvent({
            label: "connected",
            level: "info",
            payload,
          });
          userCallbacks.onConnect?.(payload);
        },
        onStatusChange: payload => {
          setStatus(payload.status);
          pushEvent({
            label: "status_change",
            payload,
            level: "info",
          });
          userCallbacks.onStatusChange?.(payload);
        },
        onModeChange: payload => {
          setMode(payload.mode);
          pushEvent({
            label: "mode_change",
            payload,
            level: "info",
          });
          userCallbacks.onModeChange?.(payload);
        },
        onMessage: payload => {
          if (payload.source === "user") {
            setMessages(prev => {
              const duplicateIndex = prev.findIndex(
                msg =>
                  msg.source === "user" &&
                  msg.isLocal &&
                  msg.text === payload.message
              );
              if (duplicateIndex !== -1) {
                const next = [...prev];
                next[duplicateIndex] = {
                  ...next[duplicateIndex],
                  isLocal: false,
                };
                return next;
              }

              return appendMessage(prev, {
                id: ++messageIdRef.current,
                source: payload.source,
                text: payload.message,
                timestamp: Date.now(),
              });
            });
          } else {
            setMessages(prev =>
              appendMessage(prev, {
                id: ++messageIdRef.current,
                source: payload.source,
                text: payload.message,
                timestamp: Date.now(),
              })
            );
          }
          userCallbacks.onMessage?.(payload);
        },
        onAudio: base64Audio => {
          cleanupAudioUrl();
          const audioUrl = `data:audio/mpeg;base64,${base64Audio}`;
          setLastAudioUrl(audioUrl);
          audioUrlRef.current = audioUrl;
          pushEvent({
            label: "audio_chunk",
            payload: { size: base64Audio.length },
            level: "debug",
          });
          userCallbacks.onAudio?.(base64Audio);
        },
        onError: (message, context) => {
          setError(message);
          pushEvent({
            label: "error",
            payload: { message, context },
            level: "error",
          });
          userCallbacks.onError?.(message, context);
        },
        onDisconnect: details => {
          handleDisconnect(details);
          userCallbacks.onDisconnect?.(details);
        },
        onDebug: info => {
          pushEvent({
            label: "debug",
            payload: info,
            level: "debug",
          });
          userCallbacks.onDebug?.(info);
        },
        onCanSendFeedbackChange: payload => {
          setCanSendFeedback(payload.canSendFeedback);
          userCallbacks.onCanSendFeedbackChange?.(payload);
        },
        onVadScore: payload => {
          setVadScore(payload.vadScore);
          userCallbacks.onVadScore?.(payload);
        },
      };

      try {
        const conversation = await Conversation.startSession(startOptions);
        conversationRef.current = conversation;
        setConnectionType(resolvedConnectionType);
        if (typeof requestAnimationFrame === "function") {
          animationFrameRef.current = requestAnimationFrame(updateVolumes);
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to start session.";
        setError(message);
        setStatus("disconnected");
        pushEvent({
          label: "start_failed",
          payload: { message },
          level: "error",
        });
        throw err;
      }
    },
    [appendMessage, cleanupAudioUrl, handleDisconnect, pushEvent, resetStateBeforeStart, updateVolumes]
  );

  const endSession = useCallback(async () => {
    const conversation = conversationRef.current;
    if (!conversation) return;
    try {
      await conversation.endSession();
    } finally {
      conversationRef.current = null;
      setStatus("disconnected");
      pushEvent({
        label: "end_session",
        level: "info",
      });
      stopVolumeTracking();
    }
  }, [pushEvent]);

  const sendUserMessage = useCallback((text: string) => {
    if (!text.trim()) return;
    const conversation = conversationRef.current;
    if (!conversation) {
      setError("Cannot send message – session is not active.");
      return;
    }
    conversation.sendUserMessage(text);
    setMessages(prev =>
      appendMessage(prev, {
        id: ++messageIdRef.current,
        source: "user",
        text,
        timestamp: Date.now(),
        isLocal: true,
      })
    );
  }, [appendMessage]);

  const sendContextualUpdate = useCallback(
    async (text: string) => {
      const normalized = text.trim();
      if (!normalized) return 0;

      const conversation = conversationRef.current;
      if (!conversation) {
        const message = "Cannot send contextual update – session is not active.";
        setError(message);
        pushEvent({
          label: "contextual_update_error",
          payload: { message, preview: normalized.slice(0, 200) },
          level: "error",
        });
        throw new Error(message);
      }

      const chunks = chunkContext(normalized, DEFAULT_CONTEXT_CHUNK_SIZE);
      const messagesForAppend: ConversationMessage[] = [];

      try {
        chunks.forEach((chunk, index) => {
          conversation.sendContextualUpdate(chunk);
          messagesForAppend.push({
            id: ++messageIdRef.current,
            source: "user",
            text: chunk,
            timestamp: Date.now(),
            isContext: true,
            isLocal: false,
          });
          pushEvent({
            label: "contextual_update_chunk",
            payload: {
              size: chunk.length,
              chunkIndex: index + 1,
              totalChunks: chunks.length,
            },
            level: "info",
          });
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Failed to send contextual update to the agent.";
        setError(message);
        pushEvent({
          label: "contextual_update_error",
          payload: { message, preview: normalized.slice(0, 200) },
          level: "error",
        });
        throw error;
      }

      setMessages(prev => {
        let next = prev;
        messagesForAppend.forEach(message => {
          next = appendMessage(next, message);
        });
        return next;
      });

      pushEvent({
        label: "contextual_update",
        payload: {
          totalChunks: chunks.length,
          totalChars: normalized.length,
        },
        level: "info",
      });

      return chunks.length;
    },
    [appendMessage, pushEvent]
  );

  const sendFeedback = useCallback(
    (like: boolean) => {
      if (!canSendFeedback) {
        setError("Feedback already sent for the latest response.");
        return;
      }
      conversationRef.current?.sendFeedback(like);
      pushEvent({
        label: "feedback",
        payload: { like },
        level: "info",
      });
    },
    [canSendFeedback, pushEvent]
  );

  const sendUserActivity = useCallback(() => {
    conversationRef.current?.sendUserActivity();
    pushEvent({
      label: "user_activity",
      level: "info",
    });
  }, [pushEvent]);

  const setMicMuted = useCallback(
    (muted: boolean) => {
      conversationRef.current?.setMicMuted(muted);
      setIsMuted(muted);
      pushEvent({
        label: "mic_toggle",
        payload: { muted },
        level: "info",
      });
    },
    [pushEvent]
  );

  const setVolume = useCallback((args: SetVolumeArgs) => {
    conversationRef.current?.setVolume(args);
    setVolumeSetting(args.volume);
    pushEvent({
      label: "volume_change",
      payload: args,
      level: "info",
    });
  }, [pushEvent]);

  const clearMessages = useCallback(() => {
    setMessages([]);
    pushEvent({
      label: "clear_messages",
      level: "info",
    });
  }, [pushEvent]);

  const clearEvents = useCallback(() => {
    setEvents([]);
  }, []);

  const state = useMemo<ConversationSessionState>(
    () => ({
      status,
      mode,
      conversationId,
      canSendFeedback,
      messages,
      events,
      lastAudioUrl,
      vadScore,
      error,
      isMuted,
      connectionType,
      inputVolume,
      outputVolume,
      volume: volumeSetting,
    }),
    [
      status,
      mode,
      conversationId,
      canSendFeedback,
      messages,
      events,
      lastAudioUrl,
      vadScore,
      error,
      isMuted,
      connectionType,
      inputVolume,
      outputVolume,
      volumeSetting,
    ]
  );

  return {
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
    clearEvents,
  };
}
