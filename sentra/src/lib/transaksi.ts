import { rupiah } from "./api";

export type DetailTransaksi = {
    id: number;
    produk_id: number;
    jumlah: number;
    harga: number;
    sub_total: number;
    produk?: { id: number; nama: string } | null;
};

export type Transaksi = {
    id: number;
    nama_pelanggan: string | null;
    no_hp: string | null;
    sub_total: number;
    pajak: number;
    total_bayar: number;
    toko_id: number;
    created_at: string;
    toko?: { id: number; nama: string } | null;
    pengguna?: { id: number; nama: string } | null;
    detail_transaksi?: DetailTransaksi[];
};

export const formatTanggal = (iso?: string | null) =>
    iso
        ? new Date(iso).toLocaleString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        })
        : "-";

const esc = (s: string) =>
    s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export function cetakStruk(t: Transaksi): boolean {
    const win = window.open("", "_blank", "width=380,height=600");
    if (!win) return false;

    const baris = (t.detail_transaksi ?? [])
        .map(
            (d) =>
                `<tr><td>${esc(d.produk?.nama ?? `Produk #${d.produk_id}`)} x${d.jumlah}</td><td class="r">${rupiah(d.sub_total)}</td></tr>`
        )
        .join("");

    win.document.write(`<html><head><title>Struk #${t.id}</title>
<style>
  body { font-family: monospace; font-size: 12px; width: 280px; margin: 0 auto; padding: 12px; }
  h2 { text-align: center; margin: 0 0 4px; }
  p { margin: 2px 0; text-align: center; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  td { padding: 2px 0; }
  .r { text-align: right; }
  .line { border-top: 1px dashed #000; margin: 6px 0; }
  .total { font-weight: bold; }
</style></head><body>
  <h2>sentra</h2>
  <p>${esc(t.toko?.nama ?? "-")}</p>
  <p>Kasir: ${esc(t.pengguna?.nama ?? "-")}</p>
  <p>${esc(formatTanggal(t.created_at))}</p>
  ${t.nama_pelanggan ? `<p>Pelanggan: ${esc(t.nama_pelanggan)}</p>` : ""}
  <div class="line"></div>
  <table>${baris}</table>
  <div class="line"></div>
  <table>
    <tr><td>Subtotal</td><td class="r">${rupiah(t.sub_total)}</td></tr>
    <tr><td>PPN</td><td class="r">${rupiah(t.pajak)}</td></tr>
    <tr class="total"><td>TOTAL</td><td class="r">${rupiah(t.total_bayar)}</td></tr>
  </table>
  <div class="line"></div>
  <p>Terima kasih!</p>
</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => {
        win.print();
        win.close();
    }, 250);

    return true;
}