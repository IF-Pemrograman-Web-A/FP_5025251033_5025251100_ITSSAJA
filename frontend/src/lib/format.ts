const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

/** 10000 -> "Rp 10.000" */
export const formatRupiah = (amount: number) => rupiah.format(amount).replace(/\u00a0/g, ' ')
