// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import TypingIndicator from './TypingIndicator';

describe('TypingIndicator', () => {
  it('renders three bouncing dots inside its own bubble', () => {
    const { container } = render(<TypingIndicator />);

    expect(screen.getByTestId('typing-indicator')).toBeInTheDocument();
    expect(container.querySelectorAll('.w-2.h-2.rounded-full')).toHaveLength(3);
  });
});
