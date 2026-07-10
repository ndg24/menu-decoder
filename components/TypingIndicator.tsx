"use client";

export default function TypingIndicator() {
  return (
    <div className="flex w-full bubble-enter" data-testid="typing-indicator">
      <div
        className="flex items-center gap-1.5 rounded-[20px] px-4 py-3 self-start"
        style={{ backgroundColor: "var(--bubble-ai)" }}
      >
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="w-2 h-2 rounded-full"
            style={{
              backgroundColor: "var(--text-secondary)",
              animation: "dot-bounce 1.2s infinite",
              animationDelay: `${i * 0.15}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
