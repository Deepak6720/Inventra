const express = require('express')
const router = express.Router()
const prisma = require('../lib/prisma')
const { authenticate } = require('../middleware/auth')

router.get('/stats', authenticate, async (req, res) => {
  try {
    const [totalItems, activeItems, subItems, byYear] = await Promise.all([
      prisma.inventoryItem.count(),
      prisma.inventoryItem.count({ where: { status: 'active' } }),
      prisma.inventoryItem.count({ where: { isSubItem: true } }),

      prisma.inventoryItem.groupBy({
        by: ['year'],
        _count: { id: true },
        orderBy: { year: 'asc' }
      })
    ])

    let byNIVRaw = []

    try {
      const allForNiv = await prisma.inventoryItem.findMany({
        select: {
          nivItem: {
            select: {
              nivNumber: true
            }
          }
        }
      })

      const counts = {}

      allForNiv.forEach(item => {
        const niv = item.nivItem?.nivNumber || 'No NIV'
        counts[niv] = (counts[niv] || 0) + 1
      })

      byNIVRaw = Object.entries(counts)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5)
        .map(([niv, count]) => ({ niv, count }))
    } catch (e) {
      console.error('Dashboard NIV groupBy error:', e.message)
    }

    res.json({
      totalItems,
      activeItems,
      inactiveItems: totalItems - activeItems,
      subItems,
      byYear: byYear.map(b => ({
        year: b.year || 'Unknown',
        count: b._count.id
      })),
      byNIV: byNIVRaw
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch stats' })
  }
})

module.exports = router