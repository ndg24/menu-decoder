// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DishCard, { type Dish } from './DishCard';

const baseDish: Dish = {
  name: 'Pad Thai',
  description: 'Stir-fried rice noodles.',
  similar_to: ['Chow mein', 'Lo mein'],
  flavor_tags: ['savory', 'sweet', 'nutty', 'tangy'],
  image_url: 'https://cdn.test/pad-thai.jpg',
};

describe('DishCard', () => {
  it('renders the dish name and description image', () => {
    render(<DishCard dish={baseDish} onTap={vi.fn()} />);

    expect(screen.getByTestId('dish-card-name')).toHaveTextContent('Pad Thai');
    expect(screen.getByAltText('Pad Thai')).toHaveAttribute('src', baseDish.image_url);
  });

  it('shows the 🍽️ fallback when image_url is falsy', () => {
    render(<DishCard dish={{ ...baseDish, image_url: '' }} onTap={vi.fn()} />);

    expect(screen.getByTestId('dish-card-thumbnail')).toHaveTextContent('🍽️');
    expect(screen.queryByAltText('Pad Thai')).not.toBeInTheDocument();
  });

  it('shows "Like X" only when similar_to has an entry', () => {
    render(<DishCard dish={baseDish} onTap={vi.fn()} />);
    expect(screen.getByText('Like Chow mein')).toBeInTheDocument();
  });

  it('does not render the "Like" line when similar_to is empty', () => {
    render(<DishCard dish={{ ...baseDish, similar_to: [] }} onTap={vi.fn()} />);
    expect(screen.queryByText(/^Like /)).not.toBeInTheDocument();
  });

  it('renders at most 3 flavor tags even when more are provided', () => {
    render(<DishCard dish={baseDish} onTap={vi.fn()} />);
    expect(screen.getByText('savory')).toBeInTheDocument();
    expect(screen.getByText('sweet')).toBeInTheDocument();
    expect(screen.getByText('nutty')).toBeInTheDocument();
    expect(screen.queryByText('tangy')).not.toBeInTheDocument();
  });

  it('calls onTap with the dish when clicked', () => {
    const onTap = vi.fn();
    render(<DishCard dish={baseDish} onTap={onTap} />);

    fireEvent.click(screen.getByTestId('dish-card'));

    expect(onTap).toHaveBeenCalledWith(baseDish);
  });

  it('renders a divider only when showDivider is true', () => {
    const { container, rerender } = render(<DishCard dish={baseDish} onTap={vi.fn()} showDivider={false} />);
    expect(container.querySelectorAll('.h-px').length).toBe(0);

    rerender(<DishCard dish={baseDish} onTap={vi.fn()} showDivider />);
    expect(container.querySelectorAll('.h-px').length).toBe(1);
  });
});
