const express = require('express')
const router = express.Router()
const prisma = require('../lib/prisma')
const { authenticate, authorize } = require('../middleware/auth')

router.get('/', authenticate, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search = '',
      year = '',
      status = '',
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query

    const pageNum = parseInt(page)
    const limitNum = parseInt(limit)

    const where = {}

    if (search) {
      where.OR = [
        { itemName: { contains: search, mode: 'insensitive' } },
        { nivNumber: { contains: search, mode: 'insensitive' } },
        { lpRef: { contains: search, mode: 'insensitive' } }
      ]
    }

    if (year) where.year = parseInt(year)
    if (status) where.status = status

    const allItems = await prisma.inventoryItem.findMany({
      where,
      orderBy: [
        { year: 'asc' },
        { id: 'asc' }
      ]
    })

    const standalone = allItems.filter(i => !i.isSubItem)

    const subItemMap = {}

    allItems
      .filter(i => i.isSubItem)
      .forEach(i => {
        if (!subItemMap[i.parentId]) {
          subItemMap[i.parentId] = []
        }
        subItemMap[i.parentId].push(i)
      })

    const ordered = []

    standalone.forEach(item => {
      ordered.push(item)

      if (subItemMap[item.id]) {
        ordered.push(...subItemMap[item.id])
      }
    })

    allItems
      .filter(
        i =>
          i.isSubItem &&
          !ordered.find(o => o.id === i.id)
      )
      .forEach(i => ordered.push(i))

    const total = ordered.length

    const items = ordered.slice(
      (pageNum - 1) * limitNum,
      pageNum * limitNum
    )
    

    res.json({
      items,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      limit: limitNum
    })
  } catch (error) {
    console.error('Get inventory error:', error)
    res.status(500).json({ error: 'Failed to fetch inventory' })
  }
})

router.put('/:id', authenticate, authorize('ADMIN', 'OPERATOR'), async (req, res) => {
  try {
    const id = parseInt(req.params.id)
    const { itemName, nivNumber, lpRef, unit, quantity, year, status } = req.body

    const original = await prisma.inventoryItem.findUnique({
      where: { id }
    })

    if (!original) {
      return res.status(404).json({ error: 'Item not found' })
    }

    const updated = await prisma.inventoryItem.update({
      where: { id },
      data: {
        itemName: itemName ?? original.itemName,
        nivNumber: nivNumber ?? original.nivNumber,
        lpRef: lpRef ?? original.lpRef,
        unit: unit ?? original.unit,
        quantity:
          quantity !== undefined
            ? (quantity === '' ? null : parseInt(quantity))
            : original.quantity,
        year:
          year !== undefined
            ? (year === '' ? null : parseInt(year))
            : original.year,
        status: status ?? original.status
      }
    })

    await prisma.auditLog.create({
      data: {
        action: 'EDIT',
        details: JSON.stringify({
          before: original,
          after: updated
        }),
        userId: req.user.userId,
        itemId: id
      }
    })

    res.json({ item: updated })
  } catch (error) {
    res.status(500).json({ error: 'Failed to update item' })
  }
})

router.delete('/:id', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const id = parseInt(req.params.id)

    const item = await prisma.inventoryItem.findUnique({
      where: { id }
    })

    if (!item) {
      return res.status(404).json({ error: 'Item not found' })
    }

    await prisma.inventoryItem.delete({
      where: { id }
    })

    await prisma.auditLog.create({
      data: {
        action: 'DELETE',
        details: JSON.stringify({
          deletedItem: item
        }),
        userId: req.user.userId
      }
    })

    res.json({
      message: 'Item deleted successfully'
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete item' })
  }
})

module.exports = router