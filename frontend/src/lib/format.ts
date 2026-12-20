const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

/** 10000 -> "Rp 10.000" */
export const formatRupiah = (amount: number) => rupiah.format(amount).replace(/\u00a0/g, ' ')

/** ISO -> "21 Des 2026 14.05" */
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

/** "+6281234567890" -> link WhatsApp dengan pesan awal (hanya angka yang dipakai wa.me). */
export const whatsappLink = (phone: string, text: string) =>
  `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
