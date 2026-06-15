import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import SuppliersPage from '../../components/Suppliers/SuppliersPage';

vi.mock('react-hot-toast', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
    post: vi.fn(),
  },
}));

import api from '../../services/api';

const suppliers = [
  { id: 1, name: 'MedPharma', is_active: true, phone: '9999', email: 'med@ph.com' },
  { id: 2, name: 'HealthCorp', is_active: false, phone: '8888', email: 'h@corp.com' },
];

const renderPage = () =>
  render(
    <MemoryRouter>
      <SuppliersPage />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockResolvedValue({ data: suppliers });
});

describe('SuppliersPage', () => {
  it('renders supplier list', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('MedPharma')).toBeInTheDocument());
    expect(screen.getByText('HealthCorp')).toBeInTheDocument();
  });

  it('renders All / Active / Inactive filter tabs', async () => {
    renderPage();
    await waitFor(() => screen.getByText('MedPharma'));
    // Use getByText within the filter button group (not Badge text)
    const allBtn = screen.getByRole('button', { name: /^all$/i });
    expect(allBtn).toBeInTheDocument();
    // Active and Inactive appear both in tabs and as badges; use getAllByText
    const activeMatches = screen.getAllByText('Active');
    expect(activeMatches.length).toBeGreaterThan(0);
    const inactiveMatches = screen.getAllByText('Inactive');
    expect(inactiveMatches.length).toBeGreaterThan(0);
  });

  it('Add Supplier button is present', async () => {
    renderPage();
    await waitFor(() => screen.getByText('MedPharma'));
    expect(screen.getByRole('button', { name: /add supplier/i })).toBeInTheDocument();
  });

  it('clicking power icon shows ConfirmDialog', async () => {
    renderPage();
    await waitFor(() => screen.getByText('MedPharma'));

    // Find the first power/toggle button by title attribute
    const deactivateBtn = document.querySelector('button[title="Deactivate"]');
    expect(deactivateBtn).toBeTruthy();
    fireEvent.click(deactivateBtn);

    // ConfirmDialog should appear
    await waitFor(() =>
      expect(screen.getByText(/deactivate supplier/i)).toBeInTheDocument()
    );
  });
});
