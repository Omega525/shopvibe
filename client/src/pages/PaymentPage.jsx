import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  X,
} from 'lucide-react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

function buildUpiUri({ upiId, merchantName, orderId, amount }) {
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

function getAppDeepLink({ upiApp, upiUri }) {
  const query = upiUri.replace(/^upi:\/\/pay\?/, '');
  switch (upiApp) {
    case 'PhonePe':
      return { deepLink: `phonepe://pay?${query}`, webFallback: 'https://www.phonepe.com/' };
    case 'GPay':
      return { deepLink: `tez://upi/pay?${query}`, webFallback: 'https://pay.google.com/' };
    case 'Paytm':
      return { deepLink: `paytmmp://pay?${query}`, webFallback: 'https://paytm.com/' };
    case 'BHIM':
      return { deepLink: `bhim://pay?${query}`, webFallback: 'https://www.bhimupi.org.in/' };
    default:
      return { deepLink: upiUri, webFallback: null };
  }
}

function launchPaymentApp({ upiApp, upiUri, openWebFallback = false }) {
  const { deepLink, webFallback } = getAppDeepLink({ upiApp, upiUri });
  try {
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    iframe.src = deepLink;
    document.body.appendChild(iframe);
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1500);
  } catch {}

  if (openWebFallback && webFallback) {
    window.open(webFallback, '_blank', 'noopener,noreferrer');
  }
}

export default function PaymentPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { cart, clearCart, totalItems, subtotal, deliveryFee, totalPayable } = useCart();

  const stateShippingAddress = location.state?.shippingAddress || '';
  const [fallbackAddress, setFallbackAddress] = useState('');

  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [upiApp, setUpiApp] = useState('PhonePe');
  const [upiId, setUpiId] = useState('');
  const [cardDetails, setCardDetails] = useState({ number: '', expiry: '', cvv: '' });
  const [placingOrder, setPlacingOrder] = useState(false);

  const [paymentModal, setPaymentModal] = useState(null);
  const [cardOtp, setCardOtp] = useState('');
  const [orderPlacedPopup, setOrderPlacedPopup] = useState(null);

  useEffect(() => {
    if (stateShippingAddress) {
      setFallbackAddress(stateShippingAddress);
      return;
    }
    if (!user) return;
    try {
      const raw = localStorage.getItem(`shopvibe_addr_${user.id || user.email}`);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list) && list.length > 0) {
        const def = list.find((a) => a.isDefault) || list[0];
        setFallbackAddress(
          `${def.fullName}${def.phone ? ` (${def.phone})` : ''}, ${def.formattedFull}`
        );
      }
    } catch {}
  }, [user, stateShippingAddress]);

  const effectiveAddress = stateShippingAddress || fallbackAddress;

  const completeSuccessfulPayment = ({ orderId, amount, summary }) => {
    setPaymentModal(null);
    setCardOtp('');
    setOrderPlacedPopup({
      orderId,
      amount,
      summary,
    });
  };

  const handleConfirmPayment = async (e) => {
    e.preventDefault();

    if (!user) {
      navigate('/auth?role=customer&mode=login&redirect=/payment');
      return;
    }

    if (cart.length === 0) {
      alert('Your cart is empty.');
      navigate('/');
      return;
    }

    if (!effectiveAddress.trim()) {
      alert('Please enter or select a shipping address on your cart page first.');
      navigate('/cart');
      return;
    }

    if (paymentMethod === 'debit_card' || paymentMethod === 'credit_card') {
      const cleanCard = cardDetails.number.replace(/\D/g, '');
      if (cleanCard.length < 12 || !cardDetails.expiry.trim() || cardDetails.cvv.trim().length < 3) {
        return alert('Please enter valid card number, expiry, and CVV.');
      }
    }

    const paymentSummary =
      paymentMethod === 'upi'
        ? `UPI (${upiApp}${upiId.trim() ? ` - ${upiId.trim()}` : ''})`
        : paymentMethod === 'cod'
        ? 'Cash on Delivery'
        : paymentMethod === 'debit_card'
        ? `Debit Card ending ${cardDetails.number.replace(/\D/g, '').slice(-4) || 'XXXX'}`
        : `Credit Card ending ${cardDetails.number.replace(/\D/g, '').slice(-4) || 'XXXX'}`;

    const sellerObj = cart[0]?.seller || {};
    let localSellerPay = {};
    try {
      const key = `shopvibe_seller_payment_${sellerObj._id || sellerObj.email || ''}`;
      localSellerPay = JSON.parse(localStorage.getItem(key) || '{}');
    } catch {}

    const resolvedSellerUpi =
      upiId.trim() || sellerObj.upiId || localSellerPay.upiId || 'shopvibe@ybl';
    const resolvedSellerQr = sellerObj.paymentQrUrl || localSellerPay.qrCodeUrl || '';
    const resolvedSellerName = sellerObj.storeName || sellerObj.name || 'ShopVibe Seller';
    const resolvedSellerWhatsapp =
      sellerObj.whatsappNumber || sellerObj.phone || localSellerPay.whatsappNumber || '';

    setPlacingOrder(true);
    try {
      const { data } = await API.post('/customer/orders', {
        items: cart.map(({ productId, quantity }) => ({ productId, quantity })),
        shippingAddress: effectiveAddress.trim(),
        paymentMethod,
        paymentProvider: paymentMethod === 'upi' ? upiApp : paymentMethod,
        paymentSummary,
        sellerNotificationOverrides: {
          whatsappNumber: resolvedSellerWhatsapp,
          email: sellerObj.email || '',
        },
      });

      const orderId = data?._id || `ORD_${Date.now()}`;
      const upiUri = buildUpiUri({
        upiId: resolvedSellerUpi,
        merchantName: resolvedSellerName,
        orderId,
        amount: totalPayable,
      });

      clearCart();
      setUpiId('');
      setCardDetails({ number: '', expiry: '', cvv: '' });

      if (paymentMethod === 'upi') {
        launchPaymentApp({ upiApp, upiUri, openWebFallback: false });
        setPaymentModal({
          orderId,
          amount: totalPayable,
          paymentMethod: 'upi',
          upiApp,
          upiUri,
          sellerName: resolvedSellerName,
          sellerUpiId: resolvedSellerUpi,
          sellerQrUrl: resolvedSellerQr,
          summary: paymentSummary,
        });
      } else if (paymentMethod === 'debit_card' || paymentMethod === 'credit_card') {
        setPaymentModal({
          orderId,
          amount: totalPayable,
          paymentMethod,
          sellerName: resolvedSellerName,
          cardLast4: cardDetails.number.replace(/\D/g, '').slice(-4) || 'XXXX',
          summary: paymentSummary,
        });
      } else {
        // Cash on Delivery goes directly to the pop-up message
        completeSuccessfulPayment({
          orderId,
          amount: totalPayable,
          summary: paymentSummary,
        });
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Payment failed');
    } finally {
      setPlacingOrder(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] shopvibe-bg py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/cart"
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-700 hover:text-vibe-purple transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Cart
          </Link>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-vibe-purple" />
            Payment Checkout
          </h1>
        </div>

        {!user ? (
          <div className="bg-white/95 rounded-2xl border border-slate-200 p-8 text-center space-y-4 max-w-lg mx-auto shadow-xs">
            <div className="w-12 h-12 rounded-full bg-vibe-purple text-white flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-extrabold text-slate-900">Login or Sign Up to Pay</h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Please sign in or create a customer account to complete your purchase.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <Link
                to="/auth?role=customer&mode=login&redirect=/payment"
                className="py-2.5 px-4 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-vibe-blue to-vibe-purple text-center"
              >
                Login
              </Link>
              <Link
                to="/auth?role=customer&mode=register&redirect=/payment"
                className="py-2.5 px-4 rounded-xl text-sm font-bold text-vibe-purple bg-purple-50 border border-purple-200 text-center"
              >
                Sign Up
              </Link>
            </div>
          </div>
        ) : cart.length === 0 && !paymentModal && !orderPlacedPopup ? (
          <div className="bg-white/95 rounded-2xl border border-slate-200 p-10 text-center space-y-4 shadow-xs">
            <h2 className="text-xl font-bold text-slate-800">No items ready for payment</h2>
            <Link
              to="/"
              className="inline-block px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-vibe-blue to-vibe-purple"
            >
              Browse Products →
            </Link>
          </div>
        ) : (
          cart.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left: Order & Delivery Summary */}
              <div className="lg:col-span-5 bg-white/95 rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
                <h2 className="text-base font-extrabold text-slate-900 border-b pb-3">
                  Order Summary ({totalItems} items)
                </h2>

                <div className="divide-y divide-slate-100 text-xs">
                  {cart.map((item) => (
                    <div key={item.cartKey} className="py-2.5 flex justify-between gap-2">
                      <span className="font-semibold text-slate-800">
                        {item.title} × {item.quantity}
                      </span>
                      <span className="font-bold text-slate-900">
                        ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                  <div className="flex justify-between text-slate-600">
                    <span>Item Total</span>
                    <span>₹{subtotal.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery Charges</span>
                    <span className={deliveryFee === 0 ? 'text-emerald-600 font-bold' : ''}>
                      {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-extrabold text-slate-900 pt-1.5 border-t border-slate-200">
                    <span>Total Payable</span>
                    <span>₹{totalPayable.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-purple-50/50 border border-purple-200/70 space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 font-extrabold text-slate-800">
                      <MapPin className="w-3.5 h-3.5 text-vibe-purple" />
                      Deliver To
                    </span>
                    <Link to="/cart" className="font-bold text-vibe-purple hover:underline">
                      Edit Address
                    </Link>
                  </div>
                  <p className="text-slate-700 leading-relaxed">
                    {effectiveAddress || 'No address set — go back to Cart to enter address.'}
                  </p>
                </div>
              </div>

              {/* Right: Payment Method Form */}
              <form
                onSubmit={handleConfirmPayment}
                className="lg:col-span-7 bg-white/95 rounded-2xl border border-slate-200 p-6 space-y-5 shadow-xs"
              >
                <div className="flex items-center gap-2 border-b pb-3">
                  <CreditCard className="w-5 h-5 text-vibe-purple" />
                  <h2 className="text-base font-extrabold text-slate-900">Choose Payment Method</h2>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  {[
                    { id: 'upi', label: 'UPI / QR' },
                    { id: 'cod', label: 'Cash on Delivery' },
                    { id: 'debit_card', label: 'Debit Card' },
                    { id: 'credit_card', label: 'Credit Card' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentMethod(opt.id)}
                      className={`p-3 rounded-xl font-bold border text-center transition cursor-pointer ${
                        paymentMethod === opt.id
                          ? 'bg-vibe-purple text-white border-vibe-purple shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-vibe-purple'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {paymentMethod === 'upi' && (
                  <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                    <p className="text-xs font-bold text-slate-700">Select UPI App</p>
                    <div className="flex flex-wrap gap-2">
                      {['PhonePe', 'GPay', 'Paytm', 'BHIM', 'Other UPI'].map((app) => (
                        <button
                          key={app}
                          type="button"
                          onClick={() => setUpiApp(app)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                            upiApp === app
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {app}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      placeholder="Your or Seller UPI ID (optional, e.g. name@ybl)"
                      className="w-full p-2.5 border border-slate-200 rounded-xl text-xs bg-white"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                    />
                  </div>
                )}

                {(paymentMethod === 'debit_card' || paymentMethod === 'credit_card') && (
                  <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                    <input
                      type="text"
                      placeholder="Card Number"
                      maxLength={19}
                      className="w-full p-2.5 border border-slate-200 rounded-xl text-xs bg-white"
                      value={cardDetails.number}
                      onChange={(e) => setCardDetails({ ...cardDetails, number: e.target.value })}
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        placeholder="MM/YY"
                        maxLength={5}
                        className="w-full p-2.5 border border-slate-200 rounded-xl text-xs bg-white"
                        value={cardDetails.expiry}
                        onChange={(e) => setCardDetails({ ...cardDetails, expiry: e.target.value })}
                      />
                      <input
                        type="password"
                        placeholder="CVV"
                        maxLength={4}
                        className="w-full p-2.5 border border-slate-200 rounded-xl text-xs bg-white"
                        value={cardDetails.cvv}
                        onChange={(e) => setCardDetails({ ...cardDetails, cvv: e.target.value })}
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={placingOrder}
                  className="w-full py-3.5 text-white font-extrabold text-sm rounded-xl bg-gradient-to-r from-vibe-blue to-vibe-purple shadow-sm hover:opacity-95 disabled:opacity-50 transition cursor-pointer"
                >
                  {placingOrder
                    ? 'Processing Order...'
                    : paymentMethod === 'cod'
                    ? `Place COD Order — ₹${totalPayable.toLocaleString('en-IN')}`
                    : `Proceed to Pay ₹${totalPayable.toLocaleString('en-IN')}`}
                </button>
              </form>
            </div>
          )
        )}

        {/* UPI QR / Card OTP Verification Modal (shows pop-up only after payment is confirmed) */}
        {paymentModal && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b pb-3">
                <div>
                  <span className="text-[11px] font-extrabold uppercase text-vibe-purple">
                    Order #{String(paymentModal.orderId).slice(-6).toUpperCase()}
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Complete Payment — ₹{paymentModal.amount.toLocaleString('en-IN')}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPaymentModal(null)}
                  className="p-1.5 rounded-full hover:bg-slate-100 text-slate-600 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {paymentModal.paymentMethod === 'upi' ? (
                <div className="space-y-3 text-center">
                  <p className="text-xs text-slate-600">
                    Scan <strong>{paymentModal.sellerName}</strong>&apos;s QR code with{' '}
                    <strong>{paymentModal.upiApp}</strong> or any UPI app:
                  </p>
                  <div className="mx-auto w-52 h-52 p-2.5 rounded-2xl border-2 border-purple-200 bg-white flex items-center justify-center">
                    <img
                      src={
                        paymentModal.sellerQrUrl ||
                        `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                          paymentModal.upiUri
                        )}`
                      }
                      alt="Seller Payment QR Code"
                      className="w-full h-full object-contain rounded-lg"
                    />
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <p className="text-slate-500">Payee UPI ID</p>
                    <p className="font-extrabold text-slate-900 select-all">
                      {paymentModal.sellerUpiId}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        launchPaymentApp({
                          upiApp: paymentModal.upiApp,
                          upiUri: paymentModal.upiUri,
                          openWebFallback: true,
                        })
                      }
                      className="py-2.5 px-3 rounded-xl text-xs font-bold border border-vibe-purple text-vibe-purple hover:bg-purple-50 cursor-pointer"
                    >
                      Open {paymentModal.upiApp}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        completeSuccessfulPayment({
                          orderId: paymentModal.orderId,
                          amount: paymentModal.amount,
                          summary: paymentModal.summary,
                        })
                      }
                      className="py-2.5 px-3 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
                    >
                      I Have Paid ✓
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600">
                    Enter 6-digit OTP for card ending in <strong>{paymentModal.cardLast4}</strong>:
                  </p>
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    className="w-full p-2.5 border border-slate-200 rounded-xl text-sm text-center tracking-widest font-bold"
                    value={cardOtp}
                    onChange={(e) => setCardOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (cardOtp.length < 4) return alert('Enter valid OTP');
                      completeSuccessfulPayment({
                        orderId: paymentModal.orderId,
                        amount: paymentModal.amount,
                        summary: paymentModal.summary,
                      });
                    }}
                    className="w-full py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-vibe-blue to-vibe-purple cursor-pointer"
                  >
                    Verify OTP &amp; Confirm Payment
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* "Your order placed" Pop-up Modal */}
        {orderPlacedPopup && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-placed-title"
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl text-center space-y-4 border border-slate-200">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div className="space-y-1">
                <h2 id="order-placed-title" className="text-xl font-extrabold text-slate-900">
                  Your order placed
                </h2>
                <p className="text-xs font-bold text-vibe-purple">
                  Order #{String(orderPlacedPopup.orderId).slice(-6).toUpperCase()}
                </p>
                <p className="text-xs text-slate-600">
                  Amount: <strong>₹{Number(orderPlacedPopup.amount || 0).toLocaleString('en-IN')}</strong>
                  {orderPlacedPopup.summary ? ` (${orderPlacedPopup.summary})` : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setOrderPlacedPopup(null);
                  navigate('/');
                }}
                className="w-full py-2.5 px-4 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-vibe-blue to-vibe-purple hover:opacity-95 transition cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}