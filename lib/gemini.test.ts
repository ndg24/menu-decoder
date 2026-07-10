import { describe, it, expect } from 'vitest';
import {
  getGemini,
  GEMINI_MODEL,
  MENU_SYSTEM_PROMPT,
  DISH_SYSTEM_PROMPT,
  MENU_RESPONSE_SCHEMA,
  DISH_RESPONSE_SCHEMA,
} from './gemini';

describe('getGemini', () => {
  it('returns the same client instance on repeated calls (lazy singleton)', () => {
    expect(getGemini()).toBe(getGemini());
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

describe('MENU_RESPONSE_SCHEMA', () => {
  it('requires name, description, similar_to, flavor_tags on each dish', () => {
    expect(MENU_RESPONSE_SCHEMA.properties.dishes.items.required).toEqual([
      'name',
      'description',
      'similar_to',
      'flavor_tags',
    ]);
  });

  it('marks original_name as nullable', () => {
    expect(MENU_RESPONSE_SCHEMA.properties.dishes.items.properties.original_name.nullable).toBe(true);
  });
});

describe('DISH_RESPONSE_SCHEMA', () => {
  it('has the expected top-level properties', () => {
    expect(Object.keys(DISH_RESPONSE_SCHEMA.properties).sort()).toEqual(
      ['description', 'error', 'flavor_tags', 'name', 'similar_to'].sort()
    );
  });
});
