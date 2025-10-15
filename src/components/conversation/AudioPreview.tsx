import React from "react";

type AudioPreviewProps = {
  src?: string;
};

export function AudioPreview({ src }: AudioPreviewProps) {
  if (!src) {
    return (
      <div
        style={{
          padding: 16,
          borderRadius: 12,
          border: "1px dashed #cbd5f5",
          color: "#475569",
          background: "white",
        }}
      >
        Agent audio will appear here when voice responses are emitted.
      </div>
    );
  }

  return (
    <div
      style={{
        padding: 16,
        borderRadius: 12,
        border: "1px solid #e2e8f0",
        background: "white",
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      <span style={{ fontSize: 13, color: "#64748b" }}>
        Latest audio chunk ({Math.round(src.length / 1024)} KB data URI)
      </span>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio controls src={src} style={{ width: "100%" }} />
    </div>
  );
}
