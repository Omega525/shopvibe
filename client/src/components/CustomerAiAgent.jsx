import { useState } from 'react';
import { Sparkles, Send, X, ShoppingCart, Eye } from 'lucide-react';
import API from '../api/axios';
import { getFinalProductPrice } from '../context/CartContext';

const QUICK_PROMPTS = [
  'Show discounted deals',
  'Laptops under ₹30,000',
  'Organic grocery items',
  'Help me pick a gift',
];

export default function CustomerAiAgent({
  products = [],
  selectedCategory,
  searchQuery,
  onApplySearch,
  onSelectCategory,
  onAddToCart,
  onOpenDetails,
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hi! I am your ShopVibe Shopping Agent. Ask me for deals, budgets (like "under 1000"), categories, or #specs.',
      suggestions: [],
    },
  ]);

  const findProductMatches = (queryText) => {
    const q = queryText.toLowerCase();
    const underMatch = q.match(/(?:under|below|less than)\s*₹?\s*([\d,]+)/);
    const maxPrice = underMatch ? Number(underMatch[1].replace(/,/g, '')) : Infinity;

    const words = q
      .replace(/[#]/g, '')
      .split(/\W+/)
      .filter((w) => w.length > 2 && !['show', 'find', 'under', 'below', 'with', 'for', 'the'].includes(w));

    return products
      .map((p) => ({ product: p, finalPrice: getFinalProductPrice(p) }))
      .filter(({ product, finalPrice }) => {
        if (finalPrice > maxPrice) return false;
        if (!words.length) return Number(product.discountPercentage || 0) > 0;
        const hay = `${product.title} ${product.category} ${product.description} ${(
          product.hashtags || []
        ).join(' ')}`.toLowerCase();
        return words.some((w) => hay.includes(w));
      })
      .slice(0, 3);
  };

  const handleAsk = async (promptText) => {
    const trimmed = String(promptText ?? input).trim();
    if (!trimmed || sending) return;

    const matches = findProductMatches(trimmed);
    setMessages((prev) => [...prev, { role: 'user', text: trimmed, suggestions: [] }]);
    if (promptText === undefined) setInput('');
    setSending(true);

    try {
      const { data } = await API.post('/ai/assistant', {
        role: 'customer',
        message: trimmed,
        context: {
          selectedCategory,
          searchQuery,
          totalCatalogCount: products.length,
          matchingProducts: matches.map(({ product, finalPrice }) => ({
            _id: product._id,
            title: product.title,
            category: product.category,
            price: product.price,
            finalPrice,
            discountPercentage: product.discountPercentage || 0,
            stock: product.stock,
          })),
        },
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply,
          suggestions: matches,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            matches.length > 0
              ? `Here are ${matches.length} items that match "${trimmed}":`
              : 'I could not reach the assistant right now, but you can use the search bar and category pills above.',
          suggestions: matches,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 left-5 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-vibe-blue to-vibe-purple text-white text-xs sm:text-sm font-extrabold shadow-lg hover:opacity-95 transition cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          Shopper AI
        </button>
      ) : (
        <div className="w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[75vh]">
          <div className="px-4 py-3 bg-gradient-to-r from-vibe-blue to-vibe-purple text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <div>
                <p className="text-xs font-extrabold leading-tight">Shopper AI Assistant</p>
                <p className="text-[10px] text-white/80">Deals, specs &amp; product finder</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Shopper AI"
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3 pt-2.5 flex flex-wrap gap-1.5 bg-slate-50 border-b border-slate-100 pb-2">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => handleAsk(qp)}
                className="px-2 py-1 rounded-lg text-[10px] font-bold bg-white text-vibe-purple border border-purple-200 hover:bg-vibe-purple hover:text-white transition cursor-pointer"
              >
                {qp}
              </button>
            ))}
          </div>

          <div className="p-3.5 space-y-3 overflow-y-auto flex-1 text-xs">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`space-y-2 ${m.role === 'user' ? 'text-right' : 'text-left'}`}
              >
                <div
                  className={`inline-block px-3 py-2 rounded-2xl max-w-[90%] leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-vibe-purple text-white font-semibold'
                      : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  {m.text}
                </div>

                {m.suggestions?.length > 0 && (
                  <div className="space-y-1.5 text-left">
                    {m.suggestions.map(({ product, finalPrice }) => (
                      <div
                        key={product._id}
                        className="p-2 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{product.title}</p>
                          <p className="text-[11px] font-extrabold text-vibe-blue">
                            ₹{finalPrice.toLocaleString('en-IN')}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onOpenDetails?.(product, 0)}
                            aria-label={`View ${product.title}`}
                            className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={product.stock === 0}
                            onClick={() => onAddToCart?.(product, product.sizes?.[0] || '')}
                            aria-label={`Add ${product.title} to cart`}
                            className="p-1.5 rounded-lg bg-vibe-blue text-white hover:bg-blue-700 disabled:bg-slate-300 cursor-pointer"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {sending && <p className="text-[11px] text-slate-400">Thinking...</p>}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
            className="p-2.5 border-t border-slate-100 flex items-center gap-2 bg-white"
          >
            <input
              type="text"
              placeholder="Ask about products or budget..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-vibe-purple"
            />
            <button
              type="submit"
              disabled={sending}
              aria-label="Send message"
              className="p-2 rounded-xl bg-vibe-purple text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}