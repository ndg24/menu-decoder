// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const { signInWithPopupMock } = vi.hoisted(() => ({ signInWithPopupMock: vi.fn() }));

vi.mock('firebase/auth', () => ({
  GoogleAuthProvider: vi.fn(),
  signInWithPopup: signInWithPopupMock,
}));

vi.mock('@/lib/firebase-client', () => ({ auth: {} }));

import AuthGate from './AuthGate';

describe('AuthGate', () => {
  beforeEach(() => {
    signInWithPopupMock.mockReset();
  });

  it('calls signInWithPopup when the sign-in button is clicked', async () => {
    signInWithPopupMock.mockResolvedValue({});
    render(<AuthGate />);

    fireEvent.click(screen.getByText('Sign in with Google'));

    await waitFor(() => expect(signInWithPopupMock).toHaveBeenCalled());
  });

  it('shows "Signing in…" while the sign-in is pending', async () => {
    let resolveSignIn: () => void = () => {};
    signInWithPopupMock.mockReturnValue(new Promise<void>((resolve) => { resolveSignIn = resolve; }));
    render(<AuthGate />);

    fireEvent.click(screen.getByText('Sign in with Google'));

    expect(await screen.findByText('Signing in…')).toBeInTheDocument();
    resolveSignIn();
  });

  it('shows an error message when sign-in fails', async () => {
    signInWithPopupMock.mockRejectedValue(new Error('popup closed'));
    render(<AuthGate />);

    fireEvent.click(screen.getByText('Sign in with Google'));

    expect(await screen.findByText("Couldn't sign in. Please try again.")).toBeInTheDocument();
  });
});
