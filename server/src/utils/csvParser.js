const fs = require('fs')
const csvParser = require('csv-parser')

function parseCSV(filePath, uploadBatchId) {
  return new Promise((resolve, reject) => {
    const items = []
    
    fs.createReadStream(filePath)
      .pipe(csvParser()) 
      .on('data', (row) => {

        const keys = Object.keys(row)

        const findKey = (keywords) => {
          return keys.find(k => 
            keywords.some(kw => k.toLowerCase().includes(kw.toLowerCase()))
          )
        }
        
        const nivKey   = findKey(['niv', 'voucher', 'purchase'])
        const lpKey    = findKey(['l/p', 'ledger', 'page', 'lp'])
        const nameKey  = findKey(['nomenclature', 'name', 'item', 'description'])
        const unitKey  = findKey(['a/u', 'unit', 'au', 'uom'])
        const qtyKey   = findKey(['qty', 'quantity', 'count'])

        const itemName = nameKey ? String(row[nameKey] || '').trim() : null
        if (!itemName) return  
        
        const qtyRaw = qtyKey ? row[qtyKey] : null
        const quantity = qtyRaw ? (parseInt(qtyRaw, 10) || null) : null
        
        items.push({
          nivNumber: nivKey ? String(row[nivKey] || '').trim() || null : null,
          lpRef: lpKey ? String(row[lpKey] || '').trim() || null : null,
          itemName,
          unit: unitKey ? String(row[unitKey] || '').trim() || null : null,
          quantity,
          year: null,
          isSubItem: false,
          parentIndex: null,
          uploadBatchId,
          status: 'active'
        })
      })
      .on('end', () => resolve(items))
      .on('error', (err) => reject(err))
  })
}

module.exports = { parseCSV }