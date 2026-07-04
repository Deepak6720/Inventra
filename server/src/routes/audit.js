const express = require('express')
const router = express.Router()
const prisma = require('../lib/prisma')
const { authenticate, authorize } = require('../middleware/auth')

router.get('/', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const {
      page   = 1,
      limit  = 15,
      action = '',   
      search = ''   
    } = req.query

    const pageNum  = parseInt(page)
    const limitNum = parseInt(limit)

    const where = {}

    if (action) where.action = action

    if (search) {
      where.OR = [
        { details: { contains: search, mode: 'insensitive' } },
        { user: { name:  { contains: search, mode: 'insensitive' } } },
        { user: { email: { contains: search, mode: 'insensitive' } } }
      ]
    }

    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },  
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        include: {
          user: {
            select: { name: true, email: true, role: true }
          }
        }
      })
    ])

    res.json({
      logs,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum)
    })
  } catch (error) {
    console.error('Audit log error:', error)
    res.status(500).json({ error: 'Failed to fetch audit logs' })
  }
})

module.exports = router