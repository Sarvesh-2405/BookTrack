const prisma = require('../config/prisma');
const { getStockStatus } = require('../utils/receipt');

const NUMBER_WORDS = {
  // English
  one: 1, a: 1, an: 1,
  two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  // Hinglish / Hindi / Marathi transliterated
  ek: 1,
  do: 2, don: 2,
  teen: 3, tin: 3,
  char: 4, chaar: 4,
  paanch: 5, panch: 5, pacch: 5,
  chhah: 6, chhe: 6, saha: 6,
  saat: 7, sat: 7,
  aath: 8, ath: 8,
  nau: 9, nav: 9,
  das: 10, daha: 10,
  // Devanagari words
  एक: 1, दो: 2, दोन: 2, तीन: 3, चार: 4, पाच: 5, पाँच: 5,
  छह: 6, सहा: 6, सात: 7, आठ: 8, नौ: 9, नऊ: 9, दस: 10, दहा: 10,
};

const LANGUAGE_ALIASES = [
  { canonical: 'English', patterns: ['english', 'eng', 'angrezi', 'inglish', 'इंग्लिश', 'अंग्रेजी', 'इंग्रजी'] },
  { canonical: 'Hindi', patterns: ['hindi', 'हिंदी', 'हिन्दी'] },
  { canonical: 'Marathi', patterns: ['marathi', 'मराठी'] },
  { canonical: 'Gujarati', patterns: ['gujarati', 'gujrati', 'गुजराती'] },
  { canonical: 'Sanskrit', patterns: ['sanskrit', 'संस्कृत'] },
  { canonical: 'Tamil', patterns: ['tamil', 'तमिल', 'தமிழ்'] },
  { canonical: 'Telugu', patterns: ['telugu', 'तेलुगु', 'తెలుగు'] },
  { canonical: 'Bengali', patterns: ['bengali', 'bangla', 'बंगाली', 'बांग्ला', 'বাংলা'] },
  { canonical: 'Other', patterns: ['other'] },
];

const DEVANAGARI_DIGITS = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

function normalizeDigits(text) {
  return text.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] || ch);
}

function normalizeForMatch(str) {
  return normalizeDigits(String(str || ''))
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parses natural language voice transcript in English, Hindi, Marathi, or Hinglish
 * to extract quantity, language, and book title query.
 */
function parseVoiceTranscript(rawTranscript) {
  const normalized = normalizeDigits(String(rawTranscript || ''))
    .replace(/[.,!?;:"'()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const lower = normalized.toLowerCase();

  // 1. Detect language from known aliases
  let detectedLanguage = null;
  let working = lower;

  for (const entry of LANGUAGE_ALIASES) {
    for (const pat of entry.patterns) {
      const escaped = pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(^|\\s)${escaped}(\\s|$)`, 'iu');
      if (regex.test(working)) {
        detectedLanguage = entry.canonical;
        working = working.replace(regex, ' ').replace(/\s+/g, ' ').trim();
        break;
      }
    }
    if (detectedLanguage) break;
  }

  // 2. Strip common action & cart filler phrases
  const fillerPhrases = [
    'to the cart',
    'to cart',
    'into the cart',
    'into cart',
    'in the cart',
    'in cart',
    'cart mein',
    'cart me',
    'cart madhe',
    'add karo',
    'kar do',
    'kardo',
    'bech do',
    'becho',
    'bechna',
    'de do',
    'dedo',
    'dalo',
    'daalo',
    'jodo',
    'karo',
    'vikri',
    'please',
    'sell',
    'add',
    'give',
    'cart',
    'books',
    'book',
    'copies',
    'copy',
    'kitaab',
    'kitab',
    'kitabein',
    'pustak',
    'pustake',
    'किताबें',
    'किताब',
    'पुस्तके',
    'पुस्तक',
    'बेचो',
    'जोड़ो',
    'विक्री',
    'द्या',
    'घ्या',
    'of',
    'in',
    'mein',
    'me',
    'madhe',
    'madhye',
    'ki',
    'ke',
    'ka',
    'cha',
    'chi',
    'che',
    'में',
    'मध्ये',
    'की',
    'के',
    'का',
  ];

  // Extract quantity first (numeric digit or number word)
  let quantity = null;
  const tokens = working.split(' ').filter(Boolean);
  const remainingTokens = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (quantity === null && /^\d+$/.test(tok)) {
      const num = parseInt(tok, 10);
      if (num > 0 && num <= 500) {
        quantity = num;
        continue;
      }
    }
    if (quantity === null && NUMBER_WORDS[tok] !== undefined) {
      // Only consume "a"/"an" as quantity if it's right after sell/add or at start
      if ((tok === 'a' || tok === 'an') && i > 1) {
        remainingTokens.push(tok);
      } else {
        quantity = NUMBER_WORDS[tok];
        continue;
      }
    }
    remainingTokens.push(tok);
  }

  let bookText = remainingTokens.join(' ');
  for (const phrase of fillerPhrases) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|\\s)${escaped}(?=\\s|$)`, 'giu');
    bookText = bookText.replace(regex, ' ');
  }

  const bookQuery = bookText.replace(/\s+/g, ' ').trim();

  return {
    rawTranscript,
    quantity: quantity ?? 1,
    quantityExplicit: quantity !== null,
    language: detectedLanguage,
    bookQuery,
  };
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const matrix = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[a.length][b.length];
}

function phoneticNormalize(token) {
  return token
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/ph/g, 'f');
}

function scoreBookTitleMatch(query, title, author = '') {
  const q = normalizeForMatch(query);
  const t = normalizeForMatch(title);
  const a = normalizeForMatch(author);

  if (!q || !t) return 0;
  if (t === q) return 1.0;
  if (t.startsWith(q)) return 0.94;
  if (t.includes(q)) return 0.88;
  if (q.includes(t) && t.length >= 4) return 0.84;

  const qTokens = q.split(' ').filter((w) => w.length >= 2);
  const tTokens = t.split(' ').filter((w) => w.length >= 2);

  if (qTokens.length > 0 && tTokens.length > 0) {
    let matchedTokens = 0;
    for (const qt of qTokens) {
      const pqt = phoneticNormalize(qt);
      const bestTokenScore = Math.max(
        ...tTokens.map((tt) => {
          const ptt = phoneticNormalize(tt);
          if (tt === qt || ptt === pqt) return 1;
          if (tt.includes(qt) || qt.includes(tt) || ptt.includes(pqt) || pqt.includes(ptt)) {
            return 0.85;
          }
          const dist = levenshtein(pqt, ptt);
          const maxLen = Math.max(pqt.length, ptt.length);
          const sim = 1 - dist / maxLen;
          return sim >= 0.65 ? sim : 0;
        })
      );
      matchedTokens += bestTokenScore;
    }

    const tokenCoverage = matchedTokens / qTokens.length;
    if (tokenCoverage >= 0.6) {
      return Math.min(0.86, 0.55 + tokenCoverage * 0.3);
    }
  }

  // Whole-string fuzzy fallback
  const dist = levenshtein(q, t);
  const maxLen = Math.max(q.length, t.length);
  const fullSim = 1 - dist / maxLen;
  if (fullSim >= 0.62) return fullSim * 0.85;

  // Author fallback (low weight)
  if (a && a.includes(q)) return 0.55;

  return 0;
}

function buildVariantCandidate(book, variant, requestedQty, cartQuantities = {}) {
  const inCart = Number(cartQuantities[variant.id] || 0);
  const effectiveAvailable = Math.max(0, variant.stockQuantity - inCart);
  const sufficientStock = variant.stockQuantity > 0 && requestedQty <= effectiveAvailable;

  let stockIssue = null;
  if (variant.stockQuantity <= 0) {
    stockIssue = `"${book.title}" (${variant.language}) is currently out of stock.`;
  } else if (requestedQty > effectiveAvailable) {
    stockIssue =
      inCart > 0
        ? `Only ${variant.stockQuantity} copies available (${inCart} already in cart, ${effectiveAvailable} remaining).`
        : `Insufficient stock: requested ${requestedQty}, but only ${variant.stockQuantity} copies available.`;
  }

  return {
    bookId: book.id,
    variantId: variant.id,
    title: book.title,
    author: book.author,
    coverImage: book.coverImage,
    categoryName: book.category?.name || null,
    language: variant.language,
    edition: variant.edition,
    sellingPrice: Number(variant.sellingPrice),
    stockQuantity: variant.stockQuantity,
    lowStockThreshold: variant.lowStockThreshold,
    stockStatus: getStockStatus(variant.stockQuantity, variant.lowStockThreshold),
    inCartQuantity: inCart,
    effectiveAvailable,
    requestedQuantity: requestedQty,
    lineTotal: Number((Number(variant.sellingPrice) * requestedQty).toFixed(2)),
    sufficientStock,
    stockIssue,
  };
}

/**
 * Matches a parsed voice command against ONLY the authenticated seller's active PostgreSQL inventory.
 * Read-only: never modifies stock or creates a sale.
 */
async function matchVoiceCommand(shopId, transcript, cartQuantities = {}) {
  const parsed = parseVoiceTranscript(transcript);

  if (!parsed.bookQuery) {
    return {
      status: 'INVALID_COMMAND',
      parsed,
      message:
        'Could not identify a book title in your command. Try saying e.g. "Sell 2 Bhagavad Gita books in Hindi".',
      match: null,
      candidates: [],
    };
  }

  // Strictly scoped to authenticated seller's shopId
  const books = await prisma.book.findMany({
    where: {
      shopId,
      archivedAt: null,
    },
    include: {
      category: { select: { name: true } },
      variants: {
        where: { isArchived: false },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  const scoredBooks = books
    .map((book) => ({
      book,
      score: scoreBookTitleMatch(parsed.bookQuery, book.title, book.author || ''),
    }))
    .filter((entry) => entry.score >= 0.55 && entry.book.variants.length > 0)
    .sort((a, b) => b.score - a.score);

  if (scoredBooks.length === 0) {
    return {
      status: 'NOT_FOUND',
      parsed,
      message: `No book matching "${parsed.bookQuery}" was found in your stall inventory.`,
      match: null,
      candidates: [],
    };
  }

  // Keep strong matches (if top score is near-exact, filter out much weaker unrelated scores)
  const topScore = scoredBooks[0].score;
  const closeBooks = scoredBooks.filter((entry) =>
    topScore >= 0.88 ? entry.score >= topScore - 0.14 : entry.score >= 0.55
  );

  // Build candidate variants based on language filter
  const candidates = [];
  let languageMissingForMatchedBook = false;

  for (const { book } of closeBooks.slice(0, 6)) {
    if (parsed.language) {
      const langMatches = book.variants.filter(
        (v) => v.language.toLowerCase() === parsed.language.toLowerCase()
      );
      if (langMatches.length > 0) {
        for (const v of langMatches) {
          candidates.push(buildVariantCandidate(book, v, parsed.quantity, cartQuantities));
        }
      } else if (closeBooks.length === 1) {
        // Matched the exact book, but that language doesn't exist — surface available languages
        languageMissingForMatchedBook = true;
        for (const v of book.variants) {
          candidates.push(buildVariantCandidate(book, v, parsed.quantity, cartQuantities));
        }
      }
    } else {
      for (const v of book.variants) {
        candidates.push(buildVariantCandidate(book, v, parsed.quantity, cartQuantities));
      }
    }
  }

  if (candidates.length === 0) {
    return {
      status: 'NOT_FOUND',
      parsed,
      message: parsed.language
        ? `No ${parsed.language} edition found for "${parsed.bookQuery}" in your inventory.`
        : `No matching book edition found for "${parsed.bookQuery}".`,
      match: null,
      candidates: [],
    };
  }

  if (languageMissingForMatchedBook) {
    return {
      status: 'LANGUAGE_UNAVAILABLE',
      parsed,
      message: `"${closeBooks[0].book.title}" is not available in ${parsed.language}. Select an available language edition below:`,
      match: null,
      candidates,
    };
  }

  if (candidates.length === 1) {
    const single = candidates[0];
    return {
      status: single.sufficientStock ? 'MATCHED' : 'INSUFFICIENT_STOCK',
      parsed,
      message: single.sufficientStock
        ? 'Book matched! Review details and confirm to add to sale cart.'
        : single.stockIssue,
      match: single,
      candidates,
    };
  }

  return {
    status: 'MULTIPLE_MATCHES',
    parsed,
    message: parsed.language
      ? `Found ${candidates.length} matching editions. Please select the book to add:`
      : `Multiple editions or titles matched "${parsed.bookQuery}". Please select the correct one:`,
    match: null,
    candidates,
  };
}

module.exports = {
  parseVoiceTranscript,
  matchVoiceCommand,
  scoreBookTitleMatch,
};
