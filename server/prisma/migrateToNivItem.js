
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  console.log('Starting NivItem backfill migration...')

  const parentItems = await prisma.inventoryItem.findMany({
    where: { isSubItem: false },
    include: { subItems: true }
  })

  let created = 0
  let skipped = 0

  for (const item of parentItems) {
    if (!item.nivNumber || !item.itemName) {
      skipped++
      continue
    }


    const nivItem = await prisma.nivItem.upsert({
      where: {
        nivNumber_itemName: {
          nivNumber: item.nivNumber,
          itemName:  item.itemName
        }
      },
      update: {}, 
      create: {
        nivNumber: item.nivNumber,
        itemName:  item.itemName
      }
    })

    await prisma.inventoryItem.update({
      where: { id: item.id },
      data:  { nivItemId: nivItem.id }
    })

    for (const sub of item.subItems) {
      await prisma.inventoryItem.update({
        where: { id: sub.id },
        data:  { nivItemId: nivItem.id }
      })
    }

    created++
    console.log(`  ✓ NivItem created: [${item.nivNumber}] "${item.itemName}" (${item.subItems.length} sub-items)`)
  }

  console.log(`\nMigration complete. Created: ${created}, Skipped (no NIV): ${skipped}`)
}

main()
  .catch(e => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())