// Warranty rules: 2 free maintenance visits within 12 months of handover (BAST).
export const FREE_VISIT_LIMIT = 2
export const WARRANTY_MONTHS = 12

export function addMonths(date, months) {
  const d = new Date(date)
  d.setMonth(d.getMonth() + months)
  return d
}

export function warrantyInfo(customer, now = new Date()) {
  const bast = customer?.bastDate ? new Date(customer.bastDate) : null
  const expiry = customer?.warrantyExpiry
    ? new Date(customer.warrantyExpiry)
    : bast ? addMonths(bast, WARRANTY_MONTHS) : null
  const visits = customer?.visitHistory || []
  const tagged = visits.filter(v => v.warranty === 'free' || v.warranty === 'paid')
  const taggedFree = tagged.filter(v => v.warranty === 'free').length
  const untagged = Math.max(0, (customer?.visitCount || 0) - tagged.length)
  const freeVisitsUsed = Math.min(FREE_VISIT_LIMIT, taggedFree + untagged)
  const freeVisitsRemaining = Math.max(0, FREE_VISIT_LIMIT - freeVisitsUsed)
  const coveredByDate = Boolean(expiry) && now <= expiry
  const active = Boolean(bast) && coveredByDate && freeVisitsRemaining > 0

  return {
    status: active ? 'free' : 'berbayar',
    active,
    bast,
    expiry,
    coveredByDate,
    freeVisitsUsed,
    freeVisitsRemaining,
  }
}

export function warrantyFields(customer, now = new Date()) {
  const info = warrantyInfo(customer, now)
  return {
    warrantyStatus: info.status,
    warrantyActive: info.active,
    warrantyExpiry: info.expiry,
    freeVisitsRemaining: info.freeVisitsRemaining,
  }
}
