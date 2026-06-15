import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

vi.mock('react-hot-toast', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn(),
    delete: vi.fn(),
  },
}));

// Stub formatCurrency to avoid Intl locale issues in jsdom
vi.mock('../../utils/formatters', () => ({
  formatCurrency: (v) => `₹${v}`,
  expiryStatus: () => 'ok',
  formatDate: (d) => d || '—',
  formatDateTime: (d) => d || '—',
  daysUntilExpiry: () => 100,
}));

import ProductsPage from '../../components/Products/ProductsPage';
import api from '../../services/api';

const categories = [
  { id: 1, name: 'Tablets', slug: 'tablets' },
  { id: 2, name: 'Syrups', slug: 'syrups' },
];

const products = [
  { id: 1, name: 'Paracetamol', total_stock: 50, reorder_level: 10, sale_price: '10' },
  { id: 2, name: 'Amoxil', total_stock: 0, reorder_level: 5, sale_price: '50' },
];

const renderPage = () =>
  render(
    <MemoryRouter>
      <ProductsPage />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockImplementation((url) => {
    if (url === '/categories') return Promise.resolve({ data: categories });
    if (url === '/products') return Promise.resolve({ data: { data: products, total: 2 } });
    return Promise.resolve({ data: [] });
  });
});

describe('ProductsPage', () => {
  it('renders product list after loading', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('Paracetamol')).toBeInTheDocument());
    expect(screen.getByText('Amoxil')).toBeInTheDocument();
  });

  it('renders search bar', async () => {
    renderPage();
    await waitFor(() => screen.getByText('Paracetamol'));
    expect(screen.getByPlaceholderText(/search/i)).toBeInTheDocument();
  });

  it('renders category tabs', async () => {
    renderPage();
    await waitFor(() => screen.getByText('Tablets'));
    expect(screen.getByText('Syrups')).toBeInTheDocument();
  });

  it('"Add Product" button is present', async () => {
    renderPage();
    await waitFor(() => screen.getByText('Paracetamol'));
    expect(screen.getByRole('button', { name: /add product/i })).toBeInTheDocument();
  });

  it('clicking "Add Product" opens modal (body overflow hidden)', async () => {
    renderPage();
    await waitFor(() => screen.getByText('Paracetamol'));
    expect(document.body.style.overflow).not.toBe('hidden');
    fireEvent.click(screen.getByRole('button', { name: /add product/i }));
    await waitFor(() => expect(document.body.style.overflow).toBe('hidden'));
  });
});
