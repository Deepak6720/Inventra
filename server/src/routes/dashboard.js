const express = require('express')
const router = express.Router()
const prisma = require('../lib/prisma')
const { authenticate } = require('../middleware/auth')

router.get('/stats', authenticate, async (req, res) => {
  try {
    const [totalItems, activeItems, subItems, byYear, byNIV] = await Promise.all([
      prisma.inventoryItem.count(),
      prisma.inventoryItem.count({ where: { status: 'active' } }),
      prisma.inventoryItem.count({ where: { isSubItem: true } }),

      prisma.inventoryItem.groupBy({
        by: ['year'],
        _count: { id: true },
        orderBy: { year: 'asc' }
      }),

      prisma.inventoryItem.groupBy({
        by: ['nivNumber'],
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5
      })
    ])

    res.json({
      totalItems,
      activeItems,
      inactiveItems: totalItems - activeItems,
      subItems,
      byYear: byYear.map(b => ({
        year: b.year || 'Unknown',
        count: b._count.id
      })),
      byNIV: byNIV.map(b => ({
        niv: b.nivNumber || 'No NIV',
        count: b._count.id
      }))
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch stats' })
  }
})

module.exports = router