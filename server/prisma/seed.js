const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcrypt')

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  const hashedAdmin    = await bcrypt.hash('Admin@123', 10)
  const hashedOperator = await bcrypt.hash('Operator@123', 10)
  const hashedViewer   = await bcrypt.hash('Viewer@123', 10)

  await prisma.user.upsert({
    where: { email: 'admin@drdo.gov.in' },
    update: {},
    create: { name: 'Dr. Rajesh Kumar', email: 'admin@drdo.gov.in', password: hashedAdmin, role: 'ADMIN' }
  })
  await prisma.user.upsert({
    where: { email: 'operator@drdo.gov.in' },
    update: {},
    create: { name: 'Amit Singh', email: 'operator@drdo.gov.in', password: hashedOperator, role: 'OPERATOR' }
  })
  await prisma.user.upsert({
    where: { email: 'viewer@drdo.gov.in' },
    update: {},
    create: { name: 'Priya Sharma', email: 'viewer@drdo.gov.in', password: hashedViewer, role: 'VIEWER' }
  })

  console.log('   Demo users created:')
  console.log('   admin@drdo.gov.in    / Admin@123    (ADMIN)')
  console.log('   operator@drdo.gov.in / Operator@123 (OPERATOR)')
  console.log('   viewer@drdo.gov.in   / Viewer@123   (VIEWER)')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())