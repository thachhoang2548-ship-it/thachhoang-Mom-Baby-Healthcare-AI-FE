// Tiện ích chọn tháng cho trang quản trị thanh toán.
// Mọi mốc ngày tính theo giờ Việt Nam (Asia/Ho_Chi_Minh).

const VN_TZ = 'Asia/Ho_Chi_Minh';
const pad = (value) => String(value).padStart(2, '0');

const toDateKey = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** "YYYY-MM-DD" theo giờ Việt Nam của một mốc thời gian. */
export const vnDayKey = (timestamp) =>
  timestamp ? new Date(timestamp).toLocaleString('sv-SE', { timeZone: VN_TZ }).slice(0, 10) : '';

/** "YYYY-MM" của tháng hiện tại (giờ Việt Nam). */
export const currentMonthKey = () => vnDayKey(new Date()).slice(0, 7);

export const todayKey = () => vnDayKey(new Date());

export const isCurrentMonth = (monthKey) => monthKey === currentMonthKey();

export const parseMonthKey = (monthKey) => {
  const [year, month] = monthKey.split('-').map(Number);
  return { year, monthIndex: month - 1 };
};

export const daysInMonth = (monthKey) => {
  const { year, monthIndex } = parseMonthKey(monthKey);
  return new Date(year, monthIndex + 1, 0).getDate();
};

/** "tháng 11/2026" */
export const formatMonthLabel = (monthKey) => {
  const { year, monthIndex } = parseMonthKey(monthKey);
  return `tháng ${monthIndex + 1}/${year}`;
};

/** n tháng gần nhất, mới nhất trước: [{ value: "2026-12", label: "Tháng 12/2026" }, ...] */
export const recentMonthOptions = (count = 12) => {
  const { year, monthIndex } = parseMonthKey(currentMonthKey());
  return Array.from({ length: count }, (_, offset) => {
    const date = new Date(year, monthIndex - offset, 1);
    const value = `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
    return { value, label: `Tháng ${date.getMonth() + 1}/${date.getFullYear()}` };
  });
};

/**
 * Tham số from/to gửi lên /api/admin/payments/transactions.
 * Backend so ngày theo mốc UTC (lệch 7 tiếng so với giờ VN), nên lấy rộng
 * thêm 1 ngày phía trước rồi lọc lại chính xác bằng isInMonth ở phía client.
 */
export const getMonthQuery = (monthKey) => {
  const { year, monthIndex } = parseMonthKey(monthKey);
  const lastDay = isCurrentMonth(monthKey)
    ? new Date()
    : new Date(year, monthIndex + 1, 0);
  return {
    from: toDateKey(new Date(year, monthIndex, 0)),
    to: toDateKey(lastDay),
  };
};

export const isInMonth = (timestamp, monthKey) => vnDayKey(timestamp).slice(0, 7) === monthKey;
