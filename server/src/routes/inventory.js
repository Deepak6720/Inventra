const express = require('express')
const router  = express.Router()
const prisma  = require('../lib/prisma')
const { authenticate, authorize } = require('../middleware/auth')

router.get('/', authenticate, async (req, res) => {
  try {
    const {
      page      = 1,
      limit     = 10,
      search    = '',
      year      = '',
      status    = '',
      sortBy    = 'year',
      sortOrder = 'asc'
    } = req.query

    const pageNum  = parseInt(page)
    const limitNum = parseInt(limit)
    const where    = {}

    if (search) {
      where.OR = [
        { itemName: { contains: search, mode: 'insensitive' } },
        { nivItem:  { nivNumber: { contains: search, mode: 'insensitive' } } },
        { lpRef:    { contains: search, mode: 'insensitive' } }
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

    const total = ordered.length
    const items = ordered.slice((pageNum - 1) * limitNum, pageNum * limitNum)

    res.json({
      items,
      total,
      page:       pageNum,
      totalPages: Math.ceil(total / limitNum),
      limit:      limitNum
    })
  } catch (error) {
    console.error('Get inventory error:', error)
    res.status(500).json({ error: 'Failed to fetch inventory' })
  }
})

router.put('/:id', authenticate, authorize('ADMIN', 'OPERATOR'), async (req, res) => {
  try {
    const id = parseInt(req.params.id)
    const { itemName, lpRef, unit, quantity, year, status } = req.body

    const original = await prisma.inventoryItem.findUnique({ where: { id } })
    if (!original) return res.status(404).json({ error: 'Item not found' })

    const updated = await prisma.inventoryItem.update({
      where: { id },
      data: {
        itemName:  itemName  ?? original.itemName,
        lpRef:     lpRef     ?? original.lpRef,
        unit:      unit      ?? original.unit,
        quantity:  quantity !== undefined
          ? (quantity === '' ? null : parseInt(quantity))
          : original.quantity,
        year:      year !== undefined
          ? (year === '' ? null : parseInt(year))
          : original.year,
        status:    status ?? original.status
      },
      include: { nivItem: true }
    })

    await prisma.auditLog.create({
      data: {
        action:  'EDIT',
        details: JSON.stringify({ before: original, after: updated }),
        userId:  req.user.userId,
        itemId:  id
      }
    })

    res.json({ item: updated })
  } catch (error) {
    res.status(500).json({ error: 'Failed to update item' })
  }
})

router.delete('/:id', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const id   = parseInt(req.params.id)
    const item = await prisma.inventoryItem.findUnique({ where: { id } })
    if (!item) return res.status(404).json({ error: 'Item not found' })

    await prisma.inventoryItem.delete({ where: { id } })

    await prisma.auditLog.create({
      data: {
        action:  'DELETE',
        details: JSON.stringify({ deletedItem: item }),
        userId:  req.user.userId
      }
    })

    res.json({ message: 'Item deleted successfully' })
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete item' })
  }
})

router.post('/manual', authenticate, authorize('ADMIN', 'OPERATOR'), async (req, res) => {
  try {
    const {
      nivNumber, nivDate, year, itemTitle,
      lpRef, unit, quantity, status = 'active', subItems = []
    } = req.body

    if (!nivNumber || !itemTitle) {
      return res.status(400).json({ error: 'NIV number and item title are required' })
    }

    const nivItem = await prisma.nivItem.upsert({
      where: { nivNumber_itemName: { nivNumber: nivNumber.trim(), itemName: itemTitle.trim() } },
      update: {},
      create: { nivNumber: nivNumber.trim(), itemName: itemTitle.trim() }
    })

    const hasSubItems = subItems.length > 0

    const parent = await prisma.inventoryItem.create({
      data: {
        nivItemId: nivItem.id,
        nivDate:   nivDate || null,
        lpRef:     lpRef   || null,
        itemName:  itemTitle.trim(),
        unit:      hasSubItems ? null : (unit || null),
        quantity:  hasSubItems ? null : (quantity ? parseInt(quantity) : null),
        year:      year ? parseInt(year) : null,
        status,
        isSubItem: false
      }
    })

    const createdSubItems = []
    for (let i = 0; i < subItems.length; i++) {
      const si = subItems[i]
      if (!si.itemName?.trim()) continue

      const subItem = await prisma.inventoryItem.create({
        data: {
          nivItemId: nivItem.id,
          nivDate:   nivDate || null,
          lpRef:     lpRef ? `${lpRef.trim()}/${i + 1}` : null,
          itemName:  si.itemName.trim(),
          unit:      si.unit     || null,
          quantity:  si.quantity ? parseInt(si.quantity) : null,
          year:      year ? parseInt(year) : null,
          status:    'active',
          isSubItem: true,
          parentId:  parent.id
        }
      })
      createdSubItems.push(subItem)
    }

    await prisma.auditLog.create({
      data: {
        action:  'MANUAL_ENTRY',
        details: JSON.stringify({
          nivNumber, itemTitle, lpRef, year,
          parentId: parent.id, subItemsCount: createdSubItems.length,
          subItems: createdSubItems.map(s => ({ id: s.id, name: s.itemName, lpRef: s.lpRef }))
        }),
        userId: req.user.userId,
        itemId: parent.id
      }
    })

    res.status(201).json({
      message: 'Entry created successfully',
      nivItem, parent,
      subItems:     createdSubItems,
      totalCreated: 1 + createdSubItems.length
    })

  } catch (error) {
    console.error('Manual entry error:', error)
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Item with this NIV + title already exists' })
    }
    res.status(500).json({ error: 'Manual entry failed: ' + error.message })
  }
})

module.exports = router