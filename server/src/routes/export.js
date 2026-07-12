const express    = require('express')
const router     = express.Router()
const prisma     = require('../lib/prisma')
const { authenticate } = require('../middleware/auth')
const ExcelJS    = require('exceljs')
const PDFDocument = require('pdfkit')
const QRCode     = require('qrcode')

async function getFilteredItems(query) {
    const { search = '', year = '', status = '' } = query
    const where = {}
  
    if (search) {
      where.OR = [
        { itemName: { contains: search, mode: 'insensitive' } },
        {
          nivItem: {
            nivNumber: {
              contains: search,
              mode: 'insensitive'
            }
          }
        },
        { lpRef: { contains: search, mode: 'insensitive' } }
      ]
    }
    if (year)   where.year   = parseInt(year)
    if (status) where.status = status
  
    const allItems = await prisma.inventoryItem.findMany({
      where,
      orderBy: [{ year: 'asc' }, { id: 'asc' }],
      include: { nivItem: true }
    })

    const standalone = allItems.filter(i => !i.isSubItem)
    const subItemMap = {}
    allItems.filter(i => i.isSubItem).forEach(i => {
      if (!subItemMap[i.parentId]) subItemMap[i.parentId] = []
      subItemMap[i.parentId].push(i)
    })
  
    const ordered = []
    standalone.forEach(item => {
      ordered.push(item)
      if (subItemMap[item.id]) ordered.push(...subItemMap[item.id])
    })

    allItems.filter(i => i.isSubItem && !ordered.find(o => o.id === i.id))
            .forEach(i => ordered.push(i))
  
    return ordered
  }

router.get('/xlsx', authenticate, async (req, res) => {
  try {
    const items = await getFilteredItems(req.query)

    const workbook = new ExcelJS.Workbook()
    workbook.creator = 'DRDO Inventory System'
    workbook.created = new Date()

    const sheet = workbook.addWorksheet('Inventory', {
      pageSetup: { orientation: 'landscape', fitToPage: true }
    })

    sheet.columns = [
      { header: 'ID',         key: 'id',        width: 6  },
      { header: 'NIV Number', key: 'nivNumber',  width: 22 },
      { header: 'NIV Date',   key: 'nivDate',    width: 14 },
      { header: 'L/P Ref',    key: 'lpRef',      width: 14 },
      { header: 'Item Name',  key: 'itemName',   width: 52 },
      { header: 'Unit',       key: 'unit',       width: 10 },
      { header: 'Quantity',   key: 'quantity',   width: 10 },
      { header: 'Year',       key: 'year',       width: 8  },
      { header: 'Status',     key: 'status',     width: 10 },
      { header: 'Sub-Item',   key: 'isSubItem',  width: 10 }
    ]

    const headerRow = sheet.getRow(1)
    headerRow.height = 22
    headerRow.eachCell(cell => {
      cell.fill      = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } }
      cell.font      = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: false }
    })

    items.forEach((item, index) => {
      const row = sheet.addRow({
        id:        item.id,
        nivNumber: item.nivItem?.nivNumber || '',
        nivDate:   item.nivDate   || '',
        lpRef:     item.lpRef     || '',
        itemName:  item.itemName,
        unit:      item.unit      || '',
        quantity:  item.quantity  ?? '',
        year:      item.year      ?? '',
        status:    item.status,
        isSubItem: item.isSubItem ? 'Yes' : 'No'
      })

      if (index % 2 === 0) {
        row.eachCell(cell => {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F4FF' } }
        })
      }

      if (item.isSubItem) {
        row.getCell('itemName').font = { italic: true, color: { argb: 'FF7C3AED' } }
      }

      const statusCell = row.getCell('status')
      statusCell.font = {
        bold: true,
        color: { argb: item.status === 'active' ? 'FF16A34A' : 'FFDC2626' }
      }
    })

    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to:   { row: 1, column: 10 }
    }

    const filename = `DRDO_Inventory_${new Date().toISOString().split('T')[0]}.xlsx`
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)

    await workbook.xlsx.write(res)
    res.end()
  } catch (error) {
    console.error('XLSX export error:', error)
    res.status(500).json({ error: 'XLSX export failed: ' + error.message })
  }
})

router.get('/csv', authenticate, async (req, res) => {
  try {
    const items = await getFilteredItems(req.query)

    const headers = ['ID', 'NIV Number', 'NIV Date', 'L/P Ref', 'Item Name', 'Unit', 'Quantity', 'Year', 'Status', 'Sub-Item']

    const rows = items.map(item => [
      item.id,
      item.nivItem?.nivNumber || '',
      item.nivDate   || '',
      item.lpRef     || '',
      `"${(item.itemName || '').replace(/"/g, '""')}"`,
      item.unit      || '',
      item.quantity  ?? '',
      item.year      ?? '',
      item.status,
      item.isSubItem ? 'Yes' : 'No'
    ])

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')

    const filename = `DRDO_Inventory_${new Date().toISOString().split('T')[0]}.csv`
    res.setHeader('Content-Type', 'text/csv')
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
    res.send(csv)
  } catch (error) {
    res.status(500).json({ error: 'CSV export failed' })
  }
})

router.get('/pdf', authenticate, async (req, res) => {
  try {
    const items = await getFilteredItems(req.query)

    const doc = new PDFDocument({ margin: 35, size: 'A4', layout: 'landscape' })

    const filename = `DRDO_Inventory_${new Date().toISOString().split('T')[0]}.pdf`
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
    doc.pipe(res)

    doc.fontSize(16).font('Helvetica-Bold').fillColor('#1e3a8a')
       .text('DRDO Inventory Report', { align: 'center' })
    doc.fontSize(9).font('Helvetica').fillColor('#6b7280')
       .text(`Generated: ${new Date().toLocaleString('en-IN')}   ·   Total: ${items.length} items`, { align: 'center' })
    doc.moveDown(0.8)

    const LEFT    = doc.page.margins.left
    const rowH    = 17
    const colW    = [28, 100, 65, 65, 230, 38, 35, 38, 48]
    const colK    = ['id', 'nivNumber', 'nivDate', 'lpRef', 'itemName', 'unit', 'quantity', 'year', 'status']
    const colL    = ['ID', 'NIV Number', 'NIV Date', 'L/P Ref', 'Item Name', 'Unit', 'Qty', 'Year', 'Status']
    const totalW  = colW.reduce((a, b) => a + b, 0)

    const drawHeader = (y) => {
      doc.rect(LEFT, y, totalW, rowH).fill('#1e3a8a')
      doc.fillColor('white').fontSize(7.5).font('Helvetica-Bold')
      let x = LEFT
      colL.forEach((label, i) => {
        doc.text(label, x + 3, y + 5, { width: colW[i] - 4, lineBreak: false })
        x += colW[i]
      })
      return y + rowH
    }

    let y = drawHeader(doc.y)

    items.forEach((item, idx) => {
      if (y + rowH > doc.page.height - doc.page.margins.bottom - 15) {
        doc.addPage()
        y = doc.page.margins.top
        y = drawHeader(y)
      }

      doc.rect(LEFT, y, totalW, rowH)
         .fill(idx % 2 === 0 ? '#f0f4ff' : '#ffffff')

      doc.rect(LEFT, y, totalW, rowH).stroke('#e5e7eb')

      const values = {
        id:        String(item.id),
        nivNumber: item.nivItem?.nivNumber || '—',
        nivDate:   item.nivDate   || '—',
        lpRef:     item.lpRef     || '—',
        itemName:  item.itemName,
        unit:      item.unit      || '—',
        quantity:  item.quantity  != null ? String(item.quantity) : '—',
        year:      item.year      != null ? String(item.year)     : '—',
        status:    item.status
      }

      let x = LEFT
      colK.forEach((key, i) => {
        if (key === 'status') {
          doc.fillColor(item.status === 'active' ? '#16a34a' : '#dc2626')
             .font('Helvetica-Bold').fontSize(7)
        } else {
          doc.fillColor(item.isSubItem && key === 'itemName' ? '#7c3aed' : '#111827')
             .font(item.isSubItem && key === 'itemName' ? 'Helvetica-Oblique' : 'Helvetica')
             .fontSize(7)
        }
        doc.text(values[key], x + 3, y + 5, { width: colW[i] - 5, lineBreak: false })
        x += colW[i]
      })

      y += rowH
    })

    doc.fontSize(7).fillColor('#9ca3af').font('Helvetica')
       .text('DRDO Inventory Management System — Confidential Document',
             LEFT, doc.page.height - 25, { align: 'center', width: totalW })

    doc.end() 
  } catch (error) {
    console.error('PDF export error:', error)
    res.status(500).json({ error: 'PDF export failed: ' + error.message })
  }
})

router.get('/qr/:id', authenticate, async (req, res) => {
  try {
    const id   = parseInt(req.params.id)
    const item = await prisma.inventoryItem.findUnique({
      where: { id },
      include: {
        nivItem: true
      }
    })
    if (!item) return res.status(404).json({ error: 'Item not found' })

    const qrData = JSON.stringify({
      id:     item.id,
      niv: item.nivItem?.nivNumber || 'N/A',
      lp:     item.lpRef     || 'N/A',
      name:   item.itemName,
      qty:    item.quantity  ?? 'N/A',
      year:   item.year      ?? 'N/A',
      status: item.status
    })

    const qrBuffer = await QRCode.toBuffer(qrData, {
      width:  300,
      margin: 2,
      color: { dark: '#1e3a8a', light: '#ffffff' } 
    })

    res.setHeader('Content-Type', 'image/png')
    res.setHeader('Content-Disposition', `inline; filename="QR_Asset_${item.id}.png"`)
    res.send(qrBuffer)
  } catch (error) {
    res.status(500).json({ error: 'QR generation failed' })
  }
})

module.exports = router