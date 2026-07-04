const { z } = require('zod')

const inventoryRowSchema = z.object({
  item_name: z.string().min(1, { message: 'Item name is required and cannot be empty' }),
  niv_number: z.string().optional().nullable(),
  lp_ref: z.string().optional().nullable(),
  unit: z.string().optional().nullable(),
  quantity: z.union([
    z.number().int({ message: 'Quantity must be a whole number' })
              .nonnegative({ message: 'Quantity cannot be negative' }),
    z.null(),
    z.undefined()
  ]).optional(),

  year: z.number().int().optional().nullable(),
})

function validateRows(rows) {
  return rows.map((row, index) => {
    const result = inventoryRowSchema.safeParse(row)
    if (!result.success) {

      const errors = result.error.errors.map(e => {
        const field = e.path.join('.') || 'unknown'
        return `${field}: ${e.message}`
      })

      return {
        rowIndex: index + 1, 
        status: 'fail',
        data: row,
        errors,
        warnings: []
      }
    }

    const warnings = []

    if (!row.niv_number) {
      warnings.push('NIV number is missing')
    }
    if (!row.lp_ref) {
      warnings.push('L/P reference is missing')
    }
    if (row.quantity === null || row.quantity === undefined) {
      warnings.push('Quantity not specified')
    }
    if (!row.unit) {
      warnings.push('Unit of measurement missing')
    }

    return {
      rowIndex: index + 1,
      status: warnings.length > 0 ? 'warn' : 'pass',
      data: row,
      errors: [],
      warnings
    }
  })
}

module.exports = { validateRows }