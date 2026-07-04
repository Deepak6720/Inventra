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
  const sheet = workbook.Sheets[sheetName]
  const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null })

  const dataRows = rawRows.slice(headerRowIndex + 1)
  const mappedRows = []

  let currentNIV = null
  let currentNIVDate = null
  let currentYear = null        
  let currentParentId = null   
  let parentCounter = 0
  const parentIndexMap = {}    

  for (const row of dataRows) {
    if (row.every(cell => cell === null || cell === undefined || cell === '')) continue

    if (isYearRow(row)) {
      currentYear = Number(row[0])   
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

    headers.forEach((header, colIndex) => {
      if (!header) return
      const standardField = confirmedMapping[header]
      if (!standardField || standardField === 'skip') return

      const value = row[colIndex]
      if (value === null || value === undefined || value === '') return

      if (standardField === 'quantity') {
        const num = parseInt(String(value), 10)
        mapped.quantity = isNaN(num) ? null : num

      } else if (standardField === 'niv_number') {
        const str = String(value).trim()
        const lines = str.split(/\r?\n/)
        mapped.niv_number = lines[0].trim()
        currentNIV = mapped.niv_number         
        if (lines[1]) {
          mapped.niv_date = lines[1].replace(/^Dt\.?\s*/i, '').trim() || null
          currentNIVDate = mapped.niv_date    
        }
      } else if (standardField === 'lp_ref') {
        const str = String(value).trim()
        mapped.lp_ref = isValidLPRef(str) ? str : null
      } else if (standardField === 'item_name') {
        mapped.item_name = String(value).trim()
      } else if (standardField === 'unit') {
        mapped.unit = String(value).trim()
      }
    })

    if (!mapped.item_name || mapped.item_name.trim() === '') continue

    if (!mapped.niv_number && currentNIV) {
      mapped.niv_number = currentNIV
      mapped.niv_date   = currentNIVDate
    }

    if (isParentItem(mapped.item_name)) {
      parentCounter++
      const parentTempId = parentCounter
      mapped.isSubItem   = false
      mapped.parentIndex = null
      parentIndexMap[parentTempId] = mappedRows.length  
      mappedRows.push(mapped)
      currentParentId = parentTempId  
      continue
    }

    const nivColIndex = headers.findIndex(h => h && confirmedMapping[h] === 'niv_number')
    const lpColIndex  = headers.findIndex(h => h && confirmedMapping[h] === 'lp_ref')

    const rawNIV = nivColIndex >= 0 ? row[nivColIndex] : null
    const rawLP  = lpColIndex  >= 0 ? row[lpColIndex]  : null

    const isEmpty = v => v === null || v === undefined || v === ''

    if (isEmpty(rawNIV) && isEmpty(rawLP) && currentParentId !== null) {
      mapped.isSubItem   = true
      mapped.parentIndex = parentIndexMap[currentParentId]
    } else {
      mapped.isSubItem   = false
      mapped.parentIndex = null
      if (mapped.lp_ref && currentParentId !== null) {
        currentParentId = null
      }
    }

    mappedRows.push(mapped)
  }

  return mappedRows
}

module.exports = { parseXLSX, extractHeaders, extractPreviewRows, applyMappingAndExtract }
