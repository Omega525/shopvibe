import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  MapPin,
  LocateFixed,
  Loader2,
  Phone,
  User,
  CreditCard,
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

export default function CartPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    cart,
    updateCartQuantity,
    removeCartItem,
    clearCart,
    totalItems,
    subtotal,
    deliveryFee,
    totalPayable,
  } = useCart();

  const [guestInfo, setGuestInfo] = useState({ name: '', email: '' });
  const [shippingForm, setShippingForm] = useState({
    recipientName: '',
    phone: '',
    pincode: '',
    taluk: '',
    district: '',
    state: '',
    street: '',
  });
  const [fetchingPin, setFetchingPin] = useState(false);
  const [pinStatus, setPinStatus] = useState('');
  const [locatingGps, setLocatingGps] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);

  const [paymentStepOpen, setPaymentStepOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [upiApp, setUpiApp] = useState('PhonePe');
  const [upiId, setUpiId] = useState('');
  const [cardDetails, setCardDetails] = useState({ number: '', expiry: '', cvv: '' });

  const [paymentModal, setPaymentModal] = useState(null);
  const [cardOtp, setCardOtp] = useState('');

  useEffect(() => {
    if (user) {
      setShippingForm((prev) => ({
        ...prev,
        recipientName: prev.recipientName || user.name || '',
      }));
    }
  }, [user]);

  const handlePincodeChange = async (rawValue) => {
    const cleanPin = rawValue.replace(/\D/g, '').slice(0, 6);
    setShippingForm((prev) => ({ ...prev, pincode: cleanPin }));
    setPinStatus('');

    if (cleanPin.length !== 6) return;

    setFetchingPin(true);
    try {
      const res = await fetch(`https://api.postalpincode.in/pincode/${cleanPin}`);
      const data = await res.json();
      const entry = Array.isArray(data) ? data[0] : null;
      const offices = entry?.PostOffice || [];

      if (entry?.Status === 'Success' && offices.length > 0) {
        const firstOffice = offices[0];
        const detectedTaluk =
          firstOffice.Block && firstOffice.Block !== 'NA'
            ? firstOffice.Block
            : firstOffice.Name || '';
        setShippingForm((prev) => ({
          ...prev,
          taluk: detectedTaluk || prev.taluk,
          district: firstOffice.District || prev.district,
          state: firstOffice.State || prev.state,
        }));
        setPinStatus(`Fetched from PIN ${cleanPin}`);
      } else {
        setPinStatus('PIN not found — type Taluk, District & State manually');
      }
    } catch {
      setPinStatus('Could not fetch PIN details — type manually');
    } finally {
      setFetchingPin(false);
    }
  };

  const handleUseGpsLocation = () => {
    if (!navigator.geolocation) {
      alert('GPS location is not supported by your browser.');
      return;
    }

    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`
          );
          const data = await res.json();
          const addr = data.address || {};

          const streetParts = [addr.house_number, addr.road, addr.neighbourhood]
            .filter(Boolean)
            .join(', ');
          const detectedTaluk =
            addr.suburb || addr.taluk || addr.village || addr.town || addr.city_district || '';
          const detectedDistrict =
            addr.state_district || addr.county || addr.city || addr.town || '';
          const detectedState = addr.state || '';
          const detectedPin = (addr.postcode || '').replace(/\D/g, '').slice(0, 6);

          setShippingForm((prev) => ({
            ...prev,
            street: streetParts || prev.street,
            taluk: detectedTaluk || prev.taluk,
            district: detectedDistrict || prev.district,
            state: detectedState || prev.state,
            pincode: detectedPin || prev.pincode,
          }));

          if (detectedPin.length === 6) {
            await handlePincodeChange(detectedPin);
          }
        } catch {
          alert('Unable to fetch GPS address details. Please type manually.');
        } finally {
          setLocatingGps(false);
        }
      },
      () => {
        setLocatingGps(false);
        alert('Location permission denied or unavailable. Please type manually.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const validateForm = () => {
    const { recipientName, phone, pincode, taluk, district, state, street } = shippingForm;
    if (
      !recipientName.trim() ||
      !phone.trim() ||
      !pincode.trim() ||
      !taluk.trim() ||
      !district.trim() ||
      !state.trim() ||
      !street.trim()
    ) {
      alert('Please fill in Name, Number, PIN Code, Taluk, District, State, and Street.');
      return false;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      alert('Please enter a valid 10-digit mobile number.');
      return false;
    }
    if (pincode.replace(/\D/g, '').length !== 6) {
      alert('Please enter a valid 6-digit PIN code.');
      return false;
    }
    if (!user && (!guestInfo.name || !guestInfo.email)) {
      alert('Please enter your name and email for order receipt.');
      return false;
    }
    return true;
  };

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    if (!paymentStepOpen) {
      setPaymentStepOpen(true);
      return;
    }

    if (paymentMethod === 'debit_card' || paymentMethod === 'credit_card') {
      const cleanCard = cardDetails.number.replace(/\D/g, '');
      if (cleanCard.length < 12 || !cardDetails.expiry.trim() || cardDetails.cvv.trim().length < 3) {
        return alert('Please enter valid card number, expiry, and CVV.');
      }
    }

    const { recipientName, phone, pincode, taluk, district, state, street } = shippingForm;
    const formattedShippingAddress = `${recipientName.trim()} (${phone.trim()}), ${street.trim()}, Taluk: ${taluk.trim()}, District: ${district.trim()}, ${state.trim()} - ${pincode.trim()}`;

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
        shippingAddress: formattedShippingAddress,
        paymentMethod,
        paymentProvider: paymentMethod === 'upi' ? upiApp : paymentMethod,
        paymentSummary,
        guestInfo: user ? undefined : guestInfo,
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
      setPaymentStepOpen(false);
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
        });
      } else if (paymentMethod === 'debit_card' || paymentMethod === 'credit_card') {
        setPaymentModal({
          orderId,
          amount: totalPayable,
          paymentMethod,
          sellerName: resolvedSellerName,
          cardLast4: cardDetails.number.replace(/\D/g, '').slice(-4) || 'XXXX',
        });
      } else {
        alert('Order placed successfully with Cash on Delivery! Seller notified via Email & WhatsApp.');
        navigate('/');
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Checkout failed');
    } finally {
      setPlacingOrder(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] shopvibe-bg py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-700 hover:text-vibe-purple transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Continue Shopping
          </Link>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <ShoppingCart className="w-6 h-6 text-vibe-purple" />
            Your Cart ({totalItems})
          </h1>
        </div>

        {cart.length === 0 && !paymentModal ? (
          <div className="bg-white/95 rounded-2xl border border-slate-200 p-12 text-center space-y-4 shadow-xs">
            <h2 className="text-xl font-bold text-slate-800">Your cart is currently empty</h2>
            <p className="text-sm text-slate-500">
              Browse products on the catalog page and click Add to put items in your cart.
            </p>
            <Link
              to="/"
              className="inline-block px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-vibe-blue to-vibe-purple"
            >
              Explore Products →
            </Link>
          </div>
        ) : (
          cart.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left: Cart Items */}
              <div className="lg:col-span-7 bg-white/95 rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b pb-3">
                  <h2 className="text-base font-extrabold text-slate-900">Cart Items</h2>
                  <button
                    type="button"
                    onClick={() => {
                      clearCart();
                      setPaymentStepOpen(false);
                    }}
                    className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                  >
                    Remove All
                  </button>
                </div>

                <div className="divide-y divide-slate-100">
                  {cart.map((item) => (
                    <div key={item.cartKey} className="py-4 flex items-center justify-between gap-4">
                      <img
                        src={item.image}
                        alt={item.title}
                        className="w-16 h-16 rounded-xl object-cover border shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{item.title}</p>
                        <p className="text-xs font-bold text-vibe-blue mt-0.5">
                          ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                        </p>
                        <div className="inline-flex items-center gap-2.5 mt-2 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.cartKey, -1)}
                            className="text-slate-600 hover:text-rose-600 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-extrabold min-w-[1.2rem] text-center">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.cartKey, 1)}
                            className="text-slate-600 hover:text-emerald-600 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeCartItem(item.cartKey)}
                        className="p-2 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Shipping Address, Summary & Payment Checkout */}
              <form
                onSubmit={handleCheckoutSubmit}
                className="lg:col-span-5 bg-white/95 rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs"
              >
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

                {!user && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      placeholder="Your Full Name"
                      required
                      className="w-full p-2.5 border border-slate-200 rounded-xl text-xs bg-white"
                      value={guestInfo.name}
                      onChange={(e) => setGuestInfo({ ...guestInfo, name: e.target.value })}
                    />
                    <input
                      type="email"
                      placeholder="Your Email (for order receipt)"
                      required
                      className="w-full p-2.5 border border-slate-200 rounded-xl text-xs bg-white"
                      value={guestInfo.email}
                      onChange={(e) => setGuestInfo({ ...guestInfo, email: e.target.value })}
                    />
                  </div>
                )}

                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-800">
                      <MapPin className="w-3.5 h-3.5 text-vibe-purple" />
                      Shipping Address
                    </span>
                    <button
                      type="button"
                      onClick={handleUseGpsLocation}
                      disabled={locatingGps}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-purple-50 text-vibe-purple border border-purple-200 hover:bg-vibe-purple hover:text-white transition cursor-pointer"
                    >
                      {locatingGps ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" /> Detecting...
                        </>
                      ) : (
                        <>
                          <LocateFixed className="w-3 h-3" /> Use GPS
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="relative">
                      <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Name"
                        required
                        className="w-full pl-8 pr-2.5 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                        value={shippingForm.recipientName}
                        onChange={(e) =>
                          setShippingForm({ ...shippingForm, recipientName: e.target.value })
                        }
                      />
                    </div>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        placeholder="Number (10 digits)"
                        required
                        maxLength={10}
                        className="w-full pl-8 pr-2.5 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                        value={shippingForm.phone}
                        onChange={(e) =>
                          setShippingForm({
                            ...shippingForm,
                            phone: e.target.value.replace(/\D/g, '').slice(0, 10),
                          })
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="PIN Code (auto-fetches Taluk, District & State)"
                        required
                        maxLength={6}
                        className="w-full p-2.5 border border-slate-200 rounded-xl text-xs bg-white"
                        value={shippingForm.pincode}
                        onChange={(e) => handlePincodeChange(e.target.value)}
                      />
                      {fetchingPin && (
                        <Loader2 className="w-3.5 h-3.5 text-vibe-purple animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
                      )}
                    </div>
                    {pinStatus && (
                      <p className="text-[11px] text-vibe-purple font-medium mt-1">{pinStatus}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Taluk"
                      required
                      className="w-full p-2.5 border border-slate-200 rounded-xl text-xs bg-white"
                      value={shippingForm.taluk}
                      onChange={(e) => setShippingForm({ ...shippingForm, taluk: e.target.value })}
                    />
                    <input
                      type="text"
                      placeholder="District"
                      required
                      className="w-full p-2.5 border border-slate-200 rounded-xl text-xs bg-white"
                      value={shippingForm.district}
                      onChange={(e) =>
                        setShippingForm({ ...shippingForm, district: e.target.value })
                      }
                    />
                  </div>

                  <input
                    type="text"
                    placeholder="State"
                    required
                    className="w-full p-2.5 border border-slate-200 rounded-xl text-xs bg-white"
                    value={shippingForm.state}
                    onChange={(e) => setShippingForm({ ...shippingForm, state: e.target.value })}
                  />

                  <input
                    type="text"
                    placeholder="House No., Building, Street, Area"
                    required
                    className="w-full p-2.5 border border-slate-200 rounded-xl text-xs bg-white"
                    value={shippingForm.street}
                    onChange={(e) => setShippingForm({ ...shippingForm, street: e.target.value })}
                  />
                </div>

                {!paymentStepOpen ? (
                  <button
                    type="submit"
                    className="w-full py-3 text-white font-bold text-sm rounded-xl bg-gradient-to-r from-vibe-blue to-vibe-purple shadow-sm hover:opacity-95 transition cursor-pointer"
                  >
                    Buy Now
                  </button>
                ) : (
                  <div className="space-y-3 p-3.5 rounded-2xl border border-vibe-purple/30 bg-purple-50/40">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                        <CreditCard className="w-3.5 h-3.5 text-vibe-purple" />
                        Select Payment Option
                      </span>
                      <button
                        type="button"
                        onClick={() => setPaymentStepOpen(false)}
                        className="text-[11px] font-bold text-slate-500 cursor-pointer"
                      >
                        ← Back
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {[
                        { id: 'upi', label: 'UPI' },
                        { id: 'cod', label: 'Cash on Delivery' },
                        { id: 'debit_card', label: 'Debit Card' },
                        { id: 'credit_card', label: 'Credit Card' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPaymentMethod(opt.id)}
                          className={`p-2.5 rounded-xl font-bold border text-left transition cursor-pointer ${
                            paymentMethod === opt.id
                              ? 'bg-vibe-purple text-white border-vibe-purple'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {paymentMethod === 'upi' && (
                      <div className="space-y-2 pt-1">
                        <div className="flex flex-wrap gap-1.5">
                          {['PhonePe', 'GPay', 'Paytm', 'BHIM', 'Other UPI'].map((app) => (
                            <button
                              key={app}
                              type="button"
                              onClick={() => setUpiApp(app)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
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
                          placeholder="Enter UPI ID (optional, e.g. name@ybl)"
                          className="w-full p-2 border border-slate-200 rounded-xl text-xs bg-white"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                        />
                      </div>
                    )}

                    {(paymentMethod === 'debit_card' || paymentMethod === 'credit_card') && (
                      <div className="space-y-2 pt-1">
                        <input
                          type="text"
                          placeholder="Card Number"
                          maxLength={19}
                          className="w-full p-2 border border-slate-200 rounded-xl text-xs bg-white"
                          value={cardDetails.number}
                          onChange={(e) =>
                            setCardDetails({ ...cardDetails, number: e.target.value })
                          }
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="MM/YY"
                            maxLength={5}
                            className="w-full p-2 border border-slate-200 rounded-xl text-xs bg-white"
                            value={cardDetails.expiry}
                            onChange={(e) =>
                              setCardDetails({ ...cardDetails, expiry: e.target.value })
                            }
                          />
                          <input
                            type="password"
                            placeholder="CVV"
                            maxLength={4}
                            className="w-full p-2 border border-slate-200 rounded-xl text-xs bg-white"
                            value={cardDetails.cvv}
                            onChange={(e) =>
                              setCardDetails({ ...cardDetails, cvv: e.target.value })
                            }
                          />
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={placingOrder}
                      className="w-full py-3 text-white font-bold text-sm rounded-xl bg-gradient-to-r from-vibe-blue to-vibe-purple shadow-sm hover:opacity-95 disabled:opacity-50 transition cursor-pointer"
                    >
                      {placingOrder
                        ? 'Placing Order...'
                        : `Confirm & Place Order (₹${totalPayable.toLocaleString('en-IN')})`}
                    </button>
                  </div>
                )}
              </form>
            </div>
          )
        )}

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
                  onClick={() => {
                    setPaymentModal(null);
                    navigate('/');
                  }}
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
                      Open {paymentModal.upiApp} Site/App
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentModal(null);
                        alert('Payment recorded! Your order is being processed.');
                        navigate('/');
                      }}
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
                      setCardOtp('');
                      setPaymentModal(null);
                      alert('Card payment authorized! Order placed.');
                      navigate('/');
                    }}
                    className="w-full py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-vibe-blue to-vibe-purple cursor-pointer"
                  >
                    Verify OTP &amp; Pay ₹{paymentModal.amount.toLocaleString('en-IN')}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}