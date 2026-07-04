const { GoogleGenerativeAI } = require('@google/generative-ai')

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)

async function mapColumnsWithClaude(headers) {

  const cleanHeaders = headers.filter(h => h !== null && h !== undefined && String(h).trim() !== '')
  if (cleanHeaders.length === 0) return {}

  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash' })

    const prompt = `You are analyzing column headers from a government defense inventory spreadsheet.

The column headers found in this uploaded file are:
${cleanHeaders.map((h, i) => `${i + 1}. "${h}"`).join('\n')}

Map each column header to exactly one of these standard field names:
- niv_number: NIV/purchase voucher number (e.g. "NIV No/Dt", "Purchase Voucher", "PV No")
- lp_ref: Ledger/page reference (e.g. "L/P", "Ledger Page", "Page Ref", "Folio")
- item_name: Item name/description (e.g. "Nomenclature", "Item Description", "Asset Name")
- unit: Unit of measurement (e.g. "A/U", "Unit", "UOM", "Nos")
- quantity: Quantity/count (e.g. "Qty", "Quantity", "Count", "No.")
- skip: Ignore this column (serial numbers, remarks, totals)

Return ONLY a valid JSON object, no markdown, no explanation:
{"column_name": "standard_field", ...}`

    const result = await model.generateContent(prompt)
    const text = result.response.text().trim()

    const clean = text.replace(/```json\n?|\n?```/g, '').trim()

    return JSON.parse(clean)

  } catch (error) {
    console.error('Gemini mapping error:', error.message)

    return ruleBased(cleanHeaders)
  }
}

function ruleBased(headers) {
  const rules = [
    { field: 'niv_number', keywords: ['niv', 'voucher', 'purchase', 'pv no', 'order'] },
    { field: 'lp_ref',     keywords: ['l/p', 'ledger', 'page', 'folio', 'lp'] },
    { field: 'item_name',  keywords: ['nomenclature', 'description', 'item', 'name', 'asset', 'particulars'] },
    { field: 'unit',       keywords: ['a/u', 'unit', 'uom', 'measure', 'nos'] },
    { field: 'quantity',   keywords: ['qty', 'quantity', 'count', 'no.', 'pieces'] }
  ]

  const mapping = {}
  for (const header of headers) {
    const lower = String(header).toLowerCase().trim()
    let matched = false
    for (const rule of rules) {
      if (rule.keywords.some(kw => lower.includes(kw))) {
        mapping[header] = rule.field
        matched = true
        break
      }
    }
    if (!matched) mapping[header] = 'skip'
  }
  return mapping
}

module.exports = { mapColumnsWithClaude }