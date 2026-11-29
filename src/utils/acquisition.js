/**
 * Ghi nhận mẹ đến từ đâu (UTM lần chạm đầu) để gửi kèm lúc đăng ký.
 *
 * - Khi mẹ mở momoi.com.vn qua link có ?utm_source=... (ví dụ từ camnang.momoi.com.vn),
 *   lưu nguồn vào trình duyệt 30 ngày. Chỉ lưu LẦN ĐẦU: link sau không ghi đè.
 * - Không có UTM nhưng mẹ đi từ trang cẩm nang sang thì vẫn ghi nguồn "camnang".
 * - Lúc đăng ký, authController gửi nguồn đã lưu lên backend rồi xoá đi.
 * Chỉ lưu tên nguồn/bài viết, không lưu thông tin cá nhân.
 */

const KEY = 'momoi_acquisition';
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
// Địa chỉ trang cẩm nang (project momoi-camnang trên Vercel). Khi tên miền
// camnang.momoi.com.vn chạy rồi thì đổi giá trị mặc định này, hoặc đặt VITE_CAMNANG_URL.
export const CAMNANG_URL = (import.meta.env.VITE_CAMNANG_URL || 'https://momoi-camnang.vercel.app').replace(/\/$/, '');
const CAMNANG_HOSTS = new Set(['camnang.momoi.com.vn', new URL(CAMNANG_URL).hostname]);

const clean = (value) => {
  if (!value) return null;
  const v = String(value).trim().toLowerCase().slice(0, 100);
  return v || null;
};

function read() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data?.source || !data.firstSeenAt) return null;
    if (Date.now() - new Date(data.firstSeenAt).getTime() > MAX_AGE_MS) {
      window.localStorage.removeItem(KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

/** Gọi một lần khi web khởi động (main.jsx). */
export function captureAcquisition() {
  if (typeof window === 'undefined' || read()) return;

  const params = new URLSearchParams(window.location.search);
  let source = clean(params.get('utm_source'));
  let medium = clean(params.get('utm_medium'));
  let campaign = clean(params.get('utm_campaign'));
  const content = clean(params.get('utm_content'));

  if (!source && document.referrer) {
    try {
      const ref = new URL(document.referrer);
      if (CAMNANG_HOSTS.has(ref.hostname)) {
        source = 'camnang';
        medium = 'referral';
        campaign = ref.pathname.split('/').filter(Boolean).pop() || 'trang-chu';
      }
    } catch {
      // referrer không hợp lệ: bỏ qua
    }
  }

  if (!source) return;
  try {
    window.localStorage.setItem(
      KEY,
      JSON.stringify({ source, medium, campaign, content, firstSeenAt: new Date().toISOString() })
    );
  } catch {
    // Trình duyệt chặn lưu trữ: không ghi được nguồn, đăng ký vẫn bình thường.
  }
}

/** Nguồn đã lưu (hoặc null) để gửi kèm form đăng ký. */
export function getAcquisitionForSignup() {
  if (typeof window === 'undefined') return null;
  return read();
}

export function clearAcquisition() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // bỏ qua
  }
}

/** Link sang trang cẩm nang, gắn UTM để trang cẩm nang biết người đọc đến từ app. */
export function camnangLink(medium, campaign) {
  const url = new URL(CAMNANG_URL);
  url.searchParams.set('utm_source', 'momoi_app');
  url.searchParams.set('utm_medium', medium);
  url.searchParams.set('utm_campaign', campaign);
  return url.toString();
}
