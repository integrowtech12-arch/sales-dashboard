import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { BRAND, fmtMoney } from '../config'
import logoData from '../assets/integrowtech-logo.png?inline'

const C = {
  navy: [15, 58, 103],
  ink: [40, 45, 54],
  muted: [99, 107, 118],
  light: [242, 245, 249],
  line: [210, 218, 228],
  white: [255, 255, 255],
}

function drawWatermark(doc) {
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const watermarkWidth = 390
  const watermarkHeight = watermarkWidth / (802 / 273)

  doc.setGState(new doc.GState({ opacity: 0.06 }))
  doc.addImage(
    logoData,
    'PNG',
    (pageWidth - watermarkWidth) / 2,
    (pageHeight - watermarkHeight) / 2,
    watermarkWidth,
    watermarkHeight,
  )
  doc.setGState(new doc.GState({ opacity: 1 }))
}

function drawBrand(doc, margin) {
  const pageWidth = doc.internal.pageSize.getWidth()
  const logoWidth = 176
  const logoHeight = logoWidth / (802 / 273)
  const companyLines = [BRAND.company.phone, BRAND.company.email, BRAND.company.website].filter(Boolean)
  if (companyLines.length) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...C.muted)
    const contactWidth = pageWidth - (margin * 2) - logoWidth - 20
    const contactLines = doc.splitTextToSize(companyLines.join('  |  '), contactWidth)
    doc.text(contactLines, pageWidth - margin, 40, { align: 'right' })
  }
  doc.addImage(logoData, 'PNG', margin, 20, logoWidth, logoHeight)
}

function sectionTitle(doc, title, x, y, width) {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(...C.navy)
  doc.text(title, x, y)
  doc.setDrawColor(...C.navy)
  doc.setLineWidth(1)
  doc.line(x, y + 6, x + width, y + 6)
  return y + 23
}

function paragraph(doc, text, x, y, width, maxY) {
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(...C.ink)
  const lines = doc.splitTextToSize(String(text || ''), width)
  for (const line of lines) {
    if (y > maxY) {
      doc.addPage()
      drawWatermark(doc)
      y = 88
    }
    doc.text(line, x, y)
    y += 14
  }
  return y
}

export function generateQuotationPdf(quote) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 48
  const contentW = W - M * 2
  const { client, items = [], totals, quoteDetails = {}, quoteNo, date, validUntil, salesName, currency } = quote
  const cur = currency || BRAND.currency
  const scopeEntities = Number(quoteDetails.scopeEntities) || 1
  const servicePeriod = quoteDetails.servicePeriod || 'As agreed'

  drawWatermark(doc)
  doc.setTextColor(...C.navy)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(23)
  doc.text('QUOTATION', W / 2, 103, { align: 'center' })
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(12)
  doc.setTextColor(...C.muted)
  const titleLines = doc.splitTextToSize(quoteDetails.title || 'Service Quotation', contentW - 40)
  doc.text(titleLines, W / 2, 125, { align: 'center' })
  let y = 125 + titleLines.length * 15
  if (quoteDetails.subtitle) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.text(doc.splitTextToSize(quoteDetails.subtitle, contentW - 40), W / 2, y, { align: 'center' })
    y += 18
  }

  const infoY = y + 10
  const infoH = 68
  doc.setFillColor(...C.light)
  doc.roundedRect(M, infoY, contentW, infoH, 4, 4, 'F')
  const rightX = W / 2 + 12
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...C.navy)
  doc.text('PREPARED FOR:', M + 14, infoY + 19)
  doc.text('PREPARED BY:', rightX, infoY + 19)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(...C.ink)
  doc.text(String(client?.businessName || 'Client'), M + 14, infoY + 39)
  doc.text(`Scope: ${scopeEntities} Business ${scopeEntities === 1 ? 'Entity' : 'Entities'}`, M + 14, infoY + 55)
  doc.text('IntegrowTech (Hemdip)', rightX, infoY + 39)
  doc.text(`Date: ${date || new Date().toLocaleDateString('en-IN')}`, rightX, infoY + 55)

  y = sectionTitle(doc, '1. Executive Summary', M, infoY + infoH + 26, contentW)
  y = paragraph(doc, quoteDetails.executiveSummary, M, y, contentW, H - 55) + 10

  y = sectionTitle(doc, '2. Scope of Services Included', M, y, contentW)
  const scopeLines = String(quoteDetails.serviceScope || items.map((item) => item.name).join('\n'))
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  scopeLines.forEach((line) => {
    const wrapped = doc.splitTextToSize(`•  ${line}`, contentW - 8)
    y = paragraph(doc, wrapped.join('\n'), M + 4, y, contentW - 8, H - 55) + 2
  })

  doc.addPage()
  drawWatermark(doc)
  y = sectionTitle(doc, '3. Commercial Summary & Pricing', M, 100, contentW)

  const rows = quote.pricingMode === 'package'
    ? [[
      '1',
      `${quote.packageName || 'Package'}\n${String(quoteDetails.serviceScope || items.map((item) => item.name).join('\n')).split(/\r?\n/).filter(Boolean).map((line) => `• ${line}`).join('\n')}`,
      fmtMoney(quote.packagePrice, cur),
    ]]
    : items
      .filter((item) => item.kind !== 'adspend' && item.kind !== 'admin')
      .map((item, index) => {
        const quantity = Number(item.qty) || 0
        const unitPrice = Number(item.unitPrice) || 0
        return [
          String(index + 1),
          `${item.name}${quantity > 1 ? ` · Qty ${quantity}` : ''}`,
          fmtMoney(quantity * unitPrice, cur),
        ]
      })
  if (quote.pricingMode !== 'package' && totals.adSpend > 0) rows.push(['', 'Ad spend / boosting', fmtMoney(totals.adSpend, cur)])
  if (quote.pricingMode !== 'package' && totals.adminCost > 0) rows.push(['', 'Admin cost', fmtMoney(totals.adminCost, cur)])
  rows.push(['', 'Subtotal', fmtMoney(totals.subtotal, cur)])
  if (totals.discount > 0) rows.push(['', `Discount (${totals.discountPct || 0}%)`, `−${fmtMoney(totals.discount, cur)}`])
  rows.push(['', `TOTAL · ${scopeEntities} Business ${scopeEntities === 1 ? 'Entity' : 'Entities'}`, fmtMoney(totals.total, cur)])

  autoTable(doc, {
    startY: y,
    head: [['Sr. No.', `Service Package & Scope · ${servicePeriod}`, `Cost (${servicePeriod})`]],
    body: rows,
    tableWidth: contentW,
    theme: 'grid',
    headStyles: { fillColor: C.navy, textColor: C.white, fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 7, textColor: C.ink, overflow: 'linebreak' },
    columnStyles: {
      0: { cellWidth: 44, halign: 'center' },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 144, halign: 'center', fontSize: 8, cellPadding: { top: 7, right: 10, bottom: 7, left: 10 } },
    },
    margin: { left: M, right: M },
    willDrawPage: (data) => {
      if (data.pageNumber > 1) drawWatermark(doc)
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === rows.length - 1) {
        data.cell.styles.fillColor = [231, 237, 246]
        data.cell.styles.fontStyle = 'bold'
        data.cell.styles.textColor = C.navy
      }
    },
  })

  y = doc.lastAutoTable.finalY + 25
  y = sectionTitle(doc, '4. Terms & Payment Options', M, y, contentW)
  const terms = [
    `Scope: Applies to ${scopeEntities} Business ${scopeEntities === 1 ? 'Entity' : 'Entities'} only.`,
    'Applicable Taxes: GST extra as applicable.',
    `Validity: This quotation is valid for ${Number(quoteDetails.validityDays) || 15} days from the date of issue (until ${validUntil || '—'}).`,
    `Payment Terms: ${quoteDetails.paymentTerms || 'As agreed.'}`,
  ]
  terms.forEach((term) => {
    const lines = doc.splitTextToSize(`•  ${term}`, contentW - 10)
    if (y + lines.length * 14 > H - 100) {
      doc.addPage()
      drawWatermark(doc)
      y = 90
    }
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(...C.ink)
    doc.text(lines, M + 4, y)
    y += lines.length * 14 + 4
  })

  if (y + 105 > H - 42) {
    doc.addPage()
    drawWatermark(doc)
    y = 105
  } else {
    y += 30
  }
  const signWidth = (contentW - 44) / 2
  const rightSignX = M + signWidth + 44
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...C.navy)
  doc.text('Accepted & Approved By (Client):', M, y)
  doc.text('Prepared & Submitted By:', rightSignX, y)
  doc.setDrawColor(...C.muted)
  doc.line(M, y + 55, M + signWidth, y + 55)
  doc.line(rightSignX, y + 55, rightSignX + signWidth, y + 55)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...C.ink)
  doc.text('Authorized Signature', M, y + 70)
  doc.text(quoteDetails.preparedByName || salesName || 'IntegrowTech Sales Team', rightSignX, y + 70)
  doc.setTextColor(...C.muted)
  doc.text('Date:', M, y + 85)
  doc.text(`Date: ${date || ''}`, rightSignX, y + 85)

  for (let page = 1; page <= doc.internal.getNumberOfPages(); page += 1) {
    doc.setPage(page)
    drawBrand(doc, M)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...C.muted)
    doc.text('IntegrowTech · Thank you for your business', M, H - 20)
    doc.text(`Page ${page} of ${doc.internal.getNumberOfPages()} · ${quoteNo || ''}`, W - M, H - 20, { align: 'right' })
  }

  const safeName = (client?.businessName || 'Client')
    .split('')
    .filter((character) => character.charCodeAt(0) >= 32 && !'<>:"/\\|?*'.includes(character))
    .join('')
    .trim()
    .replace(/\s+/g, '-')
  const fileName = `Quotation-${safeName}-${quoteNo || Date.now()}.pdf`
  doc.save(fileName)
  return fileName
}
