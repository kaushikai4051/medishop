import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import RegisterPage from '../../components/Auth/RegisterPage';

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

const renderRegister = () =>
  render(
    <MemoryRouter>
      <RegisterPage />
    </MemoryRouter>
  );

beforeEach(() => vi.clearAllMocks());

describe('RegisterPage', () => {
  it('renders shop name, admin name, email, password fields', () => {
    renderRegister();
    expect(screen.getByPlaceholderText(/green valley pharmacy/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/dr\. ramesh kumar/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/admin@pharmacy\.com/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/min\. 8 characters/i)).toBeInTheDocument();
  });

  it('shows error toast when passwords do not match', async () => {
    renderRegister();
    fireEvent.change(screen.getByPlaceholderText(/green valley pharmacy/i), { target: { value: 'TestShop' } });
    fireEvent.change(screen.getByPlaceholderText(/dr\. ramesh kumar/i), { target: { value: 'Admin' } });
    fireEvent.change(screen.getByPlaceholderText(/admin@pharmacy\.com/i), { target: { value: 'a@b.com' } });
    fireEvent.change(screen.getByPlaceholderText(/min\. 8 characters/i), { target: { value: 'password1' } });
    fireEvent.change(screen.getByPlaceholderText(/••••••••/), { target: { value: 'different1' } });

    fireEvent.click(screen.getByRole('button', { name: /create shop & account/i }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Passwords do not match')
    );
    expect(api.post).not.toHaveBeenCalled();
  });

  it('calls register API and redirects on success', async () => {
    api.post.mockResolvedValue({ data: { accessToken: 'tok', user: { id: 1 } } });
    renderRegister();

    fireEvent.change(screen.getByPlaceholderText(/green valley pharmacy/i), { target: { value: 'MediShop' } });
    fireEvent.change(screen.getByPlaceholderText(/dr\. ramesh kumar/i), { target: { value: 'Admin' } });
    fireEvent.change(screen.getByPlaceholderText(/admin@pharmacy\.com/i), { target: { value: 'admin@ms.com' } });
    fireEvent.change(screen.getByPlaceholderText(/min\. 8 characters/i), { target: { value: 'password123' } });
    fireEvent.change(screen.getByPlaceholderText(/••••••••/), { target: { value: 'password123' } });

    fireEvent.click(screen.getByRole('button', { name: /create shop & account/i }));

    await waitFor(() => expect(api.post).toHaveBeenCalled());
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/dashboard'));
  });

  it('displays server error message on failure', async () => {
    api.post.mockRejectedValue({ response: { data: { message: 'Email already registered' } } });
    renderRegister();

    fireEvent.change(screen.getByPlaceholderText(/green valley pharmacy/i), { target: { value: 'MediShop' } });
    fireEvent.change(screen.getByPlaceholderText(/dr\. ramesh kumar/i), { target: { value: 'Admin' } });
    fireEvent.change(screen.getByPlaceholderText(/admin@pharmacy\.com/i), { target: { value: 'dup@ms.com' } });
    fireEvent.change(screen.getByPlaceholderText(/min\. 8 characters/i), { target: { value: 'password123' } });
    fireEvent.change(screen.getByPlaceholderText(/••••••••/), { target: { value: 'password123' } });

    fireEvent.click(screen.getByRole('button', { name: /create shop & account/i }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Email already registered')
    );
  });
});
