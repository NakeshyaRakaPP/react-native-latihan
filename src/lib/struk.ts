// Helper untuk fitur Struk (generate struk transaksi).
// Dipakai oleh StrukView, layar struk, dan layar riwayat.
// Semua format mengikuti gaya yang sudah ada di repo dosen:
// rupiah id-ID, tanggal id-ID, warna brand #3828D0.

export interface StrukDompet {
    name: string;
    balance: number;
}

export interface StrukTransaksi {
    id: string;
    type: 'in' | 'out';
    amount: number;
    method: string;
    note: string;
    transaction_at: string;
    receipt_name: string | null;
    dompet: StrukDompet | null;
}

export function formatRupiah(value: number): string {
    return 'Rp ' + Math.max(0, Math.floor(value)).toLocaleString('id-ID', {
        maximumFractionDigits: 0,
    });
}

const NAMA_BULAN = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const NAMA_HARI = [
    'Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu',
];

/** "Senin, 7 Des 2026, 16:49" — dipakai di badan struk. */
export function formatTanggalStruk(isoStr: string): string {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${NAMA_HARI[d.getDay()]}, ${d.getDate()} ${NAMA_BULAN[d.getMonth()]} ${d.getFullYear()}, ${hh}:${mm}`;
}

/** "Hari ini, 16:49" / "Kemarin, 16:49" / "7 Des, 16:49" — dipakai di daftar transaksi. */
export function formatTanggalList(isoStr: string): string {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diffDays = Math.round((startOfToday - startOfTarget) / (1000 * 60 * 60 * 24));
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    if (diffDays === 0) return `Hari ini, ${hh}:${mm}`;
    if (diffDays === 1) return `Kemarin, ${hh}:${mm}`;
    return `${d.getDate()} ${NAMA_BULAN[d.getMonth()]}, ${hh}:${mm}`;
}

/**
 * Nomor struk yang mudah dibaca manusia, diturunkan dari id transaksi
 * (uuid) dan tanggalnya, contoh: STRK-20261207-3F9A2B.
 * Stabil: transaksi yang sama selalu menghasilkan nomor yang sama.
 */
export function nomorStruk(id: string, isoStr: string): string {
    const d = new Date(isoStr);
    const ymd = Number.isNaN(d.getTime())
        ? '00000000'
        : `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
              d.getDate()
          ).padStart(2, '0')}`;
    const suffix = (id || '').replace(/-/g, '').slice(0, 6).toUpperCase() || '000000';
    return `STRK-${ymd}-${suffix}`;
}

/** Nama file gambar struk, contoh: struk-STRK-20261207-3F9A2B.png */
export function namaFileStruk(id: string, isoStr: string): string {
    return `struk-${nomorStruk(id, isoStr)}.png`;
}

/** Path file struk di bucket Storage 'struk': <userId>/<transaksiId>.png */
export function pathStorageStruk(userId: string, transaksiId: string): string {
    return `${userId}/${transaksiId}.png`;
}

/**
 * receipt_name berisi path Storage (ada karakter '/') kalau struk hasil
 * generate sudah pernah disimpan; kalau tidak, isinya nama file lampiran
 * foto struk dari form (mis. struk_pembayaran_des_1649.jpg) atau null.
 */
export function isPathStorage(receiptName: string | null | undefined): boolean {
    return !!receiptName && receiptName.includes('/');
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/**
 * HTML struk untuk PDF (expo-print). Satu halaman sempit ala struk
 * printer thermal: lebar 320px, font monospace, garis putus-putus.
 */
export function buildStrukHtml(tx: StrukTransaksi, saldoDompet: number | null): string {
    const isCashIn = tx.type === 'in';
    const nomor = nomorStruk(tx.id, tx.transaction_at);
    const tanggal = formatTanggalStruk(tx.transaction_at);
    const nominal = formatRupiah(tx.amount);
    const saldo = saldoDompet === null ? '-' : formatRupiah(saldoDompet);
    const jenis = isCashIn ? 'Cash In (Masuk)' : 'Cash Out (Keluar)';
    const warnaNominal = isCashIn ? '#15803D' : '#C81E1E';

    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @page { size: 360px auto; margin: 12px; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Courier New', Courier, monospace; color: #111827; }
  .struk { width: 320px; margin: 0 auto; padding: 16px 12px; }
  .center { text-align: center; }
  .brand { font-size: 22px; font-weight: bold; letter-spacing: 2px; }
  .brand-sub { font-size: 11px; letter-spacing: 4px; color: #4B5563; }
  .title { font-size: 13px; font-weight: bold; margin-top: 10px; letter-spacing: 1px; }
  .dash { border-top: 1px dashed #9CA3AF; margin: 12px 0; }
  .row { display: flex; justify-content: space-between; font-size: 12px; padding: 3px 0; }
  .row .label { color: #4B5563; }
  .row .value { font-weight: bold; text-align: right; }
  .nominal { text-align: center; margin: 10px 0 2px; }
  .nominal .amount { font-size: 24px; font-weight: bold; color: ${warnaNominal}; }
  .badge { display: inline-block; font-size: 11px; font-weight: bold; padding: 3px 10px; border-radius: 999px; background: ${isCashIn ? '#DCFCE7' : '#FDE8E8'}; color: ${isCashIn ? '#15803D' : '#C81E1E'}; }
  .footer { text-align: center; font-size: 11px; color: #4B5563; line-height: 1.6; }
</style>
</head>
<body>
  <div class="struk">
    <div class="center">
      <div class="brand">PAYNEX</div>
      <div class="brand-sub">E-WALLET</div>
      <div class="title">BUKTI TRANSAKSI</div>
    </div>
    <div class="dash"></div>
    <div class="row"><span class="label">No. Struk</span><span class="value">${nomor}</span></div>
    <div class="row"><span class="label">Tanggal</span><span class="value">${tanggal}</span></div>
    <div class="row"><span class="label">Jenis</span><span class="value">${jenis}</span></div>
    <div class="row"><span class="label">Dompet</span><span class="value">${escapeHtml(tx.dompet?.name ?? '-')}</span></div>
    <div class="row"><span class="label">Metode</span><span class="value">${escapeHtml(tx.method || '-')}</span></div>
    <div class="row"><span class="label">Catatan</span><span class="value">${escapeHtml(tx.note || '-')}</span></div>
    <div class="dash"></div>
    <div class="nominal">
      <div><span class="badge">${isCashIn ? 'PEMASUKAN' : 'PENGELUARAN'}</span></div>
      <div class="amount">${isCashIn ? '+' : '-'}${nominal}</div>
    </div>
    <div class="dash"></div>
    <div class="row"><span class="label">Status</span><span class="value">Berhasil</span></div>
    <div class="row"><span class="label">Saldo Dompet Saat Ini</span><span class="value">${saldo}</span></div>
    <div class="dash"></div>
    <div class="footer">
      Terima kasih telah bertransaksi di PAYNEX.<br />
      Struk ini adalah bukti sah transaksi Anda.
    </div>
  </div>
</body>
</html>`;
}
