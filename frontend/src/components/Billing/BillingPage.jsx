import { useEffect, useState } from 'react';
import { FiSearch, FiPlus, FiMinus, FiTrash2, FiPrinter } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import api from '../../services/api';
import { useCartStore } from '../../store/cartStore';
import { formatCurrency } from '../../utils/formatters';
import Modal from '../common/Modal';

function InvoiceSuccessModal({ invoice, onClose }) {
  const openPDF = async () => {
    try {
      const res = await api.get(`/invoices/${invoice.id}/pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to generate PDF');
    }
  };

  return (
    <div className="text-center space-y-4">
      <div className="text-5xl">✅</div>
      <h2 className="text-lg font-bold text-slate-800">Invoice Created!</h2>
      <p className="text-slate-600 text-sm">Invoice <span className="font-mono font-medium">{invoice.invoice_number}</span></p>
      <p className="text-2xl font-bold text-blue-600">{formatCurrency(invoice.grand_total)}</p>
      <div className="flex gap-3 justify-center mt-4">
        <button onClick={openPDF} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm px-5 py-2 rounded-lg">
          <FiPrinter size={15} /> Print / PDF
        </button>
        <button onClick={onClose} className="px-5 py-2 text-sm border border-slate-300 rounded-lg hover:bg-slate-50">New Sale</button>
      </div>
    </div>
  );
}

export default function BillingPage() {
  const [categories, setCategories] = useState([]);
  const [activeCat, setActiveCat] = useState(null);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [successInvoice, setSuccessInvoice] = useState(null);

  const cart = useCartStore();

  useEffect(() => {
    api.get('/categories').then((r) => {
      setCategories(r.data);
      if (r.data.length > 0) setActiveCat(r.data[0].id);
    });
  }, []);

  useEffect(() => {
    if (!activeCat) return;
    setLoading(true);
    const params = { category_id: activeCat, active: 'true', limit: 50 };
    if (search) params.search = search;
    api.get('/products', { params }).then((r) => {
      setProducts(r.data.data);
    }).finally(() => setLoading(false));
  }, [activeCat, search]);

  const subtotal = cart.items.reduce((s, i) => s + i.quantity * i.unit_price * (1 - i.discount_percent / 100), 0);
  const billDiscountAmt = subtotal * (cart.discountPercent / 100);
  const gstTotal = cart.items.reduce((s, i) => {
    const afterDisc = i.quantity * i.unit_price * (1 - i.discount_percent / 100);
    return s + afterDisc * (i.gst_percent / 100);
  }, 0);
  const grandTotal = subtotal - billDiscountAmt + gstTotal;

  const handleCheckout = async () => {
    if (cart.items.length === 0) { toast.error('Cart is empty'); return; }
    try {
      const res = await api.post('/invoices', {
        customer_name: cart.customerName || undefined,
        customer_phone: cart.customerPhone || undefined,
        payment_method: cart.paymentMethod,
        discount_percent: cart.discountPercent,
        items: cart.items.map((i) => ({
          product_id: i.product_id,
          quantity: i.quantity,
          unit_price: i.unit_price,
          discount_percent: i.discount_percent,
        })),
      });
      setSuccessInvoice(res.data);
      cart.clearCart();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create invoice');
    }
  };

  return (
    <div className="flex gap-5 h-[calc(100vh-3rem)]">
      {/* Left: product search */}
      <div className="flex-1 flex flex-col gap-3 overflow-hidden">
        <h1 className="text-xl font-bold text-slate-800 shrink-0">New Sale</h1>

        {/* Category tabs */}
        <div className="flex gap-1 overflow-x-auto shrink-0">
          {categories.map((cat) => (
            <button key={cat.id} onClick={() => { setActiveCat(cat.id); setSearch(''); }}
              className={`whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${activeCat === cat.id ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
              {cat.name}
            </button>
          ))}
        </div>

        <div className="relative shrink-0">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products…"
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-2 lg:grid-cols-3 gap-3 content-start">
          {loading ? <p className="col-span-3 text-center text-slate-400 text-sm py-8">Loading…</p> :
            products.length === 0 ? <p className="col-span-3 text-center text-slate-400 text-sm py-8">No products found.</p> :
            products.map((p) => (
              <button key={p.id} onClick={() => cart.addItem(p)}
                className="bg-white border border-slate-200 rounded-xl p-3 text-left hover:border-blue-400 hover:shadow-sm transition-all">
                <p className="text-sm font-medium text-slate-800 leading-tight">{p.name}</p>
                {p.generic_name && <p className="text-xs text-slate-400 mt-0.5 truncate">{p.generic_name}</p>}
                <div className="flex items-center justify-between mt-2">
                  <span className="text-sm font-bold text-blue-600">{formatCurrency(p.sale_price)}</span>
                  <span className="text-xs text-slate-400">
                    {p.gst_percent > 0 && <span className="mr-1 text-indigo-500">GST {p.gst_percent}%</span>}
                    <span className={p.total_stock <= p.reorder_level ? 'text-red-500' : ''}>
                      Stock: {p.total_stock}
                    </span>
                  </span>
                </div>
              </button>
            ))
          }
        </div>
      </div>

      {/* Right: cart */}
      <div className="w-80 flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b">
          <h2 className="text-sm font-semibold text-slate-700">Cart ({cart.items.length})</h2>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-2 space-y-2">
          {cart.items.length === 0 ? (
            <p className="text-center text-slate-400 text-xs py-6">Add products to start</p>
          ) : cart.items.map((item) => (
            <div key={item.product_id} className="py-2 border-b">
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-slate-800 truncate">{item.name}</p>
                  <p className="text-xs text-slate-500">{formatCurrency(item.unit_price)} × {item.quantity}
                    {item.gst_percent > 0 && <span className="ml-1 text-indigo-400">+{item.gst_percent}% GST</span>}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => cart.updateQty(item.product_id, item.quantity - 1)} className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600">
                    <FiMinus size={10} />
                  </button>
                  <span className="w-6 text-center text-xs font-medium">{item.quantity}</span>
                  <button onClick={() => cart.updateQty(item.product_id, item.quantity + 1)} className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600">
                    <FiPlus size={10} />
                  </button>
                  <button onClick={() => cart.removeItem(item.product_id)} className="w-5 h-5 flex items-center justify-center text-slate-300 hover:text-red-500 ml-1">
                    <FiTrash2 size={11} />
                  </button>
                </div>
              </div>
              {/* Per-item discount */}
              <div className="flex items-center gap-1.5 mt-1.5">
                <label className="text-xs text-slate-400 whitespace-nowrap">Disc %</label>
                <input
                  type="number" min="0" max="100" step="0.5"
                  value={item.discount_percent}
                  onChange={(e) => cart.updateItemDiscount(item.product_id, e.target.value)}
                  className="w-16 border border-slate-200 rounded px-1.5 py-0.5 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400"
                />
                {item.discount_percent > 0 && (
                  <span className="text-xs text-red-500">
                    -{formatCurrency(item.quantity * item.unit_price * item.discount_percent / 100)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Customer info + totals + checkout */}
        <div className="px-4 py-3 border-t space-y-3">
          <input value={cart.customerName} onChange={(e) => cart.setCustomer(e.target.value, cart.customerPhone)}
            placeholder="Customer name (optional)" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <input value={cart.customerPhone} onChange={(e) => cart.setCustomer(cart.customerName, e.target.value)}
            placeholder="Phone (optional)" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500" />

          <div className="flex gap-2">
            <div className="flex-1">
              <label className="block text-xs text-slate-500 mb-1">Bill Disc %</label>
              <input type="number" min="0" max="100" value={cart.discountPercent} onChange={(e) => cart.setDiscount(parseFloat(e.target.value) || 0)}
                className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="flex-1">
              <label className="block text-xs text-slate-500 mb-1">Payment</label>
              <select value={cart.paymentMethod} onChange={(e) => cart.setPaymentMethod(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="upi">UPI</option>
                <option value="credit">Credit</option>
              </select>
            </div>
          </div>

          <div className="text-xs space-y-1 text-slate-600">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
            {billDiscountAmt > 0 && (
              <div className="flex justify-between text-red-600">
                <span>Bill Discount ({cart.discountPercent}%)</span>
                <span>-{formatCurrency(billDiscountAmt)}</span>
              </div>
            )}
            {gstTotal > 0 && (
              <div className="flex justify-between text-indigo-600">
                <span>GST</span>
                <span>+{formatCurrency(gstTotal)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-slate-800 text-sm pt-1 border-t">
              <span>Total</span><span>{formatCurrency(grandTotal)}</span>
            </div>
          </div>

          <button onClick={handleCheckout} disabled={cart.items.length === 0}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium py-2.5 rounded-lg transition-colors">
            Checkout & Invoice
          </button>
        </div>
      </div>

      <Modal isOpen={!!successInvoice} onClose={() => setSuccessInvoice(null)} title="" size="sm">
        {successInvoice && <InvoiceSuccessModal invoice={successInvoice} onClose={() => setSuccessInvoice(null)} />}
      </Modal>
    </div>
  );
}
