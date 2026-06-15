import { useEffect, useState } from 'react';
import { FiPlus, FiEdit2, FiSearch, FiPower } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import api from '../../services/api';
import Modal from '../common/Modal';
import ConfirmDialog from '../common/ConfirmDialog';
import Badge from '../common/Badge';

const defaultForm = { name: '', contact_person: '', phone: '', email: '', address: '', gstin: '' };

function SupplierForm({ supplier, onSuccess, onCancel }) {
  const [form, setForm] = useState(supplier ? { ...supplier } : { ...defaultForm });
  const [loading, setLoading] = useState(false);
  const set = (f) => (e) => setForm((p) => ({ ...p, [f]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (supplier) await api.put(`/suppliers/${supplier.id}`, form);
      else await api.post('/suppliers', form);
      toast.success(supplier ? 'Supplier updated' : 'Supplier created');
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed');
    } finally { setLoading(false); }
  };

  const inp = (f, label, type = 'text', extra = {}) => (
    <div>
      <label className="block text-xs font-medium text-slate-600 mb-1">{label}</label>
      <input type={type} value={form[f]} onChange={set(f)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" {...extra} />
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {inp('name', 'Name *', 'text', { required: true })}
      <div className="grid grid-cols-2 gap-4">
        {inp('contact_person', 'Contact Person')}
        {inp('phone', 'Phone')}
      </div>
      <div className="grid grid-cols-2 gap-4">
        {inp('email', 'Email', 'email')}
        {inp('gstin', 'GSTIN')}
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-600 mb-1">Address</label>
        <textarea value={form.address} onChange={set('address')} rows={2} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>
      <div className="flex gap-3 justify-end">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm border border-slate-300 rounded-lg hover:bg-slate-50">Cancel</button>
        <button type="submit" disabled={loading} className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg">
          {loading ? 'Saving…' : supplier ? 'Update' : 'Create'}
        </button>
      </div>
    </form>
  );
}

const FILTERS = [
  { label: 'All', value: 'all' },
  { label: 'Active', value: 'true' },
  { label: 'Inactive', value: 'false' },
];

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [showAdd, setShowAdd] = useState(false);
  const [editSupplier, setEditSupplier] = useState(null);
  const [toggleTarget, setToggleTarget] = useState(null);

  const fetchSuppliers = async () => {
    const params = {};
    if (search) params.search = search;
    if (filter !== 'all') params.active = filter;
    const res = await api.get('/suppliers', { params });
    setSuppliers(res.data);
  };

  useEffect(() => { fetchSuppliers(); }, [search, filter]);

  const handleToggle = async () => {
    try {
      await api.put(`/suppliers/${toggleTarget.id}/toggle`);
      toast.success(toggleTarget.is_active ? 'Supplier deactivated' : 'Supplier activated');
      setToggleTarget(null);
      fetchSuppliers();
    } catch {
      toast.error('Failed to update supplier status');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-800">Suppliers</h1>
        <button onClick={() => setShowAdd(true)} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-lg">
          <FiPlus size={16} /> Add Supplier
        </button>
      </div>

      <div className="flex gap-3 items-center">
        <div className="relative flex-1">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search suppliers…" className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div className="flex rounded-lg border border-slate-200 overflow-hidden text-sm">
          {FILTERS.map((f) => (
            <button key={f.value} onClick={() => setFilter(f.value)}
              className={`px-3 py-2 transition-colors ${filter === f.value ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {suppliers.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">No suppliers found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium text-left">Name</th>
                <th className="px-4 py-3 font-medium text-left">Contact</th>
                <th className="px-4 py-3 font-medium text-left">Phone</th>
                <th className="px-4 py-3 font-medium text-left">GSTIN</th>
                <th className="px-4 py-3 font-medium text-left">Status</th>
                <th className="px-4 py-3 font-medium text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s.id} className={`border-b last:border-0 hover:bg-slate-50 ${!s.is_active ? 'opacity-60' : ''}`}>
                  <td className="px-4 py-3 font-medium text-slate-800">{s.name}</td>
                  <td className="px-4 py-3 text-slate-600">{s.contact_person || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{s.phone || '—'}</td>
                  <td className="px-4 py-3 text-slate-500 font-mono text-xs">{s.gstin || '—'}</td>
                  <td className="px-4 py-3">
                    <Badge variant={s.is_active ? 'green' : 'gray'}>{s.is_active ? 'Active' : 'Inactive'}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2 items-center">
                      <button onClick={() => setEditSupplier(s)} className="text-slate-400 hover:text-blue-600" title="Edit">
                        <FiEdit2 size={15} />
                      </button>
                      <button
                        onClick={() => setToggleTarget(s)}
                        title={s.is_active ? 'Deactivate' : 'Activate'}
                        className={`${s.is_active ? 'text-slate-400 hover:text-red-500' : 'text-slate-400 hover:text-green-600'}`}>
                        <FiPower size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal isOpen={showAdd} onClose={() => setShowAdd(false)} title="Add Supplier">
        <SupplierForm onSuccess={() => { setShowAdd(false); fetchSuppliers(); }} onCancel={() => setShowAdd(false)} />
      </Modal>

      <Modal isOpen={!!editSupplier} onClose={() => setEditSupplier(null)} title="Edit Supplier">
        <SupplierForm supplier={editSupplier} onSuccess={() => { setEditSupplier(null); fetchSuppliers(); }} onCancel={() => setEditSupplier(null)} />
      </Modal>

      <ConfirmDialog
        isOpen={!!toggleTarget}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleToggle}
        title={toggleTarget?.is_active ? 'Deactivate Supplier' : 'Activate Supplier'}
        message={
          toggleTarget?.is_active
            ? `Deactivate "${toggleTarget?.name}"? They will no longer appear in active supplier lists.`
            : `Activate "${toggleTarget?.name}"? They will be available for new purchase orders.`
        }
        confirmLabel={toggleTarget?.is_active ? 'Deactivate' : 'Activate'}
        danger={toggleTarget?.is_active}
      />
    </div>
  );
}
