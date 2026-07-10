"use client";

import { useRef } from "react";
import type { Dish } from "./DishCard";

interface DetailSheetProps {
  dish: Dish;
  onClose: () => void;
}

export default function DetailSheet({ dish, onClose }: DetailSheetProps) {
  const touchStartY = useRef<number | null>(null);

  function handleTouchStart(e: React.TouchEvent) {
    touchStartY.current = e.touches[0].clientY;
  }

  function handleTouchMove(e: React.TouchEvent) {
    if (touchStartY.current === null) return;
    const delta = e.touches[0].clientY - touchStartY.current;
    if (delta > 80) {
      onClose();
      touchStartY.current = null;
    }
  }

  function handleTouchEnd() {
    touchStartY.current = null;
  }

  return (
    <div className="fixed inset-0 z-50" data-testid="detail-sheet">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
        data-testid="detail-sheet-backdrop"
      />

      {/* Sheet */}
      <div
        className="absolute bottom-0 left-0 right-0 rounded-t-3xl flex flex-col sheet-enter"
        style={{
          backgroundColor: "var(--sheet-bg)",
          height: "55vh",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Drag handle */}
        <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto mt-3 mb-1 flex-shrink-0" />

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full active:opacity-60"
          style={{ backgroundColor: "var(--tag-bg)" }}
          aria-label="Close"
          data-testid="detail-sheet-close"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M1 1l12 12M13 1L1 13"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-5 pb-4">
          {/* Image */}
          {dish.image_url ? (
            <img
              src={dish.image_url}
              alt={dish.name}
              className="w-full object-cover rounded-xl"
              style={{ height: 192 }}
            />
          ) : (
            <div
              className="w-full rounded-xl flex items-center justify-center"
              style={{
                height: 192,
                backgroundColor: "var(--bg-secondary)",
                fontSize: 64,
              }}
            >
              🍽️
            </div>
          )}

          {/* Dish name */}
          <h2
            className="font-bold mt-3"
            style={{ fontSize: 20, color: "var(--text-primary)" }}
          >
            {dish.name}
          </h2>

          {/* Original name */}
          {dish.original_name && (
            <p style={{ fontSize: 14, color: "var(--text-secondary)" }}>
              {dish.original_name}
            </p>
          )}

          {/* Description */}
          <p
            className="mt-2 leading-relaxed"
            style={{ fontSize: 15, color: "var(--text-primary)" }}
          >
            {dish.description}
          </p>

          {/* Similar to */}
          {(dish.similar_to ?? []).length > 0 && (
            <div className="mt-4">
              <p
                className="mb-2"
                style={{ fontSize: 13, color: "var(--text-secondary)" }}
              >
                If you like…
              </p>
              <div className="flex flex-wrap gap-2">
                {(dish.similar_to ?? []).map((item) => (
                  <span
                    key={item}
                    className="rounded-full px-3 py-1"
                    style={{
                      fontSize: 13,
                      backgroundColor: "var(--tag-bg)",
                      color: "var(--tag-text)",
                    }}
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Flavor tags */}
          {(dish.flavor_tags ?? []).length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {(dish.flavor_tags ?? []).map((tag) => (
                <span
                  key={tag}
                  className="rounded-full px-3 py-1"
                  style={{
                    fontSize: 13,
                    backgroundColor: "var(--tag-bg)",
                    color: "var(--tag-text)",
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
