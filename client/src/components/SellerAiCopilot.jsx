import { useState } from 'react';
import { Bot, Send, X, Wand2 } from 'lucide-react';
import API from '../api/axios';

const SELLER_PROMPTS = [
  'Which items are low or out of stock?',
  'Summarize my earnings & commission',
  'How many orders are pending?',
  'Draft a listing & #tags for my form',
];

export default function SellerAiCopilot({
  storeName,
  products = [],
  totalSales = 0,
  commissionRate = 8,
  commissionAmount = 0,
  netEarnings = 0,
  pendingCount = 0,
  cancelledCount = 0,
  currentForm,
  onApplyListingDraft,
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hi! I am your Seller Copilot. Ask me about low stock, pending orders, net payouts after commission, or drafting product descriptions and #tags.',
      draft: null,
    },
  ]);

  const buildListingDraft = () => {
    const title = currentForm?.title?.trim() || 'Premium Store Item';
    const category = currentForm?.category || 'Grocery';
    const discount = Number(currentForm?.discountPercentage || 0);
    const discountNote = discount > 0 ? ` Enjoy ${discount}% off today.` : '';
    return {
      title,
      description: `${title} in ${category} — quality-checked for reliable everyday use.${discountNote} Fast dispatch and secure packaging #1YearWarranty.`,
      hashtags: `#${category.replace(/[^a-zA-Z0-9]/g, '')} #FastDispatch #1YearWarranty`,
    };
  };

  const handleAsk = async (promptText) => {
    const trimmed = String(promptText ?? input).trim();
    if (!trimmed || sending) return;

    const wantsDraft =
      trimmed.toLowerCase().includes('draft') ||
      trimmed.toLowerCase().includes('description') ||
      trimmed.toLowerCase().includes('tag');

    const lowStockProducts = products
      .filter((p) => p.stock > 0 && p.stock < 5)
      .map((p) => `${p.title} (${p.stock})`);
    const outOfStockProducts = products
      .filter((p) => p.stock === 0)
      .map((p) => p.title);

    setMessages((prev) => [...prev, { role: 'user', text: trimmed, draft: null }]);
    if (promptText === undefined) setInput('');
    setSending(true);

    try {
      const { data } = await API.post('/ai/assistant', {
        role: 'seller',
        message: trimmed,
        context: {
          storeName,
          totalSales,
          commissionRate,
          commissionAmount,
          netEarnings,
          pendingCount,
          cancelledCount,
          productCount: products.length,
          lowStockProducts,
          outOfStockProducts,
          formCategory: currentForm?.category,
          formTitle: currentForm?.title,
        },
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply,
          draft: wantsDraft ? buildListingDraft() : null,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Store summary: Sales ₹${Number(totalSales).toLocaleString('en-IN')}, Net Earnings ₹${Number(
            netEarnings
          ).toLocaleString('en-IN')}, Pending items: ${pendingCount}, Low stock: ${
            lowStockProducts.length
          }.`,
          draft: wantsDraft ? buildListingDraft() : null,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-[#5B21B6] to-vibe-coral text-white text-xs sm:text-sm font-extrabold shadow-lg hover:opacity-95 transition cursor-pointer"
        >
          <Bot className="w-4 h-4" />
          Seller Copilot
        </button>
      ) : (
        <div className="w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[75vh]">
          <div className="px-4 py-3 bg-gradient-to-r from-[#5B21B6] to-vibe-coral text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4" />
              <div>
                <p className="text-xs font-extrabold leading-tight">Seller Operations Copilot</p>
                <p className="text-[10px] text-white/85">Stock, orders, payouts &amp; listings</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Seller Copilot"
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3 pt-2.5 flex flex-wrap gap-1.5 bg-slate-50 border-b border-slate-100 pb-2">
            {SELLER_PROMPTS.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => handleAsk(sp)}
                className="px-2 py-1 rounded-lg text-[10px] font-bold bg-white text-vibe-purple border border-purple-200 hover:bg-vibe-purple hover:text-white transition cursor-pointer"
              >
                {sp}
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
                      ? 'bg-[#5B21B6] text-white font-semibold'
                      : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  {m.text}
                </div>

                {m.draft && (
                  <div className="p-2.5 rounded-xl border border-purple-200 bg-purple-50/60 text-left space-y-1.5">
                    <p className="text-[11px] font-extrabold text-vibe-purple">
                      Suggested Form Copy
                    </p>
                    <p className="text-[11px] text-slate-700">{m.draft.description}</p>
                    <p className="text-[11px] font-bold text-slate-600">{m.draft.hashtags}</p>
                    <button
                      type="button"
                      onClick={() => onApplyListingDraft?.(m.draft)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-vibe-purple text-white text-[11px] font-bold hover:opacity-95 cursor-pointer"
                    >
                      <Wand2 className="w-3 h-3" />
                      Fill Into Product Form
                    </button>
                  </div>
                )}
              </div>
            ))}
            {sending && <p className="text-[11px] text-slate-400">Analyzing store data...</p>}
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
              placeholder="Ask about stock, payouts, or tags..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-vibe-purple"
            />
            <button
              type="submit"
              disabled={sending}
              aria-label="Send message"
              className="p-2 rounded-xl bg-[#5B21B6] text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}