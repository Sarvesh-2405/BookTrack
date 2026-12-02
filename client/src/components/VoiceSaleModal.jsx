import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mic,
  MicOff,
  X,
  CheckCircle2,
  AlertCircle,
  Send,
  RotateCcw,
  Sparkles,
  Minus,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import { salesApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, getBookCoverUrl } from '../utils/formatters';
import StockStatusBadge from './StockStatusBadge';
import BookCoverPlaceholder from './BookCoverPlaceholder';

const SPEECH_LANGUAGES = [
  { code: 'en-IN', label: 'English / Hinglish' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)' },
  { code: 'mr-IN', label: 'मराठी (Marathi)' },
];

const EXAMPLE_COMMANDS = [
  'Sell 2 Bhagavad Gita books in Hindi',
  'Add 1 English Atomic Habits',
  'Add 3 Panchatantra Stories in Hindi to cart',
];

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export default function VoiceSaleModal({ open, onClose }) {
  const navigate = useNavigate();
  const { shop } = useAuth();
  const { items: cartItems, totals, addItem } = useCart();
  const { showToast } = useToast();

  const speechSupported = Boolean(getSpeechRecognitionCtor());
  const recognitionRef = useRef(null);

  const [speechLang, setSpeechLang] = useState('en-IN');
  const [listening, setListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [commandText, setCommandText] = useState('');
  const [micError, setMicError] = useState('');

  const [parsing, setParsing] = useState(false);
  const [parseResult, setParseResult] = useState(null);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [confirmQty, setConfirmQty] = useState(1);

  const buildCartQuantityMap = useCallback(() => {
    const map = {};
    for (const item of cartItems) {
      map[item.variantId] = item.quantity;
    }
    return map;
  }, [cartItems]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
      recognitionRef.current = null;
    }
    setListening(false);
    setInterimTranscript('');
  }, []);

  const analyzeTranscript = useCallback(
    async (text) => {
      const cleaned = String(text || '').trim();
      if (!cleaned) return;

      setParsing(true);
      setParseResult(null);
      setSelectedCandidate(null);
      try {
        const res = await salesApi.parseVoiceCommand({
          transcript: cleaned,
          cartQuantities: buildCartQuantityMap(),
        });
        setParseResult(res);

        if (res.match) {
          setSelectedCandidate(res.match);
          setConfirmQty(res.match.requestedQuantity || 1);
        }
      } catch (err) {
        showToast(err.message || 'Failed to understand voice command.', 'error');
      } finally {
        setParsing(false);
      }
    },
    [buildCartQuantityMap, showToast]
  );

  const startListening = useCallback((langOverride) => {
    const SpeechRecognition = getSpeechRecognitionCtor();
    if (!SpeechRecognition) {
      setMicError('Voice recognition is not supported in this browser. Type your command below.');
      return;
    }

    stopListening();
    setMicError('');
    setParseResult(null);
    setSelectedCandidate(null);
    setInterimTranscript('');

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = typeof langOverride === 'string' ? langOverride : speechLang;
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setListening(true);
      };

      recognition.onresult = (event) => {
        let finalText = '';
        let interimText = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const chunk = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalText += chunk;
          } else {
            interimText += chunk;
          }
        }

        if (interimText) {
          setInterimTranscript(interimText.trim());
        }

        if (finalText.trim()) {
          const fullText = finalText.trim();
          setCommandText(fullText);
          setInterimTranscript('');
          setListening(false);
          analyzeTranscript(fullText);
        }
      };

      recognition.onerror = (event) => {
        setListening(false);
        setInterimTranscript('');
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicError(
            'Microphone permission denied. Please allow mic access or type your command below.'
          );
        } else if (event.error === 'no-speech') {
          setMicError('No speech detected. Tap the microphone to try again or type your command.');
        } else if (event.error !== 'aborted') {
          setMicError('Speech recognition interrupted. You can try again or type below.');
        }
      };

      recognition.onend = () => {
        setListening(false);
        setInterimTranscript('');
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      setMicError('Could not start microphone. Type your command below instead.');
    }
  }, [speechLang, stopListening, analyzeTranscript]);

  useEffect(() => {
    if (!open) {
      stopListening();
      return;
    }
    setCommandText('');
    setInterimTranscript('');
    setMicError('');
    setParseResult(null);
    setSelectedCandidate(null);
    setConfirmQty(1);

    if (speechSupported) {
      startListening();
    }

    return () => {
      stopListening();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const handleManualSubmit = (e) => {
    e.preventDefault();
    stopListening();
    analyzeTranscript(commandText);
  };

  const handleSelectCandidate = (candidate) => {
    setSelectedCandidate(candidate);
    setConfirmQty(candidate.requestedQuantity || 1);
  };

  const handleConfirmAddToCart = (keepOpenForNext = false) => {
    if (!selectedCandidate) return;

    if (selectedCandidate.stockQuantity <= 0) {
      showToast(
        `"${selectedCandidate.title}" (${selectedCandidate.language}) is out of stock.`,
        'error'
      );
      return;
    }

    if (confirmQty > selectedCandidate.effectiveAvailable) {
      showToast(
        `Cannot add ${confirmQty}. Only ${selectedCandidate.effectiveAvailable} more copies available.`,
        'error'
      );
      return;
    }

    // Add to existing CartContext — never deducts stock or completes sale automatically
    addItem(
      {
        id: selectedCandidate.bookId,
        title: selectedCandidate.title,
        author: selectedCandidate.author,
        coverImage: selectedCandidate.coverImage,
      },
      {
        id: selectedCandidate.variantId,
        language: selectedCandidate.language,
        edition: selectedCandidate.edition,
        sellingPrice: selectedCandidate.sellingPrice,
        stockQuantity: selectedCandidate.stockQuantity,
      },
      confirmQty
    );

    if (keepOpenForNext) {
      setCommandText('');
      setParseResult(null);
      setSelectedCandidate(null);
      setConfirmQty(1);
      if (speechSupported) {
        startListening();
      }
      return;
    }

    onClose();
  };

  const currency = shop?.currency || 'INR';
  const liveDisplayText = interimTranscript || commandText;
  const effectiveExceedsStock =
    selectedCandidate &&
    (selectedCandidate.stockQuantity <= 0 || confirmQty > selectedCandidate.effectiveAvailable);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[1px] p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-surface-border max-h-[92vh] flex flex-col animate-fade-up overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-surface-border flex items-center justify-between bg-forest-900 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-saffron-400 text-forest-950 flex items-center justify-center">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight">Voice Book Billing</h2>
              <p className="text-[11px] text-forest-200">
                Speak to add books to cart · Always confirms before adding
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopListening();
              onClose();
            }}
            className="p-1.5 rounded-xl text-forest-200 hover:bg-white/10 hover:text-white transition"
            aria-label="Close voice assistant"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Speech Recognition Controls */}
          <div className="bg-cream-50 border border-cream-200 rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-charcoal-muted">
                Speech Language
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SPEECH_LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      setSpeechLang(lang.code);
                      if (listening) {
                        startListening(lang.code);
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      speechLang === lang.code
                        ? 'bg-forest-800 text-white border-forest-800'
                        : 'bg-white text-charcoal border-surface-border hover:bg-cream-100'
                    }`}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            </div>

            {speechSupported ? (
              <div className="flex flex-col items-center text-center py-2">
                <div className="relative flex items-center justify-center">
                  {listening && (
                    <>
                      <span className="absolute w-20 h-20 rounded-full bg-saffron-400/30 animate-ping" />
                      <span className="absolute w-16 h-16 rounded-full bg-forest-500/20 animate-pulse" />
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => (listening ? stopListening() : startListening())}
                    className={`relative z-10 w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition active:scale-95 ${
                      listening
                        ? 'bg-red-600 hover:bg-red-700 text-white'
                        : 'bg-forest-800 hover:bg-forest-900 text-saffron-300'
                    }`}
                    aria-label={listening ? 'Stop listening' : 'Start listening'}
                  >
                    {listening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
                  </button>
                </div>

                <p className="text-xs font-semibold text-charcoal mt-3">
                  {listening
                    ? 'Listening... Speak book name, quantity & language'
                    : parsing
                    ? 'Searching your stall inventory...'
                    : 'Tap microphone to speak a command'}
                </p>
                <p className="text-[11px] text-charcoal-muted mt-0.5">
                  Say e.g. &ldquo;2 Bhagavad Gita Hindi&rdquo;
                </p>

                {listening && (
                  <button
                    type="button"
                    onClick={stopListening}
                    className="mt-2 px-3 py-1 rounded-lg bg-white border border-surface-border text-xs font-semibold text-charcoal hover:bg-gray-50"
                  >
                    Cancel Listening
                  </button>
                )}

                {liveDisplayText && (
                  <div className="mt-3 w-full px-3.5 py-2.5 rounded-xl bg-white border border-forest-200 text-left">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-forest-700">
                      {interimTranscript ? 'Live Transcription' : 'Recognized Speech'}
                    </span>
                    <p className="text-sm font-semibold text-charcoal mt-0.5">
                      &ldquo;{liveDisplayText}&rdquo;
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-saffron-50 border border-saffron-200 text-xs text-saffron-800">
                Browser speech recognition is unavailable here. Type your command below to match
                books from your inventory.
              </div>
            )}

            {micError && (
              <div className="mt-2.5 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{micError}</span>
              </div>
            )}
          </div>

          {/* Manual Text Input (always available as fallback or quick edit) */}
          <form onSubmit={handleManualSubmit} className="space-y-2">
            <label className="block text-xs font-semibold text-charcoal">
              {speechSupported ? 'Or type / edit command manually' : 'Enter sale command'}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={commandText}
                onChange={(e) => setCommandText(e.target.value)}
                placeholder='e.g. "Sell 2 Bhagavad Gita books in Hindi"'
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:outline-none focus:border-forest-600"
              />
              <button
                type="submit"
                disabled={parsing || !commandText.trim()}
                className="px-4 py-2.5 rounded-xl bg-forest-800 hover:bg-forest-900 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                Find
              </button>
            </div>

            {!parseResult && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {EXAMPLE_COMMANDS.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      setCommandText(ex);
                      analyzeTranscript(ex);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-surface-border text-[11px] text-charcoal-muted hover:border-forest-400 hover:text-forest-800 transition"
                  >
                    <Sparkles className="w-3 h-3 text-saffron-500" />
                    {ex}
                  </button>
                ))}
              </div>
            )}
          </form>

          {/* Parse Result: Error / Not Found */}
          {parseResult &&
            !selectedCandidate &&
            (parseResult.status === 'NOT_FOUND' || parseResult.status === 'INVALID_COMMAND') && (
              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-2">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-red-900">No Matching Book Found</p>
                    <p className="text-xs text-red-700 mt-0.5">{parseResult.message}</p>
                  </div>
                </div>
                {speechSupported && (
                  <button
                    type="button"
                    onClick={startListening}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Try Speaking Again
                  </button>
                )}
              </div>
            )}

          {/* Multiple Matches or Missing Requested Language */}
          {parseResult &&
            !selectedCandidate &&
            (parseResult.status === 'MULTIPLE_MATCHES' ||
              parseResult.status === 'LANGUAGE_UNAVAILABLE') && (
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-charcoal">{parseResult.message}</p>
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {parseResult.candidates.map((cand) => (
                    <button
                      key={cand.variantId}
                      type="button"
                      onClick={() => handleSelectCandidate(cand)}
                      className="w-full text-left p-3 rounded-2xl border border-surface-border bg-white hover:border-forest-500 hover:bg-cream-50 transition flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-charcoal truncate">{cand.title}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="px-2 py-0.5 rounded-md bg-forest-800 text-white text-[11px] font-semibold">
                            {cand.language}
                          </span>
                          <StockStatusBadge
                            stockQuantity={cand.stockQuantity}
                            lowStockThreshold={cand.lowStockThreshold}
                            compact
                          />
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-sm font-extrabold text-forest-800">
                          {formatCurrency(cand.sellingPrice, currency)}
                        </span>
                        <span className="block text-[11px] font-semibold text-forest-700">
                          Select →
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

          {/* Confirmation Card */}
          {selectedCandidate && (
            <div className="rounded-2xl border-2 border-forest-700 bg-cream-50/70 p-4 space-y-3.5 animate-fade-up">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-forest-800">
                  Confirm Book Details
                </span>
                {parseResult?.candidates?.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSelectedCandidate(null)}
                    className="text-xs font-semibold text-forest-700 hover:underline"
                  >
                    Choose another
                  </button>
                )}
              </div>

              <div className="flex items-start gap-3">
                <div className="w-14 h-20 rounded-xl overflow-hidden bg-white border border-cream-200 shrink-0">
                  {getBookCoverUrl(selectedCandidate.coverImage) ? (
                    <img
                      src={getBookCoverUrl(selectedCandidate.coverImage)}
                      alt={selectedCandidate.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <BookCoverPlaceholder
                      title={selectedCandidate.title}
                      language={selectedCandidate.language}
                    />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-bold text-charcoal leading-snug">
                    {selectedCandidate.title}
                  </h3>
                  {selectedCandidate.author && (
                    <p className="text-xs text-charcoal-muted truncate">
                      {selectedCandidate.author}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    <span className="px-2 py-0.5 rounded-lg bg-forest-800 text-white text-xs font-bold">
                      {selectedCandidate.language}
                    </span>
                    <StockStatusBadge
                      stockQuantity={selectedCandidate.stockQuantity}
                      lowStockThreshold={selectedCandidate.lowStockThreshold}
                    />
                  </div>
                  {selectedCandidate.inCartQuantity > 0 && (
                    <p className="text-[11px] font-semibold text-saffron-700 mt-1">
                      Already {selectedCandidate.inCartQuantity} in cart · will add +{confirmQty}{' '}
                      more
                    </p>
                  )}
                </div>
              </div>

              {effectiveExceedsStock && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {selectedCandidate.stockQuantity <= 0
                      ? `"${selectedCandidate.title}" (${selectedCandidate.language}) is out of stock.`
                      : `Requested ${confirmQty} exceeds available remaining stock (${selectedCandidate.effectiveAvailable}).`}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-cream-200">
                <div>
                  <span className="block text-[11px] text-charcoal-muted">Quantity</span>
                  <div className="mt-1 inline-flex items-center bg-white border border-surface-border rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setConfirmQty((q) => Math.max(1, q - 1))}
                      className="px-2.5 py-1.5 hover:bg-gray-50 text-charcoal"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 text-sm font-bold text-charcoal">{confirmQty}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmQty((q) =>
                          Math.min(Math.max(1, selectedCandidate.effectiveAvailable), q + 1)
                        )
                      }
                      disabled={confirmQty >= selectedCandidate.effectiveAvailable}
                      className="px-2.5 py-1.5 hover:bg-gray-50 text-charcoal disabled:opacity-40"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="text-right">
                  <span className="block text-[11px] text-charcoal-muted">
                    {formatCurrency(selectedCandidate.sellingPrice, currency)} × {confirmQty}
                  </span>
                  <span className="text-xl font-extrabold text-forest-900">
                    {formatCurrency(selectedCandidate.sellingPrice * confirmQty, currency)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setParseResult(null);
                    setSelectedCandidate(null);
                    if (speechSupported) startListening();
                  }}
                  className="px-3 py-2.5 rounded-xl border border-surface-border bg-white text-xs font-semibold text-charcoal hover:bg-gray-50"
                >
                  Retry
                </button>
                <button
                  type="button"
                  disabled={effectiveExceedsStock}
                  onClick={() => handleConfirmAddToCart(true)}
                  className="px-3.5 py-2.5 rounded-xl bg-saffron-100 hover:bg-saffron-200 text-forest-950 border border-saffron-300 text-xs font-bold disabled:opacity-50 transition"
                >
                  + Add Another
                </button>
                <button
                  type="button"
                  disabled={effectiveExceedsStock}
                  onClick={() => handleConfirmAddToCart(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-forest-800 hover:bg-forest-900 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 transition"
                >
                  <CheckCircle2 className="w-4 h-4 text-saffron-300" />
                  Confirm &amp; Add
                </button>
              </div>
            </div>
          )}

          {totals.totalItems > 0 && (
            <div className="pt-2 border-t border-surface-border flex items-center justify-between gap-3">
              <div className="text-xs text-charcoal-muted">
                <span className="font-bold text-charcoal">{totals.totalItems}</span> in cart ·{' '}
                <span className="font-bold text-forest-800">
                  {formatCurrency(totals.finalAmount, currency)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopListening();
                  onClose();
                  navigate('/quick-sale');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold hover:bg-forest-900"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-saffron-300" />
                Go to Sale →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
