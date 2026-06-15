import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiPlus, FiSearch, FiEdit2, FiTrash2, FiEye } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import api from '../../services/api';
import Badge from '../common/Badge';
import Modal from '../common/Modal';
import ConfirmDialog from '../common/ConfirmDialog';
import Pagination from '../common/Pagination';
import ProductForm from './ProductForm';
import { formatCurrency, expiryStatus } from '../../utils/formatters';

export default function ProductsPage() {
  const [categories, setCategories] = useState([]);
  const [activeCat, setActiveCat] = useState(null);
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [deleteProduct, setDeleteProduct] = useState(null);

  useEffect(() => {
    api.get('/categories').then((r) => {
      setCategories(r.data);
      if (r.data.length > 0) setActiveCat(r.data[0].id);
    });
  }, []);

  useEffect(() => {
    if (!activeCat) return;
    fetchProducts();
  }, [activeCat, page, search]);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const params = { category_id: activeCat, page, limit: 20 };
      if (search) params.search = search;
      const res = await api.get('/products', { params });
      setProducts(res.data.data);
      setTotal(res.data.total);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/products/${deleteProduct.id}`);
      toast.success('Product deactivated');
      fetchProducts();
    } catch { toast.error('Failed to deactivate'); }
  };

  const stockBadge = (product) => {
    if (product.total_stock === 0) return <Badge variant="red">Out of stock</Badge>;
    if (product.total_stock <= product.reorder_level) return <Badge variant="orange">Low stock</Badge>;
    return <Badge variant="green">{product.total_stock} {product.unit}</Badge>;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-800">Products</h1>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-lg transition-colors"
        >
          <FiPlus size={16} /> Add Product
        </button>
      </div>

      {/* Category tabs */}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => { setActiveCat(cat.id); setPage(1); }}
            className={`whitespace-nowrap px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              activeCat === cat.id
                ? 'bg-blue-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
        <input
          type="text"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search by name, generic name or SKU…"
          className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Loading…</div>
        ) : products.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">No products found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-left text-slate-500">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Generic</th>
                <th className="px-4 py-3 font-medium">SKU</th>
                <th className="px-4 py-3 font-medium">Price</th>
                <th className="px-4 py-3 font-medium">Stock</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-b last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">{p.name}</td>
                  <td className="px-4 py-3 text-slate-500">{p.generic_name || '—'}</td>
                  <td className="px-4 py-3 text-slate-400 font-mono text-xs">{p.sku}</td>
                  <td className="px-4 py-3">{formatCurrency(p.sale_price)}</td>
                  <td className="px-4 py-3">{stockBadge(p)}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <Link to={`/products/${p.id}`} className="text-slate-400 hover:text-blue-600 transition-colors">
                        <FiEye size={15} />
                      </Link>
                      <button onClick={() => setEditProduct(p)} className="text-slate-400 hover:text-blue-600 transition-colors">
                        <FiEdit2 size={15} />
                      </button>
                      <button onClick={() => setDeleteProduct(p)} className="text-slate-400 hover:text-red-500 transition-colors">
                        <FiTrash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Pagination page={page} total={total} limit={20} onPageChange={setPage} />

      {/* Add modal */}
      <Modal isOpen={showAdd} onClose={() => setShowAdd(false)} title="Add Product" size="lg">
        <ProductForm
          categories={categories}
          onSuccess={() => { setShowAdd(false); fetchProducts(); }}
          onCancel={() => setShowAdd(false)}
        />
      </Modal>

      {/* Edit modal */}
      <Modal isOpen={!!editProduct} onClose={() => setEditProduct(null)} title="Edit Product" size="lg">
        <ProductForm
          product={editProduct}
          categories={categories}
          onSuccess={() => { setEditProduct(null); fetchProducts(); }}
          onCancel={() => setEditProduct(null)}
        />
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteProduct}
        onClose={() => setDeleteProduct(null)}
        onConfirm={handleDelete}
        title="Deactivate Product"
        message={`Deactivate "${deleteProduct?.name}"? It will be hidden from the catalog.`}
        confirmLabel="Deactivate"
        danger
      />
    </div>
  );
}
