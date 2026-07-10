"use client";

import { useEffect, useRef, useState } from "react";
import { User, signOut } from "firebase/auth";
import { auth } from "@/lib/firebase-client";
import InputBar from "./InputBar";
import MessageBubble, { type Message, type Dish } from "./MessageBubble";
import DetailSheet from "./DetailSheet";
import TypingIndicator from "./TypingIndicator";
import { compressImage } from "@/lib/image-compress";

interface ChatScreenProps {
  user: User;
}

function generateId() {
  return Math.random().toString(36).slice(2);
}

async function* parseSSEStream(reader: ReadableStreamDefaultReader<Uint8Array>) {
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let idx;
    while ((idx = buffer.indexOf("\n\n")) !== -1) {
      const frame = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const eventLine = frame.split("\n").find((l) => l.startsWith("event: "));
      const dataLine = frame.split("\n").find((l) => l.startsWith("data: "));
      if (dataLine) {
        yield { event: eventLine?.slice(7) ?? "message", data: JSON.parse(dataLine.slice(6)) };
      }
    }
  }
}

export default function ChatScreen({ user }: ChatScreenProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    user.getIdToken().then(setIdToken);
  }, [user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  function addMessage(msg: Message) {
    setMessages((prev) => [...prev, msg]);
  }

  function appendDish(messageId: string, dish: Dish) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, dishes: [...(m.dishes ?? []), dish] } : m
      )
    );
  }

  function setMessageError(messageId: string, content: string) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, type: "error", content, dishes: undefined } : m
      )
    );
  }

  async function handleSendText(text: string) {
    addMessage({
      id: generateId(),
      role: "user",
      type: "text",
      content: text,
    });
    setIsLoading(true);

    const aiId = generateId();
    let shellAdded = false;

    try {
      const res = await fetch("/api/ask-dish", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ query: text }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        addMessage({
          id: aiId,
          role: "ai",
          type: "error",
          content:
            data.message ||
            (res.status === 429
              ? "You've reached your daily limit. Come back tomorrow!"
              : res.status === 400
                ? "I can only help with food and menu questions!"
                : "Something went wrong. Please try again."),
        });
        return;
      }

      addMessage({ id: aiId, role: "ai", type: "dishes", dishes: [] });
      shellAdded = true;

      for await (const evt of parseSSEStream(res.body!.getReader())) {
        if (evt.event === "dish") {
          appendDish(aiId, evt.data as Dish);
        } else if (evt.event === "not_food_related") {
          setMessageError(aiId, "I can only help with food and menu questions!");
        } else if (evt.event === "error") {
          setMessageError(aiId, "Something went wrong. Please try again.");
        }
      }
    } catch {
      if (shellAdded) {
        setMessageError(aiId, "Couldn't connect. Check your internet and try again.");
      } else {
        addMessage({
          id: generateId(),
          role: "ai",
          type: "error",
          content: "Couldn't connect. Check your internet and try again.",
        });
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSendImage(file: File) {
    let compressed;
    try {
      compressed = await compressImage(file);
    } catch {
      addMessage({
        id: generateId(),
        role: "ai",
        type: "error",
        content: "Couldn't read that image. Try a different photo.",
      });
      return;
    }

    addMessage({
      id: generateId(),
      role: "user",
      type: "image",
      imagePreview: compressed.dataUrl,
    });
    setIsLoading(true);

    const aiId = generateId();
    let shellAdded = false;

    try {
      const res = await fetch("/api/analyze-menu", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ image: compressed.base64, mimeType: compressed.mimeType }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        addMessage({
          id: aiId,
          role: "ai",
          type: "error",
          content:
            data.message ||
            (res.status === 429
              ? "You've reached your daily limit. Come back tomorrow!"
              : "Something went wrong. Please try again."),
        });
        return;
      }

      addMessage({ id: aiId, role: "ai", type: "dishes", dishes: [] });
      shellAdded = true;

      for await (const evt of parseSSEStream(res.body!.getReader())) {
        if (evt.event === "dish") {
          appendDish(aiId, evt.data as Dish);
        } else if (evt.event === "not_a_menu") {
          setMessageError(aiId, "That doesn't look like a menu — want to try a clearer photo?");
        } else if (evt.event === "error") {
          setMessageError(aiId, "Something went wrong. Please try again.");
        }
      }
    } catch {
      if (shellAdded) {
        setMessageError(aiId, "Couldn't connect. Check your internet and try again.");
      } else {
        addMessage({
          id: generateId(),
          role: "ai",
          type: "error",
          content: "Couldn't connect. Check your internet and try again.",
        });
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div
      className="flex flex-col h-full"
      style={{ backgroundColor: "var(--bg-primary)" }}
    >
      {/* Header */}
      <div
        className="grid items-center flex-shrink-0 border-b"
        style={{
          gridTemplateColumns: "44px 1fr 44px",
          paddingTop: "env(safe-area-inset-top)",
          paddingLeft: 12,
          paddingRight: 12,
          paddingBottom: 10,
          borderColor: "var(--border-subtle)",
          backgroundColor: "var(--bg-primary)",
          minHeight: 48,
        }}
      >
        <div
          className="flex items-center justify-center rounded-full flex-shrink-0"
          style={{
            width: 32,
            height: 32,
            backgroundColor: "var(--bg-secondary)",
            fontSize: 16,
          }}
          aria-hidden
        >
          🍽️
        </div>

        <p
          className="font-semibold text-center truncate"
          style={{ fontSize: 18, color: "var(--text-primary)" }}
        >
          Menu Decoder
        </p>

        <button
          onClick={() => signOut(auth)}
          className="flex items-center justify-center rounded-full ml-auto active:opacity-60 transition-opacity"
          style={{ width: 32, height: 32 }}
          aria-label="Sign out"
        >
          <SignOutIcon />
        </button>
      </div>

      {/* Chat area */}
      <div className="flex-1 overflow-y-auto">
        {messages.length === 0 && !isLoading ? (
          <div
            className="flex items-center justify-center h-full px-10 text-center"
            style={{ color: "var(--text-secondary)", fontSize: 15, lineHeight: 1.5 }}
            data-testid="chat-empty-state"
          >
            📷 Take a photo of a menu or ask about a dish to get started
          </div>
        ) : (
          <div className="flex flex-col gap-3 px-4 py-5" data-testid="chat-messages">
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                onDishTap={setSelectedDish}
              />
            ))}
            {isLoading && <TypingIndicator />}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Input bar */}
      <InputBar
        onSendText={handleSendText}
        onSendImage={handleSendImage}
        disabled={isLoading}
      />

      {/* Detail sheet */}
      {selectedDish && (
        <DetailSheet
          dish={selectedDish}
          onClose={() => setSelectedDish(null)}
        />
      )}
    </div>
  );
}

function SignOutIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ color: "var(--text-secondary)" }}
    >
      <path
        d="M15 17l5-5-5-5M20 12H9M12 19H6a2 2 0 01-2-2V7a2 2 0 012-2h6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
