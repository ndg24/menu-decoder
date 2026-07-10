import { describe, it, expect } from 'vitest';
import {
  getGoogleProvider,
  GEMINI_MODEL,
  MENU_SYSTEM_PROMPT,
  DISH_SYSTEM_PROMPT,
  DishSchema,
  MenuAnalysisSchema,
  DishQuerySchema,
} from './gemini';

describe('getGoogleProvider', () => {
  it('returns the same provider instance on repeated calls (lazy singleton)', () => {
    expect(getGoogleProvider()).toBe(getGoogleProvider());
  });
});

describe('GEMINI_MODEL', () => {
  it('is a non-empty model id string', () => {
    expect(typeof GEMINI_MODEL).toBe('string');
    expect(GEMINI_MODEL.length).toBeGreaterThan(0);
  });
});

describe('prompts', () => {
  it('menu prompt instructs the not_a_menu sentinel error', () => {
    expect(MENU_SYSTEM_PROMPT).toContain('not_a_menu');
  });

  it('dish prompt instructs the not_food_related sentinel error', () => {
    expect(DISH_SYSTEM_PROMPT).toContain('not_food_related');
  });
});

describe('DishSchema', () => {
  it('accepts a fully-formed dish', () => {
    const result = DishSchema.safeParse({
      name: 'Pad Thai',
      original_name: null,
      description: 'Stir-fried rice noodles.',
      similar_to: ['Chow mein'],
      flavor_tags: ['savory'],
    });
    expect(result.success).toBe(true);
  });

  it('rejects a dish missing a required field', () => {
    const result = DishSchema.safeParse({
      name: 'Pad Thai',
      similar_to: ['Chow mein'],
      flavor_tags: ['savory'],
    });
    expect(result.success).toBe(false);
  });

  it('allows original_name to be omitted or null', () => {
    expect(
      DishSchema.safeParse({ name: 'Miso', description: 'd', similar_to: [], flavor_tags: [] }).success
    ).toBe(true);
    expect(
      DishSchema.safeParse({ name: 'Miso', original_name: null, description: 'd', similar_to: [], flavor_tags: [] })
        .success
    ).toBe(true);
  });
});

describe('MenuAnalysisSchema', () => {
  it('accepts a dishes array', () => {
    const result = MenuAnalysisSchema.safeParse({
      dishes: [{ name: 'Pad Thai', description: 'd', similar_to: [], flavor_tags: [] }],
    });
    expect(result.success).toBe(true);
  });

  it('accepts an error-only shape', () => {
    expect(MenuAnalysisSchema.safeParse({ error: 'not_a_menu' }).success).toBe(true);
  });
});

describe('DishQuerySchema', () => {
  it('accepts a fully-formed dish query response', () => {
    const result = DishQuerySchema.safeParse({
      name: 'Miso',
      description: 'd',
      similar_to: ['soy sauce'],
      flavor_tags: ['umami'],
    });
    expect(result.success).toBe(true);
  });

  it('accepts an error-only shape', () => {
    expect(DishQuerySchema.safeParse({ error: 'not_food_related' }).success).toBe(true);
  });
});
