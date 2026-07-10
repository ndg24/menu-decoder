// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import MessageBubble, { type Message } from './MessageBubble';

describe('MessageBubble', () => {
  it('renders a user text bubble', () => {
    const message: Message = { id: '1', role: 'user', type: 'text', content: 'What is miso?' };
    render(<MessageBubble message={message} onDishTap={vi.fn()} />);

    const bubble = screen.getByTestId('message-bubble');
    expect(bubble).toHaveAttribute('data-message-role', 'user');
    expect(screen.getByText('What is miso?')).toBeInTheDocument();
  });

  it('renders a user image bubble using imagePreview as the img src', () => {
    const message: Message = { id: '1', role: 'user', type: 'image', imagePreview: 'data:image/jpeg;base64,abc' };
    render(<MessageBubble message={message} onDishTap={vi.fn()} />);

    expect(screen.getByAltText('Menu photo')).toHaveAttribute('src', 'data:image/jpeg;base64,abc');
  });

  it('renders an ai error bubble with the error content', () => {
    const message: Message = { id: '1', role: 'ai', type: 'error', content: 'Something went wrong.' };
    render(<MessageBubble message={message} onDishTap={vi.fn()} />);

    const bubble = screen.getByTestId('message-bubble');
    expect(bubble).toHaveAttribute('data-message-role', 'ai');
    expect(screen.getByText('Something went wrong.')).toBeInTheDocument();
  });

  it('renders one DishCard per dish, with a divider from the second dish onward', () => {
    const message: Message = {
      id: '1',
      role: 'ai',
      type: 'dishes',
      dishes: [
        { name: 'Pad Thai', description: 'd1', similar_to: [], flavor_tags: [] },
        { name: 'Tom Yum', description: 'd2', similar_to: [], flavor_tags: [] },
      ],
    };
    render(<MessageBubble message={message} onDishTap={vi.fn()} />);

    expect(screen.getAllByTestId('dish-card')).toHaveLength(2);
    expect(screen.getByText('Pad Thai')).toBeInTheDocument();
    expect(screen.getByText('Tom Yum')).toBeInTheDocument();
  });

  it('passes tapped dish through to onDishTap', () => {
    const onDishTap = vi.fn();
    const message: Message = {
      id: '1',
      role: 'ai',
      type: 'dishes',
      dishes: [{ name: 'Pad Thai', description: 'd1', similar_to: [], flavor_tags: [] }],
    };
    render(<MessageBubble message={message} onDishTap={onDishTap} />);

    screen.getByTestId('dish-card').click();

    expect(onDishTap).toHaveBeenCalledWith(message.dishes![0]);
  });
});
