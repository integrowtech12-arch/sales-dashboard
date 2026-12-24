export const dashboardStats = [
  { label: 'Total Leads', value: '248', change: '+12%', positive: true, icon: '♟', color: 'violet', points: '0,30 12,24 23,27 35,14 47,18 60,8 72,14 84,2' },
  { label: 'Active Clients', value: '42', change: '+8%', positive: true, icon: '✓', color: 'green', points: '0,28 12,22 23,25 35,12 47,18 60,8 72,12 84,1' },
  { label: 'Pending Follow-ups', value: '18', change: '−5%', positive: false, icon: '▣', color: 'amber', points: '0,29 12,15 23,21 35,9 47,14 60,4 72,13 84,2' },
  { label: 'Quotes Generated', value: '56', change: '+14%', positive: true, icon: '▤', color: 'blue', points: '0,29 12,19 23,24 35,5 47,17 60,1 72,13 84,0' },
]
export const quickActions = [
  ['New Client', 'Add a new client', '/clients/new', '+', 'violet'],
  ['Quotation Generator', 'Create a quote', '/quotation-generator', '▤', 'violet'],
  ['Send Proposal', 'Share with client', '/quotation-generator', '➤', 'blue'],
  ['Schedule Follow-up', 'Set a reminder', '/history', '▣', 'amber'],
  ['Service Catalog', 'View services', '/services', '◇', 'blue'],
  ['Package Builder', 'Create custom plan', '/package-builder', '✿', 'violet'],
]
export const serviceCards = [
  ['Digital Marketing', '📣'], ['Google Business Profile', '🌐'], ['Website Development', '〈/〉'],
  ['E-commerce Solutions', '🛒'], ['Photoshoot & Video Production', '📷'], ['Automation Solutions', '⚙'],
]
export const salesSeries = [
  { month: 'Jul', amount: 82000, label: '82k' }, { month: 'Aug', amount: 112000, label: '1.1L' },
  { month: 'Sep', amount: 148000, label: '1.5L' }, { month: 'Oct', amount: 185000, label: '1.9L' },
  { month: 'Nov', amount: 210000, label: '2.1L' }, { month: 'Dec', amount: 248000, label: '2.5L' },
]
export const recentActivity = [
  { title: 'New lead from Pune', detail: 'Rahul Sharma · Website + SEO', time: '2 min ago', tone: 'green' },
  { title: 'Quotation sent', detail: 'for ABC Enterprises', time: '12 min ago', tone: 'violet' },
  { title: 'Follow-up reminder', detail: 'Meet with client at 4 PM', time: '1 hr ago', tone: 'amber' },
  { title: 'Payment received', detail: '₹25,000 · XYZ Digital', time: '2 hr ago', tone: 'green' },
]
