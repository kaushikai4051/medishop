import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiPrinter, FiXCircle, FiCopy } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import api from '../../services/api';
import Badge from '../common/Badge';
import ConfirmDialog from '../common/ConfirmDialog';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [invoice, setInvoice] = useState(null);
  const [showCancel, setShowCancel] = useState(false);

  useEffect(() => {
    api.get(`/invoices/${id}`).then((r) => setInvoice(r.data));
  }, [id]);

  const openPDF = async (duplicate = false) => {
    try {
      const url = duplicate ? `/invoices/${id}/pdf?duplicate=true` : `/invoices/${id}/pdf`;
      const res = await api.get(url, { responseType: 'blob' });
      const blobUrl = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = blobUrl;
      a.target = '_blank';
      a.click();
      URL.revokeObjectURL(blobUrl);
    } catch {
      toast.error('Failed to generate PDF');
    }
  };

  const handleCancel = async () => {
    try {
      await api.put(`/invoices/${id}/cancel`);
      toast.success('Invoice cancelled');
      api.get(`/invoices/${id}`).then((r) => setInvoice(r.data));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel');
    }
  };

  if (!invoice) return <div className="text-slate-400 text-sm">Loading…</div>;

  const hasItemDiscount = invoice.items?.some((i) => parseFloat(i.discount_percent) > 0);
  const hasGst = invoice.items?.some((i) => parseFloat(i.gst_percent) > 0);

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="text-slate-400 hover:text-slate-600">
          <FiArrowLeft size={20} />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-slate-800">{invoice.invoice_number}</h1>
          <div className="flex gap-2 mt-1">
            {invoice.is_cancelled && <Badge variant="red">Cancelled</Badge>}
            <Badge variant={invoice.payment_status === 'paid' ? 'green' : 'yellow'}>{invoice.payment_status}</Badge>
            <span className="text-slate-400 text-xs">{formatDate(invoice.sale_date)}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => openPDF(false)}
            className="flex items-center gap-1.5 text-sm bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg"
          >
            <FiPrinter size={14} /> PDF
          </button>
          <button
            onClick={() => openPDF(true)}
            className="flex items-center gap-1.5 text-sm border border-indigo-300 text-indigo-600 hover:bg-indigo-50 px-3 py-1.5 rounded-lg"
            title="Print a duplicate copy with watermark"
          >
            <FiCopy size={14} /> Duplicate
          </button>
          {!invoice.is_cancelled && (
            <button
              onClick={() => setShowCancel(true)}
              className="flex items-center gap-1.5 text-sm border border-red-300 text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg"
            >
              <FiXCircle size={14} /> Cancel
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-2 gap-3 text-sm">
        <div><p className="text-xs text-slate-400">Customer</p><p className="font-medium">{invoice.customer_name}</p></div>
        <div><p className="text-xs text-slate-400">Phone</p><p className="font-medium">{invoice.customer_phone || '—'}</p></div>
        <div><p className="text-xs text-slate-400">Payment</p><p className="font-medium capitalize">{invoice.payment_method}</p></div>
        <div><p className="text-xs text-slate-400">Date</p><p className="font-medium">{formatDate(invoice.sale_date)}</p></div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium text-left">Product</th>
              <th className="px-4 py-3 font-medium text-left">Batch</th>
              <th className="px-4 py-3 font-medium text-right">Qty</th>
              <th className="px-4 py-3 font-medium text-right">Rate</th>
              {hasItemDiscount && <th className="px-4 py-3 font-medium text-right">Disc%</th>}
              {hasGst && <th className="px-4 py-3 font-medium text-right">GST%</th>}
              {hasGst && <th className="px-4 py-3 font-medium text-right">GST Amt</th>}
              <th className="px-4 py-3 font-medium text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items?.map((item) => (
              <tr key={item.id} className="border-b last:border-0">
                <td className="px-4 py-3">{item.Product?.name}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-500">{item.batch_number || '—'}</td>
                <td className="px-4 py-3 text-right">{item.quantity}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(item.unit_price)}</td>
                {hasItemDiscount && (
                  <td className="px-4 py-3 text-right">
                    {parseFloat(item.discount_percent) > 0
                      ? <span className="text-red-600">{parseFloat(item.discount_percent)}%</span>
                      : <span className="text-slate-300">—</span>}
                  </td>
                )}
                {hasGst && (
                  <td className="px-4 py-3 text-right">
                    {parseFloat(item.gst_percent) > 0
                      ? <span className="text-indigo-600">{parseFloat(item.gst_percent)}%</span>
                      : <span className="text-slate-300">—</span>}
                  </td>
                )}
                {hasGst && (
                  <td className="px-4 py-3 text-right text-indigo-600">
                    {parseFloat(item.gst_amount) > 0 ? formatCurrency(item.gst_amount) : <span className="text-slate-300">—</span>}
                  </td>
                )}
                <td className="px-4 py-3 text-right font-medium">{formatCurrency(item.total_price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="px-4 py-3 border-t bg-slate-50 text-sm space-y-1">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span><span>{formatCurrency(invoice.subtotal)}</span>
          </div>
          {parseFloat(invoice.discount_amount) > 0 && (
            <div className="flex justify-between text-red-600">
              <span>Bill Discount ({parseFloat(invoice.discount_percent)}%)</span>
              <span>-{formatCurrency(invoice.discount_amount)}</span>
            </div>
          )}
          {parseFloat(invoice.tax_amount) > 0 && (
            <div className="flex justify-between text-indigo-600">
              <span>GST</span>
              <span>+{formatCurrency(invoice.tax_amount)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-slate-800 text-base border-t pt-1">
            <span>Grand Total</span><span>{formatCurrency(invoice.grand_total)}</span>
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={showCancel}
        onClose={() => setShowCancel(false)}
        onConfirm={handleCancel}
        title="Cancel Invoice"
        message="Cancelling this invoice will restore stock to all deducted batches. This cannot be undone."
        confirmLabel="Cancel Invoice"
        danger
      />
    </div>
  );
}
