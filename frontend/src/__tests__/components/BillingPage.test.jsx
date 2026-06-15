import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import BillingPage from '../../components/Billing/BillingPage';
import { useCartStore } from '../../store/cartStore';

vi.mock('react-hot-toast', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

import api from '../../services/api';

const resetCart = () =>
  useCartStore.setState({
    items: [], discountPercent: 0, customerName: '', customerPhone: '', paymentMethod: 'cash',
  });

const renderPage = () =>
  render(
    <MemoryRouter>
      <BillingPage />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  resetCart();
  api.get.mockImplementation((url) => {
    if (url === '/categories') return Promise.resolve({ data: [{ id: 1, name: 'Tablets', slug: 'tablets' }] });
    if (url === '/products') return Promise.resolve({
      data: {
        data: [{ id: 1, name: 'Paracetamol', sale_price: '10', gst_percent: '5', total_stock: 100, reorder_level: 5 }],
        total: 1,
      },
    });
    return Promise.resolve({ data: [] });
  });
});

describe('BillingPage', () => {
  it('renders product search input', async () => {
    renderPage();
    await waitFor(() => screen.getByText('Paracetamol'));
    expect(screen.getByPlaceholderText(/search products/i)).toBeInTheDocument();
  });

  it('shows product cards after categories load', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('Paracetamol')).toBeInTheDocument());
  });

  it('clicking product card adds it to cart state', async () => {
    renderPage();
    await waitFor(() => screen.getByText('Paracetamol'));

    const productCard = screen.getByText('Paracetamol').closest('button');
    fireEvent.click(productCard);

    await waitFor(() => {
      const state = useCartStore.getState();
      expect(state.items.length).toBeGreaterThan(0);
      expect(state.items[0].product_id).toBe(1);
    });
  });

  it('Checkout & Invoice button calls POST /api/invoices when cart has items', async () => {
    useCartStore.setState({
      items: [{ product_id: 1, name: 'Paracetamol', quantity: 1, unit_price: 10, discount_percent: 0, gst_percent: 5 }],
      discountPercent: 0,
      customerName: '',
      customerPhone: '',
      paymentMethod: 'cash',
    });
    api.post.mockResolvedValue({
      data: { id: 1, invoice_number: 'INV-001', grand_total: 10.5 },
    });

    renderPage();
    await waitFor(() => screen.getByText('Paracetamol'));

    const checkoutBtn = screen.getByRole('button', { name: /checkout & invoice/i });
    fireEvent.click(checkoutBtn);

    await waitFor(() => expect(api.post).toHaveBeenCalledWith(
      '/invoices',
      expect.objectContaining({ items: expect.any(Array) })
    ));
  });
});
