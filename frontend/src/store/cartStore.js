import { create } from 'zustand';

export const useCartStore = create((set, get) => ({
  items: [],
  discountPercent: 0,
  customerName: '',
  customerPhone: '',
  paymentMethod: 'cash',

  addItem: (product) => {
    const items = get().items;
    const existing = items.find((i) => i.product_id === product.id);
    if (existing) {
      set({ items: items.map((i) => i.product_id === product.id ? { ...i, quantity: i.quantity + 1 } : i) });
    } else {
      set({
        items: [...items, {
          product_id: product.id,
          name: product.name,
          quantity: 1,
          unit_price: parseFloat(product.sale_price),
          discount_percent: 0,
          gst_percent: parseFloat(product.gst_percent) || 0,
        }],
      });
    }
  },

  updateQty: (productId, quantity) => {
    if (quantity <= 0) {
      set({ items: get().items.filter((i) => i.product_id !== productId) });
    } else {
      set({ items: get().items.map((i) => i.product_id === productId ? { ...i, quantity } : i) });
    }
  },

  updateItemDiscount: (productId, discount_percent) =>
    set({ items: get().items.map((i) => i.product_id === productId ? { ...i, discount_percent: Math.min(100, Math.max(0, parseFloat(discount_percent) || 0)) } : i) }),

  removeItem: (productId) => set({ items: get().items.filter((i) => i.product_id !== productId) }),

  setDiscount: (discountPercent) => set({ discountPercent }),
  setCustomer: (name, phone) => set({ customerName: name, customerPhone: phone }),
  setPaymentMethod: (method) => set({ paymentMethod: method }),

  clearCart: () => set({
    items: [],
    discountPercent: 0,
    customerName: '',
    customerPhone: '',
    paymentMethod: 'cash',
  }),

  // Subtotal = sum of (qty × price × (1 - item_disc%)) — pre-GST
  get subtotal() {
    return get().items.reduce(
      (sum, i) => sum + i.quantity * i.unit_price * (1 - i.discount_percent / 100),
      0
    );
  },

  // Total GST = sum of per-item GST (on after-discount amounts)
  get gstTotal() {
    return get().items.reduce((sum, i) => {
      const afterDisc = i.quantity * i.unit_price * (1 - i.discount_percent / 100);
      return sum + afterDisc * (i.gst_percent / 100);
    }, 0);
  },

  // Grand total = (subtotal − bill-level discount) + GST
  get grandTotal() {
    const sub = get().items.reduce(
      (sum, i) => sum + i.quantity * i.unit_price * (1 - i.discount_percent / 100),
      0
    );
    const gst = get().items.reduce((sum, i) => {
      const afterDisc = i.quantity * i.unit_price * (1 - i.discount_percent / 100);
      return sum + afterDisc * (i.gst_percent / 100);
    }, 0);
    return sub * (1 - get().discountPercent / 100) + gst;
  },
}));
