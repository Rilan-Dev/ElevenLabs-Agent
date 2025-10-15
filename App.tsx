import React from "react";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import { ConversationProvider } from "./src/context/ConversationContext";
import { DashboardPage } from "./src/pages/DashboardPage";
import { DocumentationPage } from "./src/pages/DocumentationPage";
import { EventLogPage } from "./src/pages/EventLogPage";
import { SessionPage } from "./src/pages/SessionPage";

export default function App() {
  return (
    <ConversationProvider>
      <BrowserRouter>
        <AppLayout />
      </BrowserRouter>
    </ConversationProvider>
  );
}

function AppLayout() {
  const location = useLocation();

  return (
    <div style={{ display: "flex", minHeight: "100vh", fontFamily: "Inter, system-ui, sans-serif" }}>
      <aside
        style={{
          width: 256,
          background: "#0f172a",
          color: "white",
          padding: "32px 20px",
        }}
      >
        <header style={{ marginBottom: 32 }}>
          <h1 style={{ fontSize: 22, margin: 0 }}>ElevenLabs Agent</h1>
          <p style={{ opacity: 0.75, margin: "4px 0 0" }}>Developer Console</p>
        </header>
        <nav>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            <NavItem label="Dashboard" href="/" activePath={location.pathname} />
            <NavItem label="Session" href="/session" activePath={location.pathname} />
            <NavItem label="Events" href="/events" activePath={location.pathname} />
            <NavItem label="Documentation" href="/docs" activePath={location.pathname} />
          </ul>
        </nav>
      </aside>
      <main style={{ flex: 1, padding: 40, background: "#f8fafc" }}>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/session" element={<SessionPage />} />
          <Route path="/events" element={<EventLogPage />} />
          <Route path="/docs" element={<DocumentationPage />} />
        </Routes>
      </main>
    </div>
  );
}

function NavItem({
  label,
  href,
  activePath,
}: {
  label: string;
  href: string;
  activePath: string;
}) {
  const isActive = activePath === href;
  return (
    <li style={{ marginBottom: 12 }}>
      <Link
        to={href}
        style={{
          ...linkStyle,
          backgroundColor: isActive ? "rgba(148, 163, 184, 0.24)" : "transparent",
        }}
      >
        {label}
      </Link>
    </li>
  );
}

const linkStyle: React.CSSProperties = {
  color: "white",
  textDecoration: "none",
  fontSize: 16,
  padding: "10px 14px",
  borderRadius: 10,
  display: "block",
  fontWeight: 500,
};
