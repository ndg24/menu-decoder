"use client";

interface Dish {
  name: string;
  original_name?: string | null;
  description: string;
  similar_to: string[];
  flavor_tags: string[];
  image_url?: string;
}

interface DishCardProps {
  dish: Dish;
  onTap: (dish: Dish) => void;
  showDivider?: boolean;
}

export default function DishCard({ dish, onTap, showDivider }: DishCardProps) {
  return (
    <>
      {showDivider && (
        <div
          className="h-px w-full my-1"
          style={{ backgroundColor: "var(--tag-bg)" }}
        />
      )}
      <div
        className="flex items-center gap-3 cursor-pointer py-2 active:opacity-70 transition-opacity"
        onClick={() => onTap(dish)}
        data-testid="dish-card"
      >
        {/* Thumbnail */}
        <div className="flex-shrink-0" data-testid="dish-card-thumbnail">
          {dish.image_url ? (
            <img
              src={dish.image_url}
              alt={dish.name}
              className="rounded-xl object-cover"
              style={{ width: 56, height: 56 }}
            />
          ) : (
            <div
              className="flex items-center justify-center rounded-xl"
              style={{
                width: 56,
                height: 56,
                backgroundColor: "var(--tag-bg)",
                fontSize: 28,
              }}
            >
              🍽️
            </div>
          )}
        </div>

        {/* Text */}
        <div className="flex-1 min-w-0">
          <p className="font-semibold truncate" style={{ fontSize: 15 }} data-testid="dish-card-name">
            {dish.name}
          </p>

          {dish.similar_to?.[0] && (
            <p
              className="italic truncate"
              style={{ fontSize: 13, color: "var(--text-secondary)" }}
            >
              Like {dish.similar_to[0]}
            </p>
          )}

          {(dish.flavor_tags ?? []).length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {(dish.flavor_tags ?? []).slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="rounded-full px-2 py-0.5"
                  style={{
                    fontSize: 12,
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
    </>
  );
}

export type { Dish };
