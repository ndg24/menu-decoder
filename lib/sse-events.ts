export interface StreamedDish {
  name: string;
  original_name?: string | null;
  description: string;
  similar_to: string[];
  flavor_tags: string[];
  image_url: string;
}

export type AnalyzeMenuEvent =
  | { event: 'dish'; data: StreamedDish }
  | { event: 'done'; data: { count: number } }
  | { event: 'not_a_menu'; data: Record<string, never> }
  | { event: 'error'; data: { message: string } };

export type AskDishEvent =
  | { event: 'dish'; data: StreamedDish }
  | { event: 'done'; data: Record<string, never> }
  | { event: 'not_food_related'; data: Record<string, never> }
  | { event: 'error'; data: { message: string } };
