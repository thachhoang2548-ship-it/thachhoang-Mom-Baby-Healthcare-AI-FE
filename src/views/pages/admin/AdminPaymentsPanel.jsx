import React, { useEffect, useMemo, useState } from 'react';
import { Download, Search, SlidersHorizontal } from 'lucide-react';
import toast from 'react-hot-toast';
import adminService from '../../../models/services/adminService';

const formatMoney = (amount) => `${Number(amount || 0).toLocaleString('vi-VN')} đ`;
const formatDate = (value) => (value ? new Date(value).toLocaleString('vi-VN') : 'Chưa có');
const currentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const STATUS_META = {
  Completed: { badge: 'bg-status-ok-bg text-status-ok-text border-status-ok-line', label: 'Hoàn tất' },
  Pending: { badge: 'bg-status-warn-bg text-status-warn-text border-status-warn-line', label: 'Đang chờ' },
  Failed: { badge: 'bg-status-danger-bg text-status-danger-text border-status-danger-line', label: 'Thất bại' },
  Cancelled: { badge: 'bg-theme-page text-theme-muted border-theme-line', label: 'Đã hủy' },
};

export default function AdminPaymentsPanel() {
  const [emailFilter, setEmailFilter] = useState('');
  const [month, setMonth] = useState(currentMonth);
  const [transactions, setTransactions] = useState([]);
  const [completedRevenue, setCompletedRevenue] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadTransactions = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const [year, monthNumber] = month.split('-').map(Number);
        const lastDay = new Date(year, monthNumber, 0).getDate();
        const response = await adminService.getPaymentTransactions({
          status: 'Completed',
          email: emailFilter.trim() || undefined,
          from: `${month}-01`,
          to: `${month}-${String(lastDay).padStart(2, '0')}`,
        });
        const result = response?.data ?? response;
        const rows = Array.isArray(result?.transactions) ? result.transactions : [];
        if (!cancelled) {
          setTransactions(rows);
          setCompletedRevenue(Number(result?.completedRevenue ?? rows.reduce((sum, row) => sum + Number(row.amount || 0), 0)));
        }
      } catch {
        if (!cancelled) {
          setTransactions([]);
          setCompletedRevenue(0);
          setLoadError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadTransactions();
    return () => { cancelled = true; };
  }, [emailFilter, month]);

  const monthLabel = useMemo(() => {
    const [year, monthNumber] = month.split('-').map(Number);
    return new Date(year, monthNumber - 1, 1).toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' });
  }, [month]);

  const exportCsv = () => {
    if (transactions.length === 0) {
      toast.error('Không có giao dịch trong tháng đã chọn để xuất.');
      return;
    }
    const header = ['OrderCode', 'Email', 'Plan', 'Amount', 'Status', 'Method', 'PaidAt'];
    const rows = transactions.map((item) => [
      item.orderCode,
      item.userEmail,
      item.planCode,
      item.amount,
      item.status,
      item.paymentMethod,
      item.paidAt || item.updatedAt || '',
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `momoi-transactions-${month}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <section className="bg-theme-surface rounded-3xl border border-theme-line p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-theme-ink flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-theme-brand" aria-hidden="true" />
            <span>Đối soát giao dịch thanh toán</span>
          </h3>
          <p className="text-xs text-theme-muted font-medium mt-0.5">
            Giao dịch hoàn tất trong {monthLabel}; dữ liệu được tải trực tiếp từ máy chủ.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="admin-payment-month">Chọn tháng giao dịch</label>
          <input
            id="admin-payment-month"
            type="month"
            value={month}
            max={currentMonth()}
            onChange={(event) => event.target.value && setMonth(event.target.value)}
            className="min-h-[44px] px-3.5 py-2 rounded-2xl border border-theme-line bg-theme-page/60 text-xs sm:text-sm font-semibold text-theme-ink focus:outline-none focus:ring-2 focus:ring-theme-brand"
          />
          <div className="relative">
            <Search className="w-4 h-4 text-theme-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <label htmlFor="admin-payment-email" className="sr-only">Tìm theo email khách hàng</label>
            <input
              id="admin-payment-email"
              value={emailFilter}
              onChange={(event) => setEmailFilter(event.target.value)}
              placeholder="Tìm theo email..."
              className="min-h-[44px] pl-10 pr-3.5 py-2 rounded-2xl border border-theme-line bg-theme-page/60 text-xs sm:text-sm font-semibold text-theme-ink placeholder:text-theme-muted focus:outline-none focus:ring-2 focus:ring-theme-brand"
            />
          </div>
          <button
            type="button"
            onClick={exportCsv}
            disabled={loading || transactions.length === 0}
            className="min-h-[44px] px-4 py-2 rounded-2xl bg-theme-ink text-theme-surface hover:bg-theme-brand disabled:opacity-50 text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Xuất CSV</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl bg-status-ok-bg border border-status-ok-line p-4">
          <p className="text-xs font-bold text-status-ok-text">Doanh thu hoàn tất trong tháng</p>
          <p className="text-lg font-extrabold text-status-ok-text mt-1">{formatMoney(completedRevenue)}</p>
        </div>
        <div className="rounded-2xl bg-theme-page border border-theme-line p-4">
          <p className="text-xs font-bold text-theme-muted">Giao dịch trong tháng</p>
          <p className="text-lg font-extrabold text-theme-ink mt-1">{transactions.length}</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-theme-page text-theme-muted font-bold border-b border-theme-line">
            <tr>
              <th className="px-4 py-3">Mã đơn</th>
              <th className="px-4 py-3">Khách hàng</th>
              <th className="px-4 py-3">Gói</th>
              <th className="px-4 py-3">Số tiền</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3">Thời gian</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-theme-line">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-theme-muted font-semibold">Đang tải giao dịch...</td></tr>
            ) : loadError ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-status-danger-text font-semibold">Không tải được dữ liệu giao dịch từ máy chủ.</td></tr>
            ) : transactions.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-theme-muted font-semibold">Không có giao dịch hoàn tất trong tháng này.</td></tr>
            ) : (
              transactions.map((txn) => {
                const status = STATUS_META[txn.status] || STATUS_META.Cancelled;
                return (
                  <tr key={txn.id || txn.orderCode} className="hover:bg-theme-page/50">
                    <td className="px-4 py-3.5 font-bold text-theme-ink whitespace-nowrap">{txn.orderCode}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-theme-ink">{txn.userName || 'Người dùng'}</p>
                      <p className="text-xs text-theme-muted">{txn.userEmail}</p>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-theme-ink">{txn.planCode} ({txn.durationMonths} tháng)</td>
                    <td className="px-4 py-3.5 font-extrabold text-theme-ink whitespace-nowrap">{formatMoney(txn.amount)}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className={`inline-flex px-2.5 py-1 rounded-full border text-xs font-bold ${status.badge}`}>{status.label}</span>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-theme-muted whitespace-nowrap">{formatDate(txn.paidAt || txn.updatedAt)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
