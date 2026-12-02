const test = require('node:test');
const assert = require('node:assert/strict');
const prisma = require('../src/config/prisma');
const {
  parseVoiceTranscript,
  matchVoiceCommand,
  scoreBookTitleMatch,
} = require('../src/services/voiceService');

test('parseVoiceTranscript handles English, Hindi, Marathi, and Hinglish commands', () => {
  const c1 = parseVoiceTranscript('Sell 2 Bhagavad Gita books in Hindi.');
  assert.equal(c1.quantity, 2);
  assert.equal(c1.language, 'Hindi');
  assert.equal(c1.bookQuery, 'bhagavad gita');

  const c2 = parseVoiceTranscript('Add 3 Ramayana books in Marathi to the cart.');
  assert.equal(c2.quantity, 3);
  assert.equal(c2.language, 'Marathi');
  assert.equal(c2.bookQuery, 'ramayana');

  const c3 = parseVoiceTranscript('Sell 1 English Hanuman Chalisa.');
  assert.equal(c3.quantity, 1);
  assert.equal(c3.language, 'English');
  assert.equal(c3.bookQuery, 'hanuman chalisa');

  const c4 = parseVoiceTranscript('do bhagavad gita hindi mein cart me dalo');
  assert.equal(c4.quantity, 2);
  assert.equal(c4.language, 'Hindi');
  assert.equal(c4.bookQuery, 'bhagavad gita');

  const c5 = parseVoiceTranscript('३ रामायण मराठी मध्ये');
  assert.equal(c5.quantity, 3);
  assert.equal(c5.language, 'Marathi');
  assert.equal(c5.bookQuery, 'रामायण');
});

test('scoreBookTitleMatch scores exact and fuzzy speech spellings', () => {
  assert.equal(scoreBookTitleMatch('bhagavad gita', 'Bhagavad Gita'), 1);
  assert.ok(scoreBookTitleMatch('bhagvad geeta', 'Bhagavad Gita') >= 0.7);
  assert.equal(scoreBookTitleMatch('unrelated title', 'Bhagavad Gita'), 0);
});

test('matchVoiceCommand enforces seller scope, stock checks, and multi-match disambiguation', async () => {
  const originalFindMany = prisma.book.findMany;

  const sellerABooks = [
    {
      id: 'b1',
      shopId: 'shop-a',
      title: 'Bhagavad Gita',
      author: 'Vyasa',
      coverImage: null,
      category: { name: 'Spiritual' },
      variants: [
        {
          id: 'v-hi',
          language: 'Hindi',
          edition: 'Pocket',
          sellingPrice: 150,
          stockQuantity: 4,
          lowStockThreshold: 5,
        },
        {
          id: 'v-en',
          language: 'English',
          edition: 'Hardcover',
          sellingPrice: 220,
          stockQuantity: 10,
          lowStockThreshold: 5,
        },
      ],
    },
    {
      id: 'b2',
      shopId: 'shop-a',
      title: 'Ramayana',
      author: 'Valmiki',
      coverImage: null,
      category: { name: 'Spiritual' },
      variants: [
        {
          id: 'v-mr',
          language: 'Marathi',
          edition: 'Standard',
          sellingPrice: 300,
          stockQuantity: 5,
          lowStockThreshold: 3,
        },
      ],
    },
    {
      id: 'b3',
      shopId: 'shop-a',
      title: 'Ramayana Kids Edition',
      author: 'Amar Chitra',
      coverImage: null,
      category: { name: 'Children' },
      variants: [
        {
          id: 'v-kids',
          language: 'English',
          edition: 'Illustrated',
          sellingPrice: 180,
          stockQuantity: 6,
          lowStockThreshold: 3,
        },
      ],
    },
  ];

  let capturedWhere = null;
  prisma.book.findMany = async (args) => {
    capturedWhere = args.where;
    return sellerABooks;
  };

  try {
    // 1. Single exact match with sufficient stock
    const r1 = await matchVoiceCommand('shop-a', 'Sell 2 Bhagavad Gita books in Hindi');
    assert.deepEqual(capturedWhere, { shopId: 'shop-a', archivedAt: null });
    assert.equal(r1.status, 'MATCHED');
    assert.equal(r1.match.variantId, 'v-hi');
    assert.equal(r1.match.requestedQuantity, 2);
    assert.equal(r1.match.lineTotal, 300);

    // 2. Exceeds available stock considering items already in cart
    const r2 = await matchVoiceCommand('shop-a', 'Sell 2 Bhagavad Gita books in Hindi', {
      'v-hi': 3,
    });
    assert.equal(r2.status, 'INSUFFICIENT_STOCK');
    assert.equal(r2.match.sufficientStock, false);
    assert.equal(r2.match.effectiveAvailable, 1);

    // 3. Multiple matches when language omitted on multi-variant book
    const r3 = await matchVoiceCommand('shop-a', 'Sell 1 Bhagavad Gita');
    assert.equal(r3.status, 'MULTIPLE_MATCHES');
    assert.equal(r3.candidates.length, 2);

    // 4. Multiple book matches for broad query
    const r4 = await matchVoiceCommand('shop-a', 'Sell 1 Ramayana');
    assert.equal(r4.status, 'MULTIPLE_MATCHES');
    assert.equal(r4.candidates.length, 2);

    // 5. Missing requested language offers available editions
    const r5 = await matchVoiceCommand('shop-a', 'Sell 1 Bhagavad Gita in Tamil');
    assert.equal(r5.status, 'LANGUAGE_UNAVAILABLE');
    assert.equal(r5.candidates.length, 2);

    // 6. Book not found
    const r6 = await matchVoiceCommand('shop-a', 'Sell 1 Nonexistent Title in Hindi');
    assert.equal(r6.status, 'NOT_FOUND');
  } finally {
    prisma.book.findMany = originalFindMany;
  }
});
