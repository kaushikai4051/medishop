import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import LoginPage from '../../components/Auth/LoginPage';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('../../services/api', () => ({
  default: { post: vi.fn() },
}));

vi.mock('react-hot-toast', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

import api from '../../services/api';
import { toast } from 'react-hot-toast';

const renderLogin = () =>
  render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  // Reset authStore
  const { useAuthStore } = require('../../store/authStore');
  useAuthStore.setState({ accessToken: null, user: null, isAuthenticated: false });
});

describe('LoginPage', () => {
  it('renders email, password fields and submit button', () => {
    renderLogin();
    expect(screen.getByPlaceholderText(/admin@example\.com/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/••••/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('calls login API with correct payload on submit', async () => {
    api.post.mockResolvedValue({ data: { accessToken: 'tok', user: { id: 1 } } });

    renderLogin();
    fireEvent.change(screen.getByPlaceholderText(/admin@example\.com/i), {
      target: { value: 'admin@test.com' },
    });
    fireEvent.change(screen.getByPlaceholderText(/••••/), {
      target: { value: 'pass123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/auth/login', {
        email: 'admin@test.com',
        password: 'pass123',
      });
    });
  });

  it('redirects to /dashboard on success', async () => {
    api.post.mockResolvedValue({ data: { accessToken: 'tok', user: { id: 1 } } });

    renderLogin();
    fireEvent.change(screen.getByPlaceholderText(/admin@example\.com/i), {
      target: { value: 'admin@test.com' },
    });
    fireEvent.change(screen.getByPlaceholderText(/••••/), {
      target: { value: 'pass123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/dashboard'));
  });

  it('shows error toast on 401 response', async () => {
    api.post.mockRejectedValue({
      response: { data: { message: 'Invalid credentials' } },
    });

    renderLogin();
    fireEvent.change(screen.getByPlaceholderText(/admin@example\.com/i), {
      target: { value: 'wrong@test.com' },
    });
    fireEvent.change(screen.getByPlaceholderText(/••••/), {
      target: { value: 'badpass' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Invalid credentials'));
  });
});
