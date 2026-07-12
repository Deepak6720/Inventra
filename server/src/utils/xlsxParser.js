const XLSX = require('xlsx')

function isYearRow(row) {
  const firstCell = row[0]
  if (firstCell === null || firstCell === undefined) return false
  const num = Number(firstCell)
  if (isNaN(num) || num < 1990 || num > 2100) return false
  const otherCells = row.slice(1)
  return otherCells.every(cell => cell === null || cell === undefined || cell === '')
}

function isValidLPRef(value) {
  if (!value) return false
  const str = String(value).trim()
  if (str.includes(' ')) return false  
  if (str.length > 20) return false    
  return true 
}

function isParentItem(itemName) {
  if (!itemName) return false
  return String(itemName).toLowerCase().includes('consisting of')
}

function parseNIVCell(cellValue) {
  if (!cellValue) return { nivNumber: null, nivDate: null }
  
  const str = String(cellValue).trim()

  const lines = str.split(/\r?\n/)
  
  const nivNumber = lines[0]?.trim() || null

  let nivDate = null
  if (lines[1]) {
    nivDate = lines[1].replace(/^Dt\.?\s*/i, '').trim() || null
  }
  
  return { nivNumber, nivDate }
}

function parseXLSX(filePath, uploadBatchId) {

  const workbook = XLSX.readFile(filePath)

  const sheetName = workbook.SheetNames[0]
  const sheet = workbook.Sheets[sheetName]

  const rawRows = XLSX.utils.sheet_to_json(sheet, { 
    header: 1,    
    defval: null    
  })
  

  let currentYear = null        
  let currentNIV = null        
  let currentNIVDate = null    
  let currentParentId = null   
  let parentCounter = 0        
  
  const parsedItems = []
  const parentIndexMap = {}

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i]

    if (row.every(cell => cell === null || cell === undefined || cell === '')) {
      continue
    }

if (i <= 1) continue

    if (isYearRow(row)) {
      currentYear = Number(row[0])
      currentParentId = null
      continue  
    }

    const col0 = row[0]  
    const col1 = row[1]  
    const col2 = row[2]  
    const col3 = row[3] 
    const col4 = row[4] 

    if (!col2 || String(col2).trim() === '') continue

    if (col0 !== null && col0 !== undefined && col0 !== '') {
      const { nivNumber, nivDate } = parseNIVCell(col0)
      currentNIV = nivNumber
      currentNIVDate = nivDate
      currentParentId = null
    }

    let lpRef = null
    if (col1 !== null && col1 !== undefined) {
      if (isValidLPRef(col1)) {
        lpRef = String(col1).trim()
      }
    }

    const itemName = String(col2).trim()
    const unit = col3 ? String(col3).trim() : null
    let quantity = null
    if (col4 !== null && col4 !== undefined && col4 !== '') {
      const parsed = parseInt(col4, 10)
      quantity = isNaN(parsed) ? null : parsed
    }

    if (isParentItem(itemName)) {

      parentCounter++
      const parentTempId = parentCounter
      
      const parentItem = {
        tempId: parentTempId,       
        nivNumber: currentNIV,
        nivDate: currentNIVDate,
        lpRef: lpRef,
        itemName: itemName,
        unit: null,
        quantity: null,             
        year: currentYear,
        isSubItem: false,
        parentTempId: null, 
        uploadBatchId: uploadBatchId,
        status: 'active'
      }

      parentIndexMap[parentTempId] = parsedItems.length
      parsedItems.push(parentItem)

      currentParentId = parentTempId
      continue
    }

    const isSubItem = (
      (col0 === null || col0 === undefined || col0 === '') &&
      (col1 === null || col1 === undefined || col1 === '') &&
      currentParentId !== null
    )

    const item = {
      nivNumber: currentNIV,
      nivDate: currentNIVDate,
      lpRef: isSubItem ? null : lpRef,  
      itemName: itemName,
      unit: unit,
      quantity: quantity,
      year: currentYear,
      isSubItem: isSubItem,
      parentTempId: isSubItem ? currentParentId : null,
      uploadBatchId: uploadBatchId,
      status: 'active'
    }
    
    parsedItems.push(item)

    if (!isSubItem && currentParentId !== null && lpRef !== null) {
      currentParentId = null
    }
  }

  const resolvedItems = parsedItems.map(item => {
    const resolved = { ...item }
    delete resolved.tempId
    if (item.parentTempId !== null) {
      resolved.parentIndex = parentIndexMap[item.parentTempId]
    } else {
      resolved.parentIndex = null
    }
    delete resolved.parentTempId
    return resolved
  })
  
  return resolvedItems
}

function extractHeaders(filePath) {
  const workbook = XLSX.readFile(filePath)
  const sheetName = workbook.SheetNames[0]
  const sheet = workbook.Sheets[sheetName]
  const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null })

  for (let i = 0; i < Math.min(5, rawRows.length); i++) {
    const row = rawRows[i]

    const stringCells = row.filter(cell =>
      cell !== null &&
      cell !== undefined &&
      String(cell).trim() !== '' &&
      isNaN(Number(cell)) 
    )

    if (stringCells.length >= 2) {
      return {
        headerRowIndex: i,
        headers: row.map(h => (h !== null && h !== undefined) ? String(h).trim() : null)
      }
    }
  }

  return { headerRowIndex: 0, headers: [] }
}

function extractPreviewRows(filePath, headerRowIndex, count = 5) {
  const workbook = XLSX.readFile(filePath)
  const sheetName = workbook.SheetNames[0]
  const sheet = workbook.Sheets[sheetName]
  const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null })

  return rawRows.slice(headerRowIndex + 1, headerRowIndex + 1 + count)
}

function applyMappingAndExtract(filePath, headerRowIndex, headers, confirmedMapping, uploadBatchId) {
  const workbook = XLSX.readFile(filePath)
  const sheetName = workbook.SheetNames[0]
  const sheet     = workbook.Sheets[sheetName]
  const rawRows   = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null })

  const headerIndex = {}
  headers.forEach((h, idx) => {
    if (h !== null && h !== undefined) {
      headerIndex[String(h).trim()] = idx
    }
  })

  const fieldCol = {}
  Object.entries(confirmedMapping).forEach(([headerText, field]) => {
    if (!field || field === 'skip') return
    const clean = String(headerText).trim()
    if (headerIndex[clean] !== undefined) {
      fieldCol[field] = headerIndex[clean]
    }
  })

  console.log('fieldCol resolved:', JSON.stringify(fieldCol))

  const dataRows = rawRows.slice(headerRowIndex + 1)

  let currentNIV      = null
  let currentNIVDate  = null
  let currentYear     = null
  let currentParentId = null
  let parentCounter   = 0
  const parentIndexMap = {}
  const mappedRows     = []

  const get = (row, field) => {
    const idx = fieldCol[field]
    return idx !== undefined ? row[idx] : null
  }

  const isEmpty = v => v === null || v === undefined || v === ''

  for (const row of dataRows) {
    if (!row || row.every(cell => isEmpty(cell))) continue

    if (isYearRow(row)) {
      currentYear     = Number(row[0])
      currentParentId = null
      continue
    }

    const mapped = {
      item_name:    null,
      niv_number:   null,
      niv_date:     null,
      lp_ref:       null,
      unit:         null,
      quantity:     null,
      year:         currentYear,
      isSubItem:    false,
      parentIndex:  null,
      uploadBatchId,
      status:       'active'
    }

    const rawNIV = get(row, 'niv_number')
    if (!isEmpty(rawNIV)) {
      const str   = String(rawNIV).trim()
      const lines = str.split(/\r?\n/)
      mapped.niv_number = lines[0].trim()
      currentNIV        = mapped.niv_number
      if (lines[1]) {
        mapped.niv_date = lines[1].replace(/^Dt\.?\s*/i, '').trim() || null
        currentNIVDate  = mapped.niv_date
      }
    } else if (currentNIV) {
      mapped.niv_number = currentNIV
      mapped.niv_date   = currentNIVDate
    }

    const rawLP = get(row, 'lp_ref')
    if (!isEmpty(rawLP)) {
      const str   = String(rawLP).trim()
      mapped.lp_ref = isValidLPRef(str) ? str : null
    }

    const rawItem = get(row, 'item_name')
    if (!isEmpty(rawItem)) {
      mapped.item_name = String(rawItem).trim()
    }

    if (!mapped.item_name) continue

    const rawUnit = get(row, 'unit')
    if (!isEmpty(rawUnit)) {
      mapped.unit = String(rawUnit).trim()
    }

    const rawQty = get(row, 'quantity')
    if (!isEmpty(rawQty)) {
      const num     = parseInt(String(rawQty), 10)
      mapped.quantity = isNaN(num) ? null : num
    }

    if (isParentItem(mapped.item_name)) {
      parentCounter++
      const parentTempId              = parentCounter
      parentIndexMap[parentTempId]    = mappedRows.length
      mapped.isSubItem                = false
      mapped.parentIndex              = null
      mappedRows.push(mapped)
      currentParentId                 = parentTempId
      continue
    }

    const rawNIVCell = get(row, 'niv_number')   
    const rawLPCell  = get(row, 'lp_ref')

    if (isEmpty(rawNIVCell) && isEmpty(rawLPCell) && currentParentId !== null) {
      mapped.isSubItem   = true
      mapped.parentIndex = parentIndexMap[currentParentId]
    } else {
      mapped.isSubItem   = false
      mapped.parentIndex = null
      if (!isEmpty(rawLPCell) && currentParentId !== null) {
        currentParentId = null
      }
    }

    mappedRows.push(mapped)
  }

  return mappedRows
}

module.exports = { parseXLSX, extractHeaders, extractPreviewRows, applyMappingAndExtract }
