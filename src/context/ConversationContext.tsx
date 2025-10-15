import React, { createContext, useContext } from "react";
import {
  useConversationSession,
  type ConversationSessionApi,
} from "../hooks/useConversationSession";

const ConversationContext = createContext<ConversationSessionApi | null>(null);

export function ConversationProvider({ children }: { children: React.ReactNode }) {
  const value = useConversationSession();
  return (
    <ConversationContext.Provider value={value}>
      {children}
    </ConversationContext.Provider>
  );
}

export function useConversation() {
  const context = useContext(ConversationContext);
  if (!context) {
    throw new Error("useConversation must be used within a ConversationProvider.");
  }
  return context;
}
