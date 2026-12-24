// Quotation pricing: package/custom line items -> totals.

/**
 * items: [{ name, qty, unitPrice, kind: 'service'|'adspend'|'admin'|'custom', adSpendPct? }]
 * pkg-level ad spend & admin % are applied on service items.
 */
export function calculateQuote({ items = [], discountPct = 0, adSpend = 0, adminPct = 0, gstPct = 0 }) {
  let serviceTotal = 0
  let adSpendTotal = asAmount(adSpend)
  let adminTotal = 0

  for (const it of items) {
    const qty = asAmount(it.qty)
    const unit = asAmount(it.unitPrice)
    const line = qty * unit
    if (it.kind === 'adspend') adSpendTotal += line
    else if (it.kind === 'admin') adminTotal += line
    else if (it.kind === 'custom') serviceTotal += line
    else {
      serviceTotal += line
      if (it.adSpendPct) adSpendTotal += line * (Number(it.adSpendPct) / 100)
    }
  }

  // Admin cost as % of (services + ad spend) unless explicit admin lines exist
  const hasAdminLine = items.some((i) => i.kind === 'admin')
  const adminBase = serviceTotal + adSpendTotal
  const adminRate = asAmount(adminPct)
  if (!hasAdminLine && adminRate) adminTotal = adminBase * (adminRate / 100)

  const subtotal = serviceTotal + adSpendTotal + adminTotal
  const discountRate = asAmount(discountPct)
  const discount = subtotal * discountRate / 100
  const taxable = subtotal - discount
  const gst = roundMoney(taxable * asAmount(gstPct) / 100)
  const total = taxable + gst

  return {
    serviceTotal: roundMoney(serviceTotal),
    adSpend: roundMoney(adSpendTotal),
    adminCost: roundMoney(adminTotal),
    subtotal: roundMoney(subtotal),
    discount: roundMoney(discount),
    discountPct: discountRate,
    gst: roundMoney(gst),
    gstPct: asAmount(gstPct),
    total: roundMoney(total),
  }
}

const asAmount = (value) => {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : 0
}

const roundMoney = (value) => Math.round((value + Number.EPSILON) * 100) / 100
