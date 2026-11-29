import React, { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Download, History, Pencil, RefreshCw, Search, Share2, X } from "lucide-react";
import adminService from "../../../models/services/adminService";

/**
 * Tab "Nguồn người dùng": mẹ đến từ đâu khi đăng ký (UTM lần chạm đầu).
 * Mọi con số đếm từ tài khoản và giao dịch thật trong database.
 * Admin chỉ sửa được NGUỒN của từng tài khoản (khi ghi nhận sai), có ghi lý do và lịch sử.
 */

const UNKNOWN = "__none__";

const SOURCE_LABELS = {
  camnang: "Cẩm nang (blog)",
  momoi_app: "App Mom Ơi!",
  facebook: "Facebook",
  tiktok: "TikTok",
  zalo: "Zalo",
  google: "Google",
};
const MEDIUM_LABELS = {
  article: "Bài viết",
  video: "Video",
  home: "Trang chủ",
  category: "Chuyên mục",
  referral: "Bấm link",
  group: "Group",
  social: "Mạng xã hội",
  ads: "Quảng cáo",
};
const CONTENT_LABELS = {
  header: "Nút đầu trang",
  cta_giua: "Nút giữa bài",
  cta_cuoi: "Nút cuối bài",
  footer: "Cuối trang",
  video: "Dưới video",
};

const sourceLabel = (s) => (s ? SOURCE_LABELS[s] || s : "Không rõ nguồn");
const mediumLabel = (m) => (m ? MEDIUM_LABELS[m] || m : "");
const contentLabel = (c) => (c ? CONTENT_LABELS[c] || c : "");
const money = (v) => `${Number(v || 0).toLocaleString("vi-VN")} đ`;
const dateVi = (v) => (v ? new Date(v).toLocaleDateString("vi-VN") : "");
const dateTimeVi = (v) => (v ? new Date(v).toLocaleString("vi-VN") : "");
const percent = (part, total) => (total > 0 ? `${Math.round((part / total) * 100)}%` : "—");
const errorMessage = (err, fallback) => err?.response?.data?.message || fallback;

/** Ngày dạng yyyy-mm-dd theo giờ máy -> mốc 0h giờ máy dạng ISO. */
const startOfDayIso = (ymd) => (ymd ? new Date(`${ymd}T00:00:00`).toISOString() : undefined);
const nextDayIso = (ymd) => {
  if (!ymd) return undefined;
  const d = new Date(`${ymd}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return d.toISOString();
};
const toYmd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const PRESETS = [
  { id: "7d", label: "7 ngày" },
  { id: "30d", label: "30 ngày" },
  { id: "month", label: "Tháng này" },
  { id: "all", label: "Tất cả" },
];

function presetRange(id) {
  const today = new Date();
  if (id === "all") return { from: "", to: "" };
  if (id === "month") return { from: toYmd(new Date(today.getFullYear(), today.getMonth(), 1)), to: toYmd(today) };
  const days = id === "7d" ? 6 : 29;
  const from = new Date(today);
  from.setDate(today.getDate() - days);
  return { from: toYmd(from), to: toYmd(today) };
}

const chip = (active) =>
  `min-h-[40px] rounded-2xl px-3.5 text-xs font-bold sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-brand ${
    active ? "bg-theme-brand text-theme-surface" : "border border-theme-line bg-theme-page text-theme-ink hover:bg-theme-brand-soft"
  }`;

export default function AdminAcquisitionPanel() {
  const [preset, setPreset] = useState("30d");
  const [range, setRange] = useState(() => presetRange("30d"));
  const [report, setReport] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(null); // { source, campaign, label }
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);

  const query = useMemo(() => ({ from: startOfDayIso(range.from), to: nextDayIso(range.to) }), [range]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [reportRes, usersRes] = await Promise.all([
        adminService.getAcquisitionReport(query),
        adminService.getAcquisitionUsers({ ...query, source: filter?.source, campaign: filter?.campaign }),
      ]);
      setReport(reportRes?.data || null);
      setUsers(Array.isArray(usersRes?.data) ? usersRes.data : []);
    } catch (err) {
      toast.error(errorMessage(err, "Không tải được thống kê nguồn người dùng."));
    } finally {
      setLoading(false);
    }
  }, [query, filter]);

  useEffect(() => {
    load();
  }, [load]);

  const choosePreset = (id) => {
    setPreset(id);
    setRange(presetRange(id));
  };

  const visibleUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => `${u.fullName} ${u.email}`.toLowerCase().includes(q));
  }, [users, search]);

  const exportCsv = () => {
    if (visibleUsers.length === 0) {
      toast.error("Không có tài khoản nào để xuất.");
      return;
    }
    const header = ["Họ tên", "Email", "Ngày đăng ký", "Nguồn", "Kênh", "Bài viết / chiến dịch", "Vị trí nút", "Đã trả phí", "Doanh thu", "Admin đã sửa nguồn"];
    const rows = visibleUsers.map((u) => [
      u.fullName,
      u.email,
      dateVi(u.registeredAt),
      u.source || "",
      u.medium || "",
      u.campaign || "",
      u.content || "",
      u.isPaid ? "Có" : "Không",
      u.revenue || 0,
      u.editedByAdmin ? "Có" : "Không",
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    // BOM ở đầu file để Excel đọc đúng tiếng Việt
    const blob = new Blob([String.fromCharCode(0xfeff), csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nguon-nguoi-dung-${range.from || "tat-ca"}-${range.to || ""}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totals = report?.totals || { signups: 0, attributed: 0, paidUsers: 0, revenue: 0 };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-theme-ink">
            <Share2 className="h-5 w-5 text-theme-brand" aria-hidden="true" />
            <span>Mẹ đến từ đâu khi đăng ký</span>
          </h2>
          <p className="max-w-2xl text-sm text-theme-muted">
            Đếm từ tài khoản và giao dịch thật, theo link mẹ bấm lần đầu (ví dụ một bài trên trang cẩm nang). Lọc theo ngày
            đăng ký.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-2xl border border-theme-line bg-theme-surface px-4 text-sm font-bold hover:bg-theme-brand-soft disabled:text-theme-muted"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden="true" />
          Tải lại
        </button>
      </div>

      {/* Khoảng thời gian */}
      <div className="flex flex-wrap items-end gap-2 rounded-3xl border border-theme-line bg-theme-surface p-4">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" onClick={() => choosePreset(p.id)} className={chip(preset === p.id)}>
            {p.label}
          </button>
        ))}
        <label className="ml-1 flex flex-col text-xs font-semibold text-theme-muted">
          Từ ngày
          <input
            type="date"
            value={range.from}
            max={range.to || undefined}
            onChange={(e) => {
              setPreset("custom");
              setRange((r) => ({ ...r, from: e.target.value }));
            }}
            className="mt-1 min-h-[40px] rounded-xl border border-theme-line bg-theme-page px-2 text-sm text-theme-ink"
          />
        </label>
        <label className="flex flex-col text-xs font-semibold text-theme-muted">
          Đến ngày
          <input
            type="date"
            value={range.to}
            min={range.from || undefined}
            onChange={(e) => {
              setPreset("custom");
              setRange((r) => ({ ...r, to: e.target.value }));
            }}
            className="mt-1 min-h-[40px] rounded-xl border border-theme-line bg-theme-page px-2 text-sm text-theme-ink"
          />
        </label>
      </div>

      {/* Tổng quan */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Đăng ký mới" value={totals.signups.toLocaleString("vi-VN")} />
        <Stat label="Có ghi nhận nguồn" value={totals.attributed.toLocaleString("vi-VN")} note={percent(totals.attributed, totals.signups)} />
        <Stat label="Đã mua gói" value={totals.paidUsers.toLocaleString("vi-VN")} note={percent(totals.paidUsers, totals.signups)} />
        <Stat label="Doanh thu gói" value={money(totals.revenue)} note="không tính phí bác sĩ gọi lại" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Theo nguồn */}
        <div className="overflow-x-auto rounded-3xl border border-theme-line bg-theme-surface">
          <h3 className="px-4 pt-4 text-sm font-bold text-theme-ink">Theo nguồn</h3>
          <table className="mt-2 w-full text-left text-xs sm:text-sm">
            <thead className="bg-theme-page text-theme-muted">
              <tr>
                <th className="px-4 py-2.5">Nguồn</th>
                <th className="px-4 py-2.5 text-right">Đăng ký</th>
                <th className="px-4 py-2.5 text-right">Mua gói</th>
                <th className="px-4 py-2.5 text-right">Doanh thu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-theme-line">
              {(report?.bySource || []).map((row) => {
                const key = row.source ?? UNKNOWN;
                const active = filter?.source === key && !filter?.campaign;
                return (
                  <tr key={key} className={active ? "bg-theme-brand-soft" : ""}>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => setFilter({ source: key, label: sourceLabel(row.source) })}
                        className="font-semibold text-theme-ink underline decoration-theme-line underline-offset-4 hover:text-theme-brand"
                      >
                        {sourceLabel(row.source)}
                      </button>
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold">{row.signups}</td>
                    <td className="px-4 py-2.5 text-right">
                      {row.paidUsers} <span className="text-theme-muted">({percent(row.paidUsers, row.signups)})</span>
                    </td>
                    <td className="px-4 py-2.5 text-right">{money(row.revenue)}</td>
                  </tr>
                );
              })}
              {!loading && (report?.bySource || []).length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-theme-muted">
                    Chưa có tài khoản nào đăng ký trong khoảng này.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Theo bài viết / chiến dịch */}
        <div className="overflow-x-auto rounded-3xl border border-theme-line bg-theme-surface">
          <h3 className="px-4 pt-4 text-sm font-bold text-theme-ink">Theo bài viết / chiến dịch</h3>
          <table className="mt-2 w-full text-left text-xs sm:text-sm">
            <thead className="bg-theme-page text-theme-muted">
              <tr>
                <th className="px-4 py-2.5">Bài viết / chiến dịch</th>
                <th className="px-4 py-2.5 text-right">Đăng ký</th>
                <th className="px-4 py-2.5 text-right">Mua gói</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-theme-line">
              {(report?.byCampaign || []).slice(0, 20).map((row) => {
                const key = `${row.source}|${row.medium}|${row.campaign}`;
                const active = filter?.source === row.source && filter?.campaign === row.campaign;
                return (
                  <tr key={key} className={active ? "bg-theme-brand-soft" : ""}>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setFilter({ source: row.source, campaign: row.campaign || undefined, label: row.campaign || sourceLabel(row.source) })
                        }
                        className="text-left font-semibold text-theme-ink underline decoration-theme-line underline-offset-4 hover:text-theme-brand"
                      >
                        {row.campaign || "(không ghi chiến dịch)"}
                      </button>
                      <span className="block text-xs text-theme-muted">
                        {sourceLabel(row.source)}
                        {row.medium ? ` · ${mediumLabel(row.medium)}` : ""}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold">{row.signups}</td>
                    <td className="px-4 py-2.5 text-right">{row.paidUsers}</td>
                  </tr>
                );
              })}
              {!loading && (report?.byCampaign || []).length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-theme-muted">
                    Chưa có tài khoản nào đến từ link có gắn nguồn.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Danh sách tài khoản */}
      <div className="space-y-3 rounded-3xl border border-theme-line bg-theme-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-theme-ink">Tài khoản ({visibleUsers.length})</h3>
            {filter && (
              <span className="inline-flex items-center gap-1 rounded-full bg-theme-brand-soft px-3 py-1 text-xs font-bold text-theme-ink">
                {filter.label}
                <button type="button" onClick={() => setFilter(null)} aria-label="Bỏ lọc" className="rounded-full p-0.5 hover:bg-theme-surface">
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="relative">
              <span className="sr-only">Tìm theo tên hoặc email</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-theme-muted" aria-hidden="true" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên hoặc email"
                className="min-h-[40px] rounded-2xl border border-theme-line bg-theme-page pl-9 pr-3 text-sm"
              />
            </label>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-2xl border border-theme-line px-4 text-sm font-bold hover:bg-theme-brand-soft"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Xuất CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-theme-page text-theme-muted">
              <tr>
                <th className="px-3 py-2.5">Mẹ</th>
                <th className="px-3 py-2.5">Đăng ký</th>
                <th className="px-3 py-2.5">Nguồn</th>
                <th className="px-3 py-2.5">Mua gói</th>
                <th className="px-3 py-2.5"><span className="sr-only">Thao tác</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-theme-line">
              {visibleUsers.map((u) => (
                <tr key={u.userId}>
                  <td className="px-3 py-2.5">
                    <span className="block font-semibold text-theme-ink">{u.fullName || "(chưa có tên)"}</span>
                    <span className="block text-xs text-theme-muted">{u.email}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-theme-muted">{dateVi(u.registeredAt)}</td>
                  <td className="px-3 py-2.5">
                    <span className="font-semibold text-theme-ink">{sourceLabel(u.source)}</span>
                    {u.editedByAdmin && (
                      <span className="ml-1.5 rounded-full border border-status-warn-line bg-status-warn-bg px-1.5 py-0.5 text-[11px] font-bold text-status-warn-text">
                        đã sửa
                      </span>
                    )}
                    {(u.medium || u.campaign || u.content) && (
                      <span className="block text-xs text-theme-muted">
                        {[mediumLabel(u.medium), u.campaign, contentLabel(u.content)].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">{u.isPaid ? money(u.revenue) : <span className="text-theme-muted">Chưa</span>}</td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setEditing(u)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-theme-line px-3 text-xs font-bold hover:bg-theme-brand-soft"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Sửa nguồn
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && visibleUsers.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-theme-muted">
                    Không có tài khoản phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <EditSourceDialog
          user={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </section>
  );
}

function Stat({ label, value, note }) {
  return (
    <div className="rounded-3xl border border-theme-line bg-theme-surface p-4">
      <p className="text-xs font-semibold text-theme-muted">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-theme-ink">{value}</p>
      {note && <p className="mt-0.5 text-xs text-theme-muted">{note}</p>}
    </div>
  );
}

/** Sửa nguồn của một tài khoản. Bắt buộc ghi lý do; lịch sử các lần sửa hiện bên dưới. */
function EditSourceDialog({ user, onClose, onSaved }) {
  const [form, setForm] = useState({
    source: user.source || "",
    medium: user.medium || "",
    campaign: user.campaign || "",
    content: user.content || "",
    reason: "",
  });
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    adminService
      .getAcquisitionHistory(user.userId)
      .then((res) => setHistory(Array.isArray(res?.data) ? res.data : []))
      .catch(() => setHistory([]));
  }, [user.userId]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    if (!form.source.trim()) return toast.error("Cần nhập nguồn.");
    if (form.reason.trim().length < 5) return toast.error("Cần ghi lý do sửa (ít nhất 5 ký tự).");
    setSaving(true);
    try {
      await adminService.updateAcquisition(user.userId, {
        source: form.source,
        medium: form.medium || null,
        campaign: form.campaign || null,
        content: form.content || null,
        reason: form.reason,
      });
      toast.success("Đã cập nhật nguồn và lưu lịch sử.");
      onSaved();
    } catch (err) {
      toast.error(errorMessage(err, "Không cập nhật được nguồn."));
    } finally {
      setSaving(false);
    }
  };

  const field = "mt-1 min-h-[40px] w-full rounded-xl border border-theme-line bg-theme-page px-3 text-sm text-theme-ink";
  const describe = (s, m, c, ct) => [sourceLabel(s), mediumLabel(m), c, contentLabel(ct)].filter(Boolean).join(" · ");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-source-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl bg-theme-surface p-5 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="edit-source-title" className="text-base font-bold text-theme-ink">Sửa nguồn đăng ký</h3>
            <p className="text-sm text-theme-muted">{user.fullName} · {user.email}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng" className="rounded-full p-1.5 hover:bg-theme-page">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={save} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-semibold text-theme-muted">
              Nguồn *
              <input list="acq-sources" value={form.source} onChange={set("source")} className={field} placeholder="camnang" />
              <datalist id="acq-sources">
                {Object.keys(SOURCE_LABELS).map((s) => (
                  <option key={s} value={s}>{SOURCE_LABELS[s]}</option>
                ))}
              </datalist>
            </label>
            <label className="text-xs font-semibold text-theme-muted">
              Kênh
              <input list="acq-mediums" value={form.medium} onChange={set("medium")} className={field} placeholder="article" />
              <datalist id="acq-mediums">
                {Object.keys(MEDIUM_LABELS).map((m) => (
                  <option key={m} value={m}>{MEDIUM_LABELS[m]}</option>
                ))}
              </datalist>
            </label>
            <label className="text-xs font-semibold text-theme-muted">
              Bài viết / chiến dịch
              <input value={form.campaign} onChange={set("campaign")} className={field} placeholder="slug-bai-viet" />
            </label>
            <label className="text-xs font-semibold text-theme-muted">
              Vị trí nút
              <input list="acq-contents" value={form.content} onChange={set("content")} className={field} placeholder="cta_giua" />
              <datalist id="acq-contents">
                {Object.keys(CONTENT_LABELS).map((c) => (
                  <option key={c} value={c}>{CONTENT_LABELS[c]}</option>
                ))}
              </datalist>
            </label>
          </div>
          <label className="block text-xs font-semibold text-theme-muted">
            Lý do sửa * (lưu vào lịch sử)
            <textarea
              rows={2}
              maxLength={500}
              value={form.reason}
              onChange={set("reason")}
              placeholder="Ví dụ: mẹ cho biết đăng ký sau khi đọc bài trong group Facebook"
              className="mt-1 w-full rounded-xl border border-theme-line bg-theme-page p-3 text-sm text-theme-ink"
            />
          </label>
          <p className="text-xs text-theme-muted">Giá trị được lưu dạng chữ thường, không dấu, ví dụ "facebook", "an-dam-6-thang".</p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="min-h-[40px] rounded-2xl border border-theme-line px-4 text-sm font-bold hover:bg-theme-page">
              Huỷ
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] rounded-2xl bg-theme-brand px-4 text-sm font-bold text-theme-surface hover:bg-theme-ink disabled:bg-theme-line disabled:text-theme-muted"
            >
              {saving ? "Đang lưu..." : "Lưu"}
            </button>
          </div>
        </form>

        <div className="space-y-2 border-t border-theme-line pt-3">
          <p className="flex items-center gap-1.5 text-xs font-bold text-theme-muted">
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            Lịch sử sửa nguồn
          </p>
          {history.length === 0 ? (
            <p className="text-xs text-theme-muted">
              Chưa sửa lần nào. Nguồn hiện tại do hệ thống ghi nhận lúc đăng ký
              {user.firstSeenAt ? ` (link được mở lần đầu lúc ${dateTimeVi(user.firstSeenAt)})` : ""}.
            </p>
          ) : (
            <ul className="space-y-2">
              {history.map((h, i) => (
                <li key={i} className="rounded-xl bg-theme-page p-2.5 text-xs">
                  <p className="font-semibold text-theme-ink">
                    {dateTimeVi(h.changedAt)} · {h.changedBy}
                  </p>
                  <p className="text-theme-muted">
                    {describe(h.oldSource, h.oldMedium, h.oldCampaign, h.oldContent)} → {describe(h.newSource, h.newMedium, h.newCampaign, h.newContent)}
                  </p>
                  <p className="text-theme-ink">Lý do: {h.reason}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
