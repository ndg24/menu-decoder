"use client";

import DishCard, { type Dish } from "./DishCard";

interface Message {
  id: string;
  role: "user" | "ai";
  type: "text" | "image" | "dishes" | "error";
  content?: string;
  imagePreview?: string;
  dishes?: Dish[];
}

interface MessageBubbleProps {
  message: Message;
  onDishTap: (dish: Dish) => void;
}

export default function MessageBubble({
  message,
  onDishTap,
}: MessageBubbleProps) {
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <div
        className="flex w-full justify-end bubble-enter"
        data-testid="message-bubble"
        data-message-role="user"
        data-message-type={message.type}
      >
        {message.type === "image" && message.imagePreview ? (
          <img
            src={message.imagePreview}
            alt="Menu photo"
            className="rounded-[20px] object-cover"
            style={{ maxWidth: 200, maxHeight: 260 }}
          />
        ) : (
          <div
            className="rounded-[20px] px-4 py-3 max-w-[75%]"
            style={{
              backgroundColor: "var(--bubble-user)",
              color: "var(--bubble-user-text)",
              fontSize: 16,
              lineHeight: 1.4,
            }}
          >
            {message.content}
          </div>
        )}
      </div>
    );
  }

  // AI messages
  return (
    <div
      className="flex w-full justify-start bubble-enter"
      data-testid="message-bubble"
      data-message-role="ai"
      data-message-type={message.type}
    >
      <div
        className="rounded-[20px] px-4 py-3 max-w-[85%]"
        style={{
          backgroundColor: "var(--bubble-ai)",
          color: "var(--bubble-ai-text)",
          fontSize: 16,
          lineHeight: 1.4,
        }}
      >
        {message.type === "error" && <p>{message.content}</p>}

        {message.type === "dishes" && message.dishes && (
          <div className="flex flex-col">
            {message.dishes.map((dish, idx) => (
              <DishCard
                key={dish.name + idx}
                dish={dish}
                onTap={onDishTap}
                showDivider={idx > 0}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export type { Message, Dish };
