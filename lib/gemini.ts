import { GoogleGenAI, Type } from '@google/genai';

let client: GoogleGenAI | null = null;

export function getGemini(): GoogleGenAI {
  if (!client) {
    client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return client;
}

export const GEMINI_MODEL = 'gemini-flash-latest';

export const MENU_SYSTEM_PROMPT = `You are a menu assistant helping users understand restaurant dishes.
Given a photo of a menu:
1. Identify all dishes visible in the photo
2. Translate any non-English dish names and descriptions to English (keep original name too)
3. For each dish, write a short cross-cuisine similarity ("If you like X, you will enjoy this")
4. Return ONLY valid JSON matching the schema. No explanations, no markdown.
If the image is not a menu or is unreadable, return: {"error": "not_a_menu"}

Return schema:
{
  "dishes": [{
    "name": "string",
    "original_name": "string | null",
    "description": "string (max 2 sentences)",
    "similar_to": ["string", "string"],
    "flavor_tags": ["string"]
  }]
}`;

export const DISH_SYSTEM_PROMPT = `You are a food encyclopedia. Answer questions about dishes and ingredients only.
Return ONLY valid JSON. No markdown, no explanation outside JSON.
If the question is not about food, return: {"error": "not_food_related"}

Return schema:
{
  "name": "string",
  "description": "string (max 3 sentences)",
  "similar_to": ["string", "string"],
  "flavor_tags": ["string"]
}`;

export const MENU_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    error: { type: Type.STRING },
    dishes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          original_name: { type: Type.STRING, nullable: true },
          description: { type: Type.STRING },
          similar_to: { type: Type.ARRAY, items: { type: Type.STRING } },
          flavor_tags: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['name', 'description', 'similar_to', 'flavor_tags'],
      },
    },
  },
};

export const DISH_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    error: { type: Type.STRING },
    name: { type: Type.STRING },
    description: { type: Type.STRING },
    similar_to: { type: Type.ARRAY, items: { type: Type.STRING } },
    flavor_tags: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
};
