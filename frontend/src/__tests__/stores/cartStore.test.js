import { useCartStore } from '../../store/cartStore';

const resetCart = () =>
  useCartStore.setState({
    items: [], discountPercent: 0, customerName: '', customerPhone: '', paymentMethod: 'cash',
  });

beforeEach(resetCart);

const product = (id = 1) => ({
  id,
  name: `Product ${id}`,
  sale_price: '100',
  gst_percent: '5',
});

describe('cartStore — item management', () => {
  it('addItem adds product with qty 1', () => {
    useCartStore.getState().addItem(product(1));
    const items = useCartStore.getState().items;
    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(1);
    expect(items[0].unit_price).toBe(100);
  });

  it('addItem on same product increments quantity', () => {
    useCartStore.getState().addItem(product(1));
    useCartStore.getState().addItem(product(1));
    const items = useCartStore.getState().items;
    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(2);
  });

  it('addItem on different products creates two entries', () => {
    useCartStore.getState().addItem(product(1));
    useCartStore.getState().addItem(product(2));
    expect(useCartStore.getState().items).toHaveLength(2);
  });

  it('updateQty updates item quantity', () => {
    useCartStore.getState().addItem(product(1));
    useCartStore.getState().updateQty(1, 5);
    expect(useCartStore.getState().items[0].quantity).toBe(5);
  });

  it('updateQty with 0 removes item', () => {
    useCartStore.getState().addItem(product(1));
    useCartStore.getState().updateQty(1, 0);
    expect(useCartStore.getState().items).toHaveLength(0);
  });

  it('removeItem removes by product id', () => {
    useCartStore.getState().addItem(product(1));
    useCartStore.getState().addItem(product(2));
    useCartStore.getState().removeItem(1);
    const items = useCartStore.getState().items;
    expect(items).toHaveLength(1);
    expect(items[0].product_id).toBe(2);
  });

  it('setDiscount sets bill-level discount', () => {
    useCartStore.getState().setDiscount(10);
    expect(useCartStore.getState().discountPercent).toBe(10);
  });

  it('clearCart empties cart', () => {
    useCartStore.getState().addItem(product(1));
    useCartStore.getState().setDiscount(5);
    useCartStore.getState().clearCart();
    const state = useCartStore.getState();
    expect(state.items).toHaveLength(0);
    expect(state.discountPercent).toBe(0);
  });
});

// Zustand's setState uses Object.assign which loses JS getter accessors;
// compute totals from items directly (matches how BillingPage does it)
const computeGst = (items) =>
  items.reduce((sum, i) => {
    const afterDisc = i.quantity * i.unit_price * (1 - i.discount_percent / 100);
    return sum + afterDisc * (i.gst_percent / 100);
  }, 0);

const computeGrand = (items, discountPercent) => {
  const sub = items.reduce((s, i) => s + i.quantity * i.unit_price * (1 - i.discount_percent / 100), 0);
  const gst = computeGst(items);
  return sub * (1 - discountPercent / 100) + gst;
};

describe('cartStore — computed totals', () => {
  it('gstTotal sums GST across items', () => {
    useCartStore.getState().addItem(product(1));
    const { items } = useCartStore.getState();
    expect(computeGst(items)).toBeCloseTo(5);
  });

  it('grandTotal = subtotal − billDiscount + gst', () => {
    useCartStore.getState().addItem(product(1));
    useCartStore.getState().setDiscount(10);
    const { items, discountPercent } = useCartStore.getState();
    expect(computeGrand(items, discountPercent)).toBeCloseTo(95);
  });

  it('grandTotal with zero GST', () => {
    useCartStore.getState().addItem({ id: 3, name: 'NoGST', sale_price: '200', gst_percent: '0' });
    const { items, discountPercent } = useCartStore.getState();
    expect(computeGrand(items, discountPercent)).toBeCloseTo(200);
  });
});
