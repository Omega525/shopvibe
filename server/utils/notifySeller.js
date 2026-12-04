import nodemailer from 'nodemailer';

function createMailTransporter() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return null;
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT || 587) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

async function sendEmailNotification({ to, subject, text, html }) {
  const transporter = createMailTransporter();
  if (!transporter) {
    console.log('[Email skipped — SMTP env not set]', { to, subject, text });
    return;
  }

  await transporter.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
    html,
  });
}

async function sendWhatsAppNotification({ toPhone, message }) {
  const cleanPhone = String(toPhone || '').replace(/[^\d]/g, '');
  if (!cleanPhone) {
    console.log('[WhatsApp skipped — no seller phone/WhatsApp number]', { message });
    return;
  }

  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token || !phoneNumberId) {
    console.log('[WhatsApp simulated — WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID not set]', {
      to: cleanPhone,
      message,
    });
    return;
  }

  const response = await fetch(
    `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'text',
        text: { preview_url: false, body: message },
      }),
    }
  );

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`WhatsApp API error (${response.status}): ${errBody}`);
  }
}

export async function notifySellersOfOrder({ order, sellersById, buyerName }) {
  const itemsBySeller = new Map();

  for (const item of order.items || []) {
    const sellerId = item.seller?.toString();
    if (!sellerId) continue;
    if (!itemsBySeller.has(sellerId)) {
      itemsBySeller.set(sellerId, []);
    }
    itemsBySeller.get(sellerId).push(item);
  }

  const orderShortId = String(order._id).slice(-6).toUpperCase();

  for (const [sellerId, items] of itemsBySeller.entries()) {
    const seller = sellersById.get(sellerId);
    if (!seller) continue;

    const sellerSubtotal = items.reduce(
      (sum, i) => sum + Number(i.price || 0) * Number(i.quantity || 1),
      0
    );
    const linesText = items
      .map(
        (i) =>
          `- ${i.title} x${i.quantity} (₹${(i.price * i.quantity).toLocaleString('en-IN')})`
      )
      .join('\n');

    const subject = `New ShopVibe Order #${orderShortId} — ₹${sellerSubtotal.toLocaleString('en-IN')}`;
    const text = [
      `Hello ${seller.storeName || seller.name},`,
      ``,
      `You received a new order (#${orderShortId}) from ${buyerName || 'a customer'}.`,
      `Items:`,
      linesText,
      ``,
      `Item Total: ₹${sellerSubtotal.toLocaleString('en-IN')}`,
      `Shipping Address: ${order.shippingAddress}`,
    ].join('\n');

    const html = `
      <div style="font-family: sans-serif; line-height: 1.5;">
        <h2>New ShopVibe Order #${orderShortId}</h2>
        <p>Hello <strong>${seller.storeName || seller.name}</strong>,</p>
        <p>You received a new order from <strong>${buyerName || 'a customer'}</strong>.</p>
        <ul>
          ${items
            .map(
              (i) =>
                `<li><strong>${i.title}</strong> × ${i.quantity} — ₹${(
                  i.price * i.quantity
                ).toLocaleString('en-IN')}</li>`
            )
            .join('')}
        </ul>
        <p><strong>Item Total:</strong> ₹${sellerSubtotal.toLocaleString('en-IN')}</p>
        <p><strong>Shipping Address:</strong> ${order.shippingAddress}</p>
      </div>
    `;

    const whatsappNumber = seller.whatsappNumber || seller.phone;

    await Promise.allSettled([
      seller.email ? sendEmailNotification({ to: seller.email, subject, text, html }) : Promise.resolve(),
      whatsappNumber
        ? sendWhatsAppNotification({ toPhone: whatsappNumber, message: text })
        : Promise.resolve(),
    ]);
  }
}