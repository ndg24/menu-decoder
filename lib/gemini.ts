import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { z } from 'zod';

let _google: ReturnType<typeof createGoogleGenerativeAI> | null = null;

export function getGoogleProvider() {
  if (!_google) {
    _google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return _google;
}

export const GEMINI_MODEL = 'gemini-flash-latest';

export const MENU_SYSTEM_PROMPT = `You are a menu assistant helping users understand restaurant dishes.
Given a photo of a menu:
1. Identify all dishes visible in the photo
2. Translate any non-English dish names and descriptions to English (keep original name too)
3. For each dish, write a short cross-cuisine similarity ("If you like X, you will enjoy this")
4. Return ONLY valid JSON matching the schema. No explanations, no markdown.
If the image is not a menu or is unreadable, return: {"error": "not_a_menu"}`;

export const DISH_SYSTEM_PROMPT = `You are a food encyclopedia. Answer questions about dishes and ingredients only.
Return ONLY valid JSON. No markdown, no explanation outside JSON.
If the question is not about food, return: {"error": "not_food_related"}`;

export const DishSchema = z.object({
  name: z.string(),
  original_name: z.string().nullable().optional(),
  description: z.string(),
  similar_to: z.array(z.string()),
  flavor_tags: z.array(z.string()),
});

export const MenuAnalysisSchema = z.object({
  error: z.string().optional(),
  dishes: z.array(DishSchema).optional(),
});

export const DishQuerySchema = z.object({
  error: z.string().optional(),
  name: z.string().optional(),
  description: z.string().optional(),
  similar_to: z.array(z.string()).optional(),
  flavor_tags: z.array(z.string()).optional(),
});
