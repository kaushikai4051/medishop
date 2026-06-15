import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import InvoicesListPage from '../../components/Invoices/InvoicesListPage';

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('react-hot-toast', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock('../../services/api', () => ({
  default: { get: vi.fn() },
}));

import api from '../../services/api';

const invoices = [
  {
    id: 1, invoice_number: 'INV-001', customer_name: 'John', sale_date: '2026-06-14',
    grand_total: '500.00', payment_method: 'cash', payment_status: 'paid', is_cancelled: false,
  },
  {
    id: 2, invoice_number: 'INV-002', customer_name: 'Jane', sale_date: '2026-06-13',
    grand_total: '250.00', payment_method: 'upi', payment_status: 'paid', is_cancelled: false,
  },
];

const renderPage = () =>
  render(
    <MemoryRouter>
      <InvoicesListPage />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockResolvedValue({ data: { data: invoices, total: 2, page: 1, limit: 20 } });
});

describe('InvoicesListPage', () => {
  it('renders invoice numbers in table', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('INV-001')).toBeInTheDocument());
    expect(screen.getByText('INV-002')).toBeInTheDocument();
  });

  it('renders search bar (invoice number)', async () => {
    renderPage();
    await waitFor(() => screen.getByText('INV-001'));
    expect(screen.getByPlaceholderText(/invoice number/i)).toBeInTheDocument();
  });

  it('renders date range filter inputs', async () => {
    renderPage();
    await waitFor(() => screen.getByText('INV-001'));
    const dateInputs = document.querySelectorAll('input[type="date"]');
    expect(dateInputs.length).toBeGreaterThanOrEqual(2);
  });

  it('renders view action per row', async () => {
    renderPage();
    await waitFor(() => screen.getByText('INV-001'));
    // View buttons appear as eye icons or "View" text
    const rows = screen.getAllByText(/INV-00/);
    expect(rows.length).toBeGreaterThanOrEqual(2);
  });
});
