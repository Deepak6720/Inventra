const express = require('express')
const router  = express.Router()
const prisma  = require('../lib/prisma')
const { authenticate } = require('../middleware/auth')

router.get('/numbers', authenticate, async (req, res) => {
  try {
    const { search = '' } = req.query

    const items = await prisma.nivItem.findMany({
      where: search
        ? { nivNumber: { contains: search, mode: 'insensitive' } }
        : {},
      select:  { nivNumber: true },
      orderBy: { nivNumber: 'asc' },
      distinct: ['nivNumber']
    })

    res.json({ nivNumbers: items.map(i => i.nivNumber) })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch NIV numbers' })
  }
})


router.get('/items', authenticate, async (req, res) => {
  try {
    const { nivNumber = '', search = '' } = req.query

    const where = {}
    if (nivNumber) where.nivNumber = nivNumber
    if (search)    where.itemName  = { contains: search, mode: 'insensitive' }

    const items = await prisma.nivItem.findMany({
      where,
      select:  { id: true, nivNumber: true, itemName: true },
      orderBy: { itemName: 'asc' },
      take:    20
    })

    res.json({ items })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch NIV items' })
  }
})


router.get('/lp-next', authenticate, async (req, res) => {
  try {
    const { nivItemId } = req.query
    if (!nivItemId) return res.json({ nextIndex: 1 })

    const count = await prisma.inventoryItem.count({
      where: {
        nivItemId: parseInt(nivItemId),
        isSubItem: true
      }
    })

    res.json({ nextIndex: count + 1 })
  } catch (error) {
    res.status(500).json({ error: 'Failed to get next LP index' })
  }
})

module.exports = router