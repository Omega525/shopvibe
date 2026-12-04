import express from 'express';

const router = express.Router();

function buildLocalFallback({ role, message, context = {} }) {
  const q = String(message || '').toLowerCase();

  if (role === 'seller') {
    const {
      storeName = 'your store',
      totalSales = 0,
      commissionRate = 8,
      commissionAmount = 0,
      netEarnings = 0,
      pendingCount = 0,
      cancelledCount = 0,
      lowStockProducts = [],
      outOfStockProducts = [],
    } = context;

    if (q.includes('stock') || q.includes('low') || q.includes('inventory')) {
      const lines = [];
      if (outOfStockProducts.length) {
        lines.push(`Out of stock (${outOfStockProducts.length}): ${outOfStockProducts.join(', ')}.`);
      }
      if (lowStockProducts.length) {
        lines.push(`Low stock (< 5 units): ${lowStockProducts.join(', ')}.`);
      }
      if (!lines.length) {
        lines.push(`All active listings in ${storeName} have healthy stock levels (5+ units).`);
      }
      return lines.join(' ');
    }

    if (q.includes('earning') || q.includes('commission') || q.includes('payout') || q.includes('sales')) {
      return `For ${storeName}, non-cancelled sales are ₹${Number(totalSales).toLocaleString('en-IN')}. At a ${commissionRate}% platform fee (₹${Number(commissionAmount).toLocaleString('en-IN')}), your estimated net earnings are ₹${Number(netEarnings).toLocaleString('en-IN')}.`;
    }

    if (q.includes('order') || q.includes('pending') || q.includes('return')) {
      return `You currently have ${pendingCount} pending/processing order item(s) and ${cancelledCount} cancelled/return item(s) in ${storeName}.`;
    }

    return `${storeName} snapshot: Sales ₹${Number(totalSales).toLocaleString('en-IN')}, Net Earnings ₹${Number(netEarnings).toLocaleString('en-IN')} (${commissionRate}% fee), ${pendingCount} pending items, and ${lowStockProducts.length} low-stock products. Ask me about low stock, earnings/commission, pending orders, or product copy.`;
  }

  // Customer fallback
  const matches = Array.isArray(context.matchingProducts) ? context.matchingProducts : [];
  if (matches.length > 0) {
    const topList = matches
      .slice(0, 4)
      .map((p) => `${p.title} (₹${Number(p.finalPrice ?? p.price).toLocaleString('en-IN')})`)
      .join(', ');
    return `Here are top matches I found for you: ${topList}. Click a recommendation below to filter or add straight to your cart.`;
  }

  return 'Tell me what you are shopping for—such as a category (Grocery, Laptops & Computers, Fashion), a budget (e.g., "under 2000"), or a spec tag like #8GBRAM—and I will narrow down the catalog for you.';
}

router.post('/assistant', async (req, res) => {
  try {
    const { role = 'customer', message, context = {} } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({ message: 'Message is required' });
    }

    const fallbackReply = buildLocalFallback({ role, message, context });
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.json({ reply: fallbackReply, provider: 'local' });
    }

    const systemInstruction =
      role === 'seller'
        ? 'You are the ShopVibe Seller Copilot. Give concise, actionable advice on inventory stock, pending orders, commission/net earnings, and product listing copy/tags using INR (₹).'
        : 'You are the ShopVibe Shopping Assistant. Help customers discover products, compare prices/discounts, and filter by category or #hashtags using INR (₹). Keep answers concise and helpful.';

    const prompt = `${systemInstruction}\n\nPage Context: ${JSON.stringify(context)}\n\nUser Question: ${message}`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    if (!response.ok) {
      return res.json({ reply: fallbackReply, provider: 'fallback' });
    }

    const data = await response.json();
    const aiText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || fallbackReply;

    res.json({ reply: aiText, provider: 'gemini' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;