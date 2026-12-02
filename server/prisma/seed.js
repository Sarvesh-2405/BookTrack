require('dotenv').config();
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const DEFAULT_CATEGORIES = [
  'Spiritual',
  'Religious',
  'Educational',
  'Fiction',
  'Biography',
  'Self-help',
  'Competitive Exams',
  "Children's Books",
  'Other',
];

async function seedShopData(ownerData, booksData) {
  const existingUser = await prisma.user.findUnique({
    where: { email: ownerData.email },
  });

  if (existingUser) {
    console.log(`Seed user ${ownerData.email} already exists, skipping.`);
    return null;
  }

  const passwordHash = await bcrypt.hash(ownerData.password, 10);

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: ownerData.name,
        email: ownerData.email,
        passwordHash,
      },
    });

    const shop = await tx.shop.create({
      data: {
        ownerUserId: user.id,
        shopName: ownerData.shopName,
        contactNumber: ownerData.contactNumber,
        address: ownerData.address,
        currency: 'INR',
        defaultLowStockThreshold: 5,
      },
    });

    await tx.shopMember.create({
      data: {
        shopId: shop.id,
        userId: user.id,
        role: 'OWNER',
        isActive: true,
      },
    });

    const categoryMap = {};
    for (const catName of DEFAULT_CATEGORIES) {
      const cat = await tx.category.create({
        data: {
          shopId: shop.id,
          name: catName,
        },
      });
      categoryMap[catName] = cat.id;
    }

    const createdVariants = [];

    for (const item of booksData) {
      const book = await tx.book.create({
        data: {
          shopId: shop.id,
          categoryId: categoryMap[item.category] || categoryMap['Other'],
          title: item.title,
          author: item.author,
          description: item.description,
          coverImage: item.coverImage || null,
        },
      });

      for (const v of item.variants) {
        const variant = await tx.bookVariant.create({
          data: {
            shopId: shop.id,
            bookId: book.id,
            language: v.language,
            edition: v.edition || null,
            isbn: v.isbn || null,
            sku: v.sku || null,
            sellingPrice: v.sellingPrice,
            purchaseCost: v.purchaseCost || null,
            stockQuantity: v.stockQuantity,
            lowStockThreshold: v.lowStockThreshold ?? 5,
          },
        });

        await tx.stockMovement.create({
          data: {
            shopId: shop.id,
            variantId: variant.id,
            performedByUserId: user.id,
            movementType: 'INITIAL',
            quantity: v.stockQuantity,
            previousQuantity: 0,
            newQuantity: v.stockQuantity,
            notes: 'Initial opening stock',
          },
        });

        createdVariants.push({ book, variant });
      }
    }

    return { user, shop, createdVariants };
  });
}

async function seedSampleSales(shop, user, createdVariants) {
  if (!createdVariants || createdVariants.length === 0) return;

  const now = new Date();
  const daysAgo = (d, hour = 11) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - d);
    dt.setHours(hour, 15, 0, 0);
    return dt;
  };

  const sampleOrders = [
    {
      daysBack: 0,
      hour: 10,
      paymentMethod: 'UPI',
      customerName: 'Rohan Sharma',
      items: [{ idx: 0, qty: 2 }, { idx: 2, qty: 1 }],
    },
    {
      daysBack: 0,
      hour: 12,
      paymentMethod: 'CASH',
      customerName: 'Meera Joshi',
      items: [{ idx: 1, qty: 1 }],
    },
    {
      daysBack: 1,
      hour: 16,
      paymentMethod: 'CASH',
      customerName: 'Walk-in Customer',
      items: [{ idx: 3, qty: 3 }],
    },
    {
      daysBack: 3,
      hour: 14,
      paymentMethod: 'CARD',
      customerName: 'Anil Kulkarni',
      items: [{ idx: 4, qty: 2 }, { idx: 0, qty: 1 }],
    },
    {
      daysBack: 6,
      hour: 18,
      paymentMethod: 'UPI',
      customerName: 'Priya Nair',
      items: [{ idx: 2, qty: 2 }],
    },
  ];

  for (let i = 0; i < sampleOrders.length; i++) {
    const order = sampleOrders[i];
    const saleDate = daysAgo(order.daysBack, order.hour);
    const receiptNumber = `BT-${saleDate.toISOString().slice(0, 10).replace(/-/g, '')}-${String(i + 1).padStart(3, '0')}`;

    await prisma.$transaction(async (tx) => {
      let subtotal = 0;
      const lineItems = [];

      for (const line of order.items) {
        const entry = createdVariants[line.idx % createdVariants.length];
        const freshVariant = await tx.bookVariant.findUnique({
          where: { id: entry.variant.id },
        });
        if (!freshVariant || freshVariant.stockQuantity < line.qty) continue;

        const unitPrice = Number(freshVariant.sellingPrice);
        const lineSubtotal = unitPrice * line.qty;
        subtotal += lineSubtotal;

        const newQty = freshVariant.stockQuantity - line.qty;
        await tx.bookVariant.update({
          where: { id: freshVariant.id },
          data: { stockQuantity: newQty },
        });

        lineItems.push({
          bookId: entry.book.id,
          variantId: freshVariant.id,
          bookTitleSnapshot: entry.book.title,
          authorSnapshot: entry.book.author,
          languageSnapshot: freshVariant.language,
          editionSnapshot: freshVariant.edition,
          quantity: line.qty,
          unitPrice,
          subtotal: lineSubtotal,
          prevQty: freshVariant.stockQuantity,
          newQty,
        });
      }

      if (lineItems.length === 0) return;

      const sale = await tx.sale.create({
        data: {
          shopId: shop.id,
          soldByUserId: user.id,
          receiptNumber,
          customerName: order.customerName,
          subtotal,
          discount: 0,
          totalAmount: subtotal,
          paymentMethod: order.paymentMethod,
          status: 'COMPLETED',
          createdAt: saleDate,
          items: {
            create: lineItems.map((li) => ({
              bookId: li.bookId,
              variantId: li.variantId,
              bookTitleSnapshot: li.bookTitleSnapshot,
              authorSnapshot: li.authorSnapshot,
              languageSnapshot: li.languageSnapshot,
              editionSnapshot: li.editionSnapshot,
              quantity: li.quantity,
              unitPrice: li.unitPrice,
              subtotal: li.subtotal,
            })),
          },
        },
      });

      for (const li of lineItems) {
        await tx.stockMovement.create({
          data: {
            shopId: shop.id,
            variantId: li.variantId,
            performedByUserId: user.id,
            movementType: 'SALE',
            quantity: -li.quantity,
            previousQuantity: li.prevQty,
            newQuantity: li.newQty,
            referenceId: sale.id,
            notes: `Sale ${receiptNumber}`,
            createdAt: saleDate,
          },
        });
      }
    });
  }
}

async function main() {
  console.log('Seeding BookTrack database...');

  const seller1 = await seedShopData(
    {
      name: 'Rajesh Sharma',
      email: 'anand@booktrack.local',
      password: 'Password@123',
      shopName: 'Anand Pustak Kendra',
      contactNumber: '+91 98201 44510',
      address: 'Shop 12, Tilak Road, Pune',
    },
    [
      {
        title: 'Bhagavad Gita',
        author: 'Vyasa / Gita Press',
        category: 'Spiritual',
        description: 'Classic spiritual scripture with commentary and verse-by-verse meaning.',
        variants: [
          { language: 'Hindi', edition: 'Pocket Edition', sellingPrice: 150, purchaseCost: 95, stockQuantity: 18, lowStockThreshold: 5, isbn: '9788129300010' },
          { language: 'English', edition: 'Hardcover', sellingPrice: 220, purchaseCost: 140, stockQuantity: 10, lowStockThreshold: 5, isbn: '9788129300027' },
          { language: 'Marathi', edition: 'Standard', sellingPrice: 170, purchaseCost: 110, stockQuantity: 4, lowStockThreshold: 5 },
          { language: 'Sanskrit', edition: 'Mool Paath', sellingPrice: 250, purchaseCost: 160, stockQuantity: 3, lowStockThreshold: 4 },
        ],
      },
      {
        title: 'Ramcharitmanas',
        author: 'Goswami Tulsidas',
        category: 'Religious',
        description: 'Complete Ramcharitmanas with clear Devanagari script and Hindi translation.',
        variants: [
          { language: 'Hindi', edition: 'Large Print', sellingPrice: 320, purchaseCost: 210, stockQuantity: 12, lowStockThreshold: 4 },
          { language: 'Gujarati', edition: 'Standard', sellingPrice: 300, purchaseCost: 200, stockQuantity: 0, lowStockThreshold: 4 },
        ],
      },
      {
        title: 'Autobiography of a Yogi',
        author: 'Paramahansa Yogananda',
        category: 'Biography',
        description: 'Inspiring spiritual classic exploring meditation and Kriya Yoga.',
        variants: [
          { language: 'English', edition: 'Paperback', sellingPrice: 240, purchaseCost: 150, stockQuantity: 15, lowStockThreshold: 5, isbn: '9780876120798' },
          { language: 'Hindi', edition: 'Paperback', sellingPrice: 195, purchaseCost: 120, stockQuantity: 9, lowStockThreshold: 5 },
          { language: 'Bengali', edition: 'Paperback', sellingPrice: 210, purchaseCost: 135, stockQuantity: 2, lowStockThreshold: 5 },
        ],
      },
      {
        title: 'Atomic Habits',
        author: 'James Clear',
        category: 'Self-help',
        description: 'Practical guide to building good habits and breaking bad ones.',
        variants: [
          { language: 'English', edition: 'International Paperback', sellingPrice: 399, purchaseCost: 260, stockQuantity: 14, lowStockThreshold: 5, isbn: '9781847941831' },
          { language: 'Hindi', edition: 'Paperback', sellingPrice: 249, purchaseCost: 160, stockQuantity: 11, lowStockThreshold: 5 },
        ],
      },
      {
        title: 'Panchatantra Stories',
        author: 'Vishnu Sharma',
        category: "Children's Books",
        description: 'Illustrated moral stories for young readers.',
        variants: [
          { language: 'English', edition: 'Illustrated', sellingPrice: 160, purchaseCost: 95, stockQuantity: 20, lowStockThreshold: 6 },
          { language: 'Hindi', edition: 'Illustrated', sellingPrice: 140, purchaseCost: 85, stockQuantity: 16, lowStockThreshold: 6 },
          { language: 'Marathi', edition: 'Illustrated', sellingPrice: 145, purchaseCost: 90, stockQuantity: 3, lowStockThreshold: 5 },
        ],
      },
    ]
  );

  if (seller1) {
    await seedSampleSales(seller1.shop, seller1.user, seller1.createdVariants);
  }

  const seller2 = await seedShopData(
    {
      name: 'Kavita Iyer',
      email: 'saraswati@booktrack.local',
      password: 'Password@123',
      shopName: 'Saraswati Book Stall',
      contactNumber: '+91 98400 11223',
      address: 'Station Road Stall 4, Chennai',
    },
    [
      {
        title: 'Thirukkural',
        author: 'Thiruvalluvar',
        category: 'Spiritual',
        description: 'Classic Tamil couplets on virtue, wealth, and love.',
        variants: [
          { language: 'Tamil', edition: 'Classic', sellingPrice: 180, purchaseCost: 110, stockQuantity: 25, lowStockThreshold: 5 },
          { language: 'English', edition: 'Bilingual', sellingPrice: 230, purchaseCost: 145, stockQuantity: 8, lowStockThreshold: 5 },
        ],
      },
      {
        title: 'Quantitative Aptitude',
        author: 'R.S. Aggarwal',
        category: 'Competitive Exams',
        description: 'Comprehensive guide for banking, SSC, and railway exams.',
        variants: [
          { language: 'English', edition: 'Revised Edition', sellingPrice: 550, purchaseCost: 390, stockQuantity: 10, lowStockThreshold: 4 },
        ],
      },
    ]
  );

  if (seller2) {
    await seedSampleSales(seller2.shop, seller2.user, seller2.createdVariants);
  }

  console.log('Database seeding completed.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
