export function buildUpiUri({ upiId, merchantName, orderId, amount }) {
  const params = new URLSearchParams({
    pa: upiId || 'shopvibe@ybl',
    pn: merchantName || 'ShopVibe Store',
    tr: String(orderId),
    tn: `ShopVibe Order ${String(orderId).slice(-6)}`,
    am: String(Number(amount || 0)),
    cu: 'INR',
  });
  return `upi://pay?${params.toString()}`;
}

export function getAppDeepLink({ upiApp, upiUri }) {
  const query = upiUri.replace(/^upi:\/\/pay\?/, '');
  switch (upiApp) {
    case 'PhonePe':
      return {
        deepLink: `phonepe://pay?${query}`,
        webFallback: 'https://www.phonepe.com/',
      };
    case 'GPay':
      return {
        deepLink: `tez://upi/pay?${query}`,
        webFallback: 'https://pay.google.com/',
      };
    case 'Paytm':
      return {
        deepLink: `paytmmp://pay?${query}`,
        webFallback: 'https://paytm.com/',
      };
    case 'BHIM':
      return {
        deepLink: `bhim://pay?${query}`,
        webFallback: 'https://www.bhimupi.org.in/',
      };
    default:
      return {
        deepLink: upiUri,
        webFallback: null,
      };
  }
}

export function launchPaymentApp({ upiApp, upiUri, openWebFallback = false }) {
  const { deepLink, webFallback } = getAppDeepLink({ upiApp, upiUri });

  // Attempt native app deep link
  try {
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    iframe.src = deepLink;
    document.body.appendChild(iframe);
    setTimeout(() => {
      document.body.removeChild(iframe);
    }, 1500);
  } catch {
    // Ignore desktop protocol errors; QR modal remains open on screen
  }

  if (openWebFallback && webFallback) {
    window.open(webFallback, '_blank', 'noopener,noreferrer');
  }
}
