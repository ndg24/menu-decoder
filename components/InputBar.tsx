"use client";

import { useRef, useState } from "react";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";

interface InputBarProps {
  onSendText: (text: string) => void;
  onSendImage: (file: File) => void;
  disabled: boolean;
}

export default function InputBar({
  onSendText,
  onSendImage,
  disabled,
}: InputBarProps) {
  const [text, setText] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function autoGrow() {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  }

  const { isListening, isSupported, start, stop } = useSpeechRecognition({
    onResult: (transcript) => {
      setText((prev) => (prev ? `${prev} ${transcript}` : transcript).slice(0, 300));
      requestAnimationFrame(autoGrow);
    },
  });

  function handleMicClick() {
    if (isListening) {
      stop();
    } else {
      start();
    }
  }

  function handleSend() {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSendText(trimmed);
    setText("");
    requestAnimationFrame(autoGrow);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      onSendImage(file);
    }
    e.target.value = "";
  }

  const canSend = text.trim().length > 0 && !disabled;
  const showCounter = text.length > 250;

  return (
    <div
      className="flex-shrink-0 border-t"
      style={{
        backgroundColor: "var(--input-bar-bg)",
        borderColor: "var(--border-subtle)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <div className="flex items-end gap-2 px-3 py-2.5">
        {/* Camera button */}
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled}
          className="w-9 h-9 flex items-center justify-center rounded-full flex-shrink-0 active:opacity-60 disabled:opacity-40 transition-opacity"
          style={{ backgroundColor: "var(--bg-secondary)" }}
          aria-label="Attach photo"
          data-testid="input-bar-camera-button"
        >
          <CameraIcon />
        </button>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileChange}
          data-testid="input-bar-file-input"
        />

        {/* Mic button */}
        {isSupported && (
          <button
            onClick={handleMicClick}
            disabled={disabled}
            className="w-9 h-9 flex items-center justify-center rounded-full flex-shrink-0 active:opacity-60 disabled:opacity-40 transition-opacity"
            style={{
              backgroundColor: isListening ? "var(--bubble-user)" : "var(--bg-secondary)",
              animation: isListening ? "mic-pulse 1.2s infinite" : undefined,
            }}
            aria-label={isListening ? "Stop listening" : "Ask by voice"}
            data-testid="input-bar-mic-button"
          >
            <MicIcon active={isListening} />
          </button>
        )}

        {/* Text input */}
        <div className="flex-1 flex flex-col">
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => {
              setText(e.target.value.slice(0, 300));
              autoGrow();
            }}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder={isListening ? "Listening…" : "Ask about a dish or ingredient…"}
            data-testid="input-bar-textarea"
            className="w-full resize-none rounded-[20px] px-4 py-2 outline-none disabled:opacity-50"
            style={{
              backgroundColor: "var(--bg-primary)",
              color: "var(--text-primary)",
              fontSize: 16,
              lineHeight: 1.4,
              border: "1px solid var(--border-subtle)",
              maxHeight: 120,
            }}
          />
          {showCounter && (
            <p
              className="text-right pr-2 mt-0.5"
              style={{ fontSize: 11, color: "var(--text-secondary)" }}
            >
              {text.length}/300
            </p>
          )}
        </div>

        {/* Send button */}
        <button
          onClick={handleSend}
          disabled={!canSend}
          className="w-9 h-9 flex items-center justify-center rounded-full flex-shrink-0 active:opacity-70 disabled:opacity-40 transition-opacity"
          style={{ backgroundColor: "var(--bubble-user)" }}
          aria-label="Send"
          data-testid="input-bar-send-button"
        >
          <ArrowUpIcon />
        </button>
      </div>
    </div>
  );
}

function CameraIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ color: "var(--text-secondary)" }}
    >
      <path
        d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="12"
        cy="13"
        r="4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MicIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ color: active ? "white" : "var(--text-secondary)" }}
    >
      <path
        d="M12 15a3 3 0 003-3V6a3 3 0 10-6 0v6a3 3 0 003 3z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19 11a7 7 0 01-14 0M12 18v3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ArrowUpIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M12 19V5M5 12l7-7 7 7"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
