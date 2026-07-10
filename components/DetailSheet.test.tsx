// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DetailSheet from './DetailSheet';
import type { Dish } from './DishCard';

const dish: Dish = {
  name: 'Pad Thai',
  original_name: 'ผัดไทย',
  description: 'Stir-fried rice noodles with egg and tamarind.',
  similar_to: ['Chow mein', 'Japchae'],
  flavor_tags: ['savory', 'sweet'],
  image_url: 'https://cdn.test/pad-thai.jpg',
};

describe('DetailSheet', () => {
  it('renders the dish name, original name, description, image, and tags', () => {
    render(<DetailSheet dish={dish} onClose={vi.fn()} />);

    expect(screen.getByText('Pad Thai')).toBeInTheDocument();
    expect(screen.getByText('ผัดไทย')).toBeInTheDocument();
    expect(screen.getByText(dish.description)).toBeInTheDocument();
    expect(screen.getByAltText('Pad Thai')).toHaveAttribute('src', dish.image_url);
    expect(screen.getByText('Chow mein')).toBeInTheDocument();
    expect(screen.getByText('savory')).toBeInTheDocument();
  });

  it('shows the 🍽️ fallback when there is no image', () => {
    render(<DetailSheet dish={{ ...dish, image_url: undefined }} onClose={vi.fn()} />);

    expect(screen.queryByAltText('Pad Thai')).not.toBeInTheDocument();
    expect(screen.getByTestId('detail-sheet')).toHaveTextContent('🍽️');
  });

  it('calls onClose when the backdrop is clicked', () => {
    const onClose = vi.fn();
    render(<DetailSheet dish={dish} onClose={onClose} />);

    fireEvent.click(screen.getByTestId('detail-sheet-backdrop'));

    expect(onClose).toHaveBeenCalled();
  });

  it('calls onClose when the close button is clicked', () => {
    const onClose = vi.fn();
    render(<DetailSheet dish={dish} onClose={onClose} />);

    fireEvent.click(screen.getByTestId('detail-sheet-close'));

    expect(onClose).toHaveBeenCalled();
  });

  it('calls onClose on a downward swipe past the 80px threshold', () => {
    const onClose = vi.fn();
    render(<DetailSheet dish={dish} onClose={onClose} />);

    const sheet = screen.getByTestId('detail-sheet').lastElementChild as HTMLElement;
    fireEvent.touchStart(sheet, { touches: [{ clientY: 100 }] });
    fireEvent.touchMove(sheet, { touches: [{ clientY: 200 }] });

    expect(onClose).toHaveBeenCalled();
  });

  it('does not call onClose on a small swipe under the threshold', () => {
    const onClose = vi.fn();
    render(<DetailSheet dish={dish} onClose={onClose} />);

    const sheet = screen.getByTestId('detail-sheet').lastElementChild as HTMLElement;
    fireEvent.touchStart(sheet, { touches: [{ clientY: 100 }] });
    fireEvent.touchMove(sheet, { touches: [{ clientY: 130 }] });

    expect(onClose).not.toHaveBeenCalled();
  });
});
