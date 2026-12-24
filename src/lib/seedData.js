// Default catalogue based on the IntegrowTech package flyers.
export const SEED_SERVICES = [
  { id: 'svc-gbp', name: 'Google Business Profile', category: 'google', unit: 'job', unitPrice: 3000 },
  { id: 'svc-social-handling', name: 'Social Media Handling', category: 'social', unit: 'month', unitPrice: 2000 },
  { id: 'svc-graphics', name: 'Graphics', category: 'creative', unit: 'design', unitPrice: 500 },
  { id: 'svc-reels', name: 'Reels', category: 'creative', unit: 'video', unitPrice: 1000 },
  { id: 'svc-boosting', name: 'Boosting campaign', category: 'ads', unit: 'campaign', unitPrice: 1250, hasAdSpend: true },
  { id: 'svc-google-verification', name: 'Google verification', category: 'google', unit: 'job', unitPrice: 2000 },
  { id: 'svc-photoshoot', name: 'Photoshoot / Videoshoot', category: 'creative', unit: 'session', unitPrice: 4000 },
  { id: 'svc-domain', name: 'Domain', category: 'web', unit: 'year', unitPrice: 1000 },
  { id: 'svc-website-development', name: 'Website development', category: 'web', unit: 'job', unitPrice: 8000 },
  { id: 'svc-posters', name: 'Posters', category: 'creative', unit: 'set', unitPrice: 3000 },
  { id: 'svc-review-management', name: 'Review management', category: 'google', unit: 'year', unitPrice: 2000 },
  { id: 'svc-account-manager', name: 'Dedicated account manager', category: 'support', unit: 'year', unitPrice: 2000 },
  { id: 'svc-local-seo', name: 'Local SEO', category: 'web', unit: 'year', unitPrice: 2000 },
  { id: 'svc-face-model', name: 'Face model', category: 'creative', unit: 'campaign', unitPrice: 2000 },
  { id: 'svc-social-handle', name: 'Social media handle management', category: 'social', unit: 'year', unitPrice: 1000 },
]

const service = (serviceId, name, qty, unitPrice) => ({ serviceId, name, qty, unitPrice })

export const SEED_PACKAGES = [
  {
    id: 'pkg-silver',
    name: 'Silver',
    description: 'Simple, effective social and Google visibility.',
    price: 12000,
    billing: 'per month',
    active: true,
    services: [
      service('svc-gbp', 'Google Business Profile', 1, 3000),
      service('svc-social-handling', 'Social Media Handling', 1, 2000),
      service('svc-graphics', 'Graphics', 6, 500),
      service('svc-reels', 'Reels', 4, 1000),
    ],
  },
  {
    id: 'pkg-golden',
    name: 'Golden',
    description: 'Drive more engagement and boost your online presence.',
    price: 15000,
    billing: 'package price',
    active: true,
    services: [
      service('svc-gbp', 'Google Business Profile', 1, 3000),
      service('svc-graphics', 'Graphics', 10, 500),
      service('svc-reels', 'Reels', 6, 750),
      service('svc-boosting', 'Boosting campaigns', 2, 1250),
    ],
  },
  {
    id: 'pkg-monsoon',
    name: 'Monsoon Offer',
    description: 'A full year of digital growth services at the offer price.',
    price: 25000,
    originalPrice: 35000,
    billing: 'all services for 1 year',
    active: true,
    services: [
      service('svc-google-verification', 'Google verification', 1, 2000),
      service('svc-photoshoot', 'Photoshoot / Videoshoot', 1, 4000),
      service('svc-domain', 'Domain', 1, 1000),
      service('svc-website-development', 'Website development', 1, 8000),
      service('svc-posters', 'Posters', 1, 3000),
      service('svc-review-management', 'Review management', 1, 2000),
      service('svc-account-manager', 'Dedicated account manager', 1, 2000),
      service('svc-local-seo', 'Local SEO', 1, 2000),
      service('svc-social-handle', 'Social media handle management', 1, 1000),
    ],
  },
  {
    id: 'pkg-platinum',
    name: 'Platinum',
    description: 'Smart strategies, stunning content, stronger results.',
    price: 23000,
    billing: 'package price',
    active: true,
    services: [
      service('svc-gbp', 'Google Business Profile opening', 1, 2000),
      service('svc-graphics', 'Graphics', 15, 400),
      service('svc-reels', 'Reels', 12, 750),
      service('svc-boosting', 'Boosting campaigns', 4, 1000),
      service('svc-face-model', 'Face model', 1, 2000),
    ],
  },
]

export const SEED_RULES = [
  { id: 'rule-no-website', name: 'No website -> include web services', packageId: 'pkg-monsoon', priority: 10, active: true, boost: 20, conditions: [{ field: 'hasWebsite', op: 'bool', value: false }] },
  { id: 'rule-no-gbp', name: 'GBP not claimed', packageId: 'pkg-silver', priority: 10, active: true, boost: 20, conditions: [{ field: 'gbpClaimed', op: 'bool', value: false }] },
  { id: 'rule-no-ads', name: 'No ads running', packageId: 'pkg-golden', priority: 5, active: true, boost: 15, conditions: [{ field: 'adsRunning', op: 'bool', value: false }] },
  { id: 'rule-low-social', name: 'Weak social presence', packageId: 'pkg-golden', priority: 5, active: true, boost: 15, conditions: [{ field: 'socialScore', op: 'lt', value: 5 }] },
  { id: 'rule-goal-sales', name: 'Goal: sales', packageId: 'pkg-platinum', priority: 8, active: true, boost: 25, conditions: [{ field: 'goal', op: 'eq', value: 'sales' }] },
  { id: 'rule-goal-leads', name: 'Goal: leads', packageId: 'pkg-golden', priority: 8, active: true, boost: 20, conditions: [{ field: 'goal', op: 'eq', value: 'leads' }] },
  { id: 'rule-goal-footfall', name: 'Goal: footfall', packageId: 'pkg-golden', priority: 8, active: true, boost: 20, conditions: [{ field: 'goal', op: 'eq', value: 'footfall' }] },
  { id: 'rule-goal-brand', name: 'Goal: brand awareness', packageId: 'pkg-silver', priority: 8, active: true, boost: 15, conditions: [{ field: 'goal', op: 'eq', value: 'brand awareness' }] },
  { id: 'rule-high-budget', name: 'Budget 50k+', packageId: 'pkg-monsoon', priority: 6, active: true, boost: 20, conditions: [{ field: 'budgetMin', op: 'gte', value: 50000 }] },
  { id: 'rule-low-budget', name: 'Budget under 25k', packageId: 'pkg-silver', priority: 6, active: true, boost: 25, conditions: [{ field: 'budgetMax', op: 'lte', value: 25000 }] },
]
