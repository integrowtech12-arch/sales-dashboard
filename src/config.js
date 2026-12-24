// IntegrowTech brand configuration.
// Update these values to match the final brand guide / logo.
export const BRAND = {
  name: 'IntegrowTech',
  tagline: 'Digital Growth Partners',
  // Primary brand colors (hex). Adjust to match the logo.
  colors: {
    primary: '#4F46E5',   // indigo
    primaryDark: '#3730A3',
    accent: '#F59E0B',    // amber
    ink: '#111827',
    muted: '#6B7280',
    bg: '#F8FAFC',
    card: '#FFFFFF',
    border: '#E5E7EB',
    success: '#059669',
    danger: '#DC2626',
  },
  // Company details used on the quotation PDF. Admins can override per-quote.
  company: {
    legalName: 'IntegrowTech',
    poweredBy: 'Hemdip Multi Services LLP',
    address: '',
    phone: '+91 87889 28766',
    email: '',
    website: 'www.integrowtech.in',
    gstin: '',
  },
  currency: '₹',
  currencyCode: 'INR',
}

export const fmtMoney = (n, currency = BRAND.currency) => {
  const amount = Number(n)
  return `${currency}${(Number.isFinite(amount) ? amount : 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}
