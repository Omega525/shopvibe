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
  Lock,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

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

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedSavedId, setSelectedSavedId] = useState('');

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

  const applySavedAddress = (addr) => {
    if (!addr) return;
    setSelectedSavedId(addr.id);
    const streetLine = [addr.houseStreet, addr.landmark ? `Near ${addr.landmark}` : '']
      .filter(Boolean)
      .join(', ');
    setShippingForm((prev) => ({
      ...prev,
      recipientName: addr.fullName || prev.recipientName || user?.name || '',
      phone: (addr.phone || prev.phone || '').replace(/\D/g, '').slice(0, 10),
      pincode: (addr.pincode || '').replace(/\D/g, '').slice(0, 6),
      taluk: addr.city || prev.taluk || '',
      district: addr.city || prev.district || '',
      state: addr.state || prev.state || '',
      street: streetLine || prev.street || '',
    }));
    setPinStatus(`Loaded "${addr.label}" saved address`);
  };

  useEffect(() => {
    if (!user) {
      setSavedAddresses([]);
      setSelectedSavedId('');
      return;
    }

    const addrStorageKey = `shopvibe_addr_${user.id || user.email}`;
    try {
      const raw = localStorage.getItem(addrStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      const list = Array.isArray(parsed) ? parsed : [];
      setSavedAddresses(list);

      if (list.length > 0) {
        const defaultAddr = list.find((a) => a.isDefault) || list[0];
        applySavedAddress(defaultAddr);
        return;
      }
    } catch {}

    setShippingForm((prev) => ({
      ...prev,
      recipientName: prev.recipientName || user.name || '',
    }));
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

          setSelectedSavedId('');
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

  const handleProceedToPayment = (e) => {
    e.preventDefault();

    if (!user) {
      navigate('/auth?role=customer&mode=login&redirect=/cart');
      return;
    }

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
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      alert('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (pincode.replace(/\D/g, '').length !== 6) {
      alert('Please enter a valid 6-digit PIN code.');
      return;
    }

    const formattedShippingAddress = `${recipientName.trim()} (${phone.trim()}), ${street.trim()}, Taluk: ${taluk.trim()}, District: ${district.trim()}, ${state.trim()} - ${pincode.trim()}`;
    navigate('/payment', { state: { shippingAddress: formattedShippingAddress } });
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

        {cart.length === 0 ? (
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
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Cart Items */}
            <div className="lg:col-span-7 bg-white/95 rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b pb-3">
                <h2 className="text-base font-extrabold text-slate-900">Cart Items</h2>
                <button
                  type="button"
                  onClick={clearCart}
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

            {/* Right: Login/Signup Gate OR Address + Buy Now -> /payment */}
            {!user ? (
              <div className="lg:col-span-5 bg-white/95 rounded-2xl border border-slate-200 p-6 space-y-5 shadow-xs">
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

                <div className="p-5 rounded-2xl bg-purple-50/70 border border-purple-200 text-center space-y-3">
                  <div className="w-11 h-11 rounded-full bg-vibe-purple text-white flex items-center justify-center mx-auto shadow-xs">
                    <Lock className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Login or Sign Up to Buy
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Please log in to your ShopVibe account or create a free customer account to
                    use your saved delivery address and proceed to payment.
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <Link
                      to="/auth?role=customer&mode=login&redirect=/cart"
                      className="py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-vibe-blue to-vibe-purple hover:opacity-95 transition text-center"
                    >
                      Login
                    </Link>
                    <Link
                      to="/auth?role=customer&mode=register&redirect=/cart"
                      className="py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold text-vibe-purple bg-white border border-purple-300 hover:bg-purple-50 transition text-center"
                    >
                      Sign Up
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleProceedToPayment}
                className="lg:col-span-5 bg-white/95 rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs"
              >
                <div className="flex items-center justify-between text-xs bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-xl">
                  <span>
                    Signed in as <strong>{user.name}</strong> ({user.email})
                  </span>
                </div>

                {savedAddresses.length > 0 && (
                  <div className="space-y-2 p-3.5 rounded-xl bg-purple-50/60 border border-purple-200/80">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-800">
                        Saved Addresses ({savedAddresses.length})
                      </span>
                      <Link
                        to="/account"
                        className="text-[11px] font-bold text-vibe-purple hover:underline"
                      >
                        Manage →
                      </Link>
                    </div>

                    <div className="space-y-2 max-h-40 overflow-y-auto pr-0.5">
                      {savedAddresses.map((addr) => {
                        const isSelected = selectedSavedId === addr.id;
                        return (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => applySavedAddress(addr)}
                            className={`w-full text-left p-2.5 rounded-xl border text-xs transition cursor-pointer ${
                              isSelected
                                ? 'bg-white border-vibe-purple ring-1 ring-vibe-purple/30'
                                : 'bg-white/80 border-slate-200 hover:border-vibe-purple/50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-extrabold text-slate-900 flex items-center gap-1.5">
                                {addr.label} — {addr.fullName}
                                {addr.isDefault && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">
                                    Default
                                  </span>
                                )}
                              </span>
                              {isSelected && (
                                <CheckCircle2 className="w-4 h-4 text-vibe-purple shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">
                              {addr.formattedFull}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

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

                <button
                  type="submit"
                  className="w-full py-3 text-white font-bold text-sm rounded-xl bg-gradient-to-r from-vibe-blue to-vibe-purple shadow-sm hover:opacity-95 transition cursor-pointer"
                >
                  Buy Now →
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}