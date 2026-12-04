import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  Bell,
  MapPin,
  Navigation,
  Plus,
  Trash2,
  CheckCircle2,
  Home,
  Briefcase,
  Sparkles,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';

const ORDER_STEPS = ['pending', 'processing', 'shipped', 'delivered'];

const DEFAULT_NOTIFICATIONS = {
  orderUpdates: true,
  shipmentTracking: true,
  priceDrops: true,
  promotions: false,
};

export default function AccountPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'notifications' | 'addresses'

  // Orders state
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Notifications state (persisted per user in localStorage)
  const notifStorageKey = user ? `shopvibe_notif_${user.id || user.email}` : 'shopvibe_notif_guest';
  const [notifications, setNotifications] = useState(DEFAULT_NOTIFICATIONS);
  const [notifSavedBanner, setNotifSavedBanner] = useState(false);

  // Addresses state (persisted per user in localStorage)
  const addrStorageKey = user ? `shopvibe_addr_${user.id || user.email}` : 'shopvibe_addr_guest';
  const [addresses, setAddresses] = useState([]);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('');

  const [newAddress, setNewAddress] = useState({
    label: 'Home',
    fullName: '',
    phone: '',
    houseStreet: '',
    landmark: '',
    city: '',
    state: '',
    pincode: '',
    isDefault: true,
  });

  useEffect(() => {
    if (!user) return;

    // Load saved notifications
    const savedNotif = localStorage.getItem(notifStorageKey);
    if (savedNotif) {
      try {
        setNotifications({ ...DEFAULT_NOTIFICATIONS, ...JSON.parse(savedNotif) });
      } catch {}
    }

    // Load saved addresses
    const savedAddr = localStorage.getItem(addrStorageKey);
    if (savedAddr) {
      try {
        setAddresses(JSON.parse(savedAddr));
      } catch {}
    }

    setNewAddress((prev) => ({ ...prev, fullName: prev.fullName || user.name || '' }));

    // Fetch customer orders if customer role
    if (user.role === 'customer') {
      setLoadingOrders(true);
      API.get('/customer/orders')
        .then(({ data }) => setOrders(data))
        .catch((err) => console.error(err))
        .finally(() => setLoadingOrders(false));
    }
  }, [user, notifStorageKey, addrStorageKey]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto mt-16 p-8 bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200 shadow-sm text-center space-y-4">
        <h2 className="text-2xl font-extrabold text-slate-900">Sign in to View Your Account</h2>
        <p className="text-sm text-slate-600">
          Create an account or log in to track your orders, manage notification preferences, and save
          addresses with GPS location detection.
        </p>
        <Link
          to="/auth"
          className="inline-block px-6 py-2.5 text-sm font-bold text-white rounded-xl bg-gradient-to-r from-[#1e1b4b] via-vibe-purple to-vibe-coral shadow hover:opacity-95 transition"
        >
          Login / Create Account
        </Link>
      </div>
    );
  }

  const toggleNotification = (key) => {
    setNotifications((prev) => {
      const updated = { ...prev, [key]: !prev[key] };
      localStorage.setItem(notifStorageKey, JSON.stringify(updated));
      setNotifSavedBanner(true);
      setTimeout(() => setNotifSavedBanner(false), 1800);
      return updated;
    });
  };

  // Detect GPS coordinates & reverse-geocode into structured address fields
  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation is not supported by your browser.');
      return;
    }

    setLocatingGps(true);
    setGpsStatus('Detecting your GPS coordinates...');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`
          );
          const data = await response.json();
          const addr = data.address || {};

          const streetParts = [
            addr.house_number,
            addr.road || addr.pedestrian || addr.neighbourhood,
            addr.suburb,
          ].filter(Boolean);

          const detectedCity =
            addr.city || addr.town || addr.village || addr.county || '';
          const detectedState = addr.state || '';
          const detectedPostcode = addr.postcode || '';

          setNewAddress((prev) => ({
            ...prev,
            houseStreet: streetParts.join(', ') || prev.houseStreet,
            city: detectedCity || prev.city,
            state: detectedState || prev.state,
            pincode: detectedPostcode || prev.pincode,
          }));

          setGpsStatus(
            `GPS located (${latitude.toFixed(4)}, ${longitude.toFixed(4)}) — address fields auto-filled.`
          );
        } catch {
          setGpsStatus(
            `GPS coordinates captured (${latitude.toFixed(4)}, ${longitude.toFixed(4)}). Please verify street & PIN.`
          );
        } finally {
          setLocatingGps(false);
        }
      },
      (error) => {
        setLocatingGps(false);
        setGpsStatus(
          error.code === error.PERMISSION_DENIED
            ? 'Location permission denied. Enable location access or enter your address manually.'
            : 'Unable to fetch GPS location right now. Please enter details manually.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const saveAddressesToStorage = (list) => {
    setAddresses(list);
    localStorage.setItem(addrStorageKey, JSON.stringify(list));
  };

  const handleAddAddress = (e) => {
    e.preventDefault();
    if (!newAddress.fullName || !newAddress.houseStreet || !newAddress.city) {
      return alert('Please fill in Full Name, Street/House Address, and City.');
    }

    const formattedFull = [
      newAddress.houseStreet,
      newAddress.landmark ? `Near ${newAddress.landmark}` : '',
      newAddress.city,
      newAddress.state,
      newAddress.pincode ? `- ${newAddress.pincode}` : '',
    ]
      .filter(Boolean)
      .join(', ');

    const entry = {
      id: Date.now().toString(),
      ...newAddress,
      formattedFull,
    };

    let updatedList = newAddress.isDefault
      ? addresses.map((a) => ({ ...a, isDefault: false }))
      : [...addresses];

    updatedList = [entry, ...updatedList];
    if (!updatedList.some((a) => a.isDefault) && updatedList.length > 0) {
      updatedList[0].isDefault = true;
    }

    saveAddressesToStorage(updatedList);
    setNewAddress({
      label: 'Home',
      fullName: user.name || '',
      phone: '',
      houseStreet: '',
      landmark: '',
      city: '',
      state: '',
      pincode: '',
      isDefault: false,
    });
    setGpsStatus('');
  };

  const handleSetDefaultAddress = (id) => {
    const updated = addresses.map((a) => ({ ...a, isDefault: a.id === id }));
    saveAddressesToStorage(updated);
  };

  const handleDeleteAddress = (id) => {
    const remaining = addresses.filter((a) => a.id !== id);
    if (remaining.length > 0 && !remaining.some((a) => a.isDefault)) {
      remaining[0].isDefault = true;
    }
    saveAddressesToStorage(remaining);
  };

  const getLabelIcon = (label) => {
    if (label === 'Work') return Briefcase;
    if (label === 'Other') return Sparkles;
    return Home;
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden bg-gradient-to-br from-sky-50/90 via-purple-50/75 to-orange-50/80">
      {/* Decorative Background Icons that Pop on Hover */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <Package className="pointer-events-auto icon-pop w-14 h-14 text-vibe-purple/20 hover:text-vibe-purple/80 absolute top-14 left-8" />
        <Bell className="pointer-events-auto icon-pop w-12 h-12 text-vibe-coral/20 hover:text-vibe-coral/80 top-36 right-12 absolute" />
        <MapPin className="pointer-events-auto icon-pop w-14 h-14 text-vibe-blue/20 hover:text-vibe-blue/80 bottom-20 left-14 absolute" />
        <Navigation className="pointer-events-auto icon-pop w-12 h-12 text-emerald-600/20 hover:text-emerald-600/80 bottom-16 right-16 absolute" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto p-6 md:p-8 space-y-8">
        {/* Profile Header Card */}
        <div className="bg-white/90 backdrop-blur-md p-6 rounded-2xl border border-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="icon-pop w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#1e1b4b] via-vibe-purple to-vibe-coral text-white font-extrabold text-xl flex items-center justify-center shadow">
              {user.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-purple-100 text-vibe-purple">
                <ShieldCheck className="w-3.5 h-3.5" /> {user.role} Account
              </span>
              <h1 className="text-2xl font-extrabold text-slate-900 mt-1">{user.name}</h1>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
          </div>

          <Link
            to="/"
            className="px-4 py-2 text-xs font-bold text-vibe-purple bg-purple-50 hover:bg-purple-100 rounded-xl border border-purple-200 transition w-fit"
          >
            ← Continue Shopping
          </Link>
        </div>

        {/* Account Section Tabs: Orders | Notification Settings | Addresses (GPS) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              id: 'orders',
              title: 'My Orders',
              subtitle: `${orders.length} order(s) placed`,
              icon: Package,
            },
            {
              id: 'notifications',
              title: 'Notification Settings',
              subtitle: 'Order, price & offer alerts',
              icon: Bell,
            },
            {
              id: 'addresses',
              title: 'Saved Addresses & GPS',
              subtitle: `${addresses.length} address(es) saved`,
              icon: MapPin,
            },
          ].map((tab) => {
            const TabIcon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`group p-4 rounded-2xl border text-left transition flex items-center gap-3.5 cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#1e1b4b] via-vibe-purple to-vibe-coral text-white border-transparent shadow-md'
                    : 'bg-white/90 backdrop-blur-md text-slate-800 border-slate-200/80 hover:border-vibe-purple shadow-2xs'
                }`}
              >
                <div
                  className={`icon-pop w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                    active ? 'bg-white/20 text-white' : 'bg-purple-50 text-vibe-purple'
                  }`}
                >
                  <TabIcon className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-extrabold text-sm">{tab.title}</p>
                  <p className={`text-xs ${active ? 'text-white/85' : 'text-slate-500'}`}>
                    {tab.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* TAB 1: ORDERS */}
        {activeTab === 'orders' && (
          <div className="bg-white/90 backdrop-blur-md p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
            <h2 className="text-xl font-extrabold text-slate-900">Order History</h2>

            {loadingOrders ? (
              <p className="text-sm text-slate-500 py-6 text-center">Loading your orders...</p>
            ) : orders.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-600">No orders found yet.</p>
                <Link
                  to="/"
                  className="inline-block px-4 py-2 text-xs font-bold text-white rounded-xl bg-vibe-blue hover:bg-blue-700"
                >
                  Browse Storefront
                </Link>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {orders.map((order) => (
                  <div
                    key={order._id}
                    className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-3"
                  >
                    <div className="flex justify-between items-center text-sm font-bold border-b pb-2.5">
                      <span className="text-slate-700">
                        Order #{order._id.slice(-6).toUpperCase()}
                      </span>
                      <span className="text-vibe-blue">
                        ₹{order.totalAmount?.toLocaleString('en-IN')}
                      </span>
                    </div>

                    {order.shippingAddress && (
                      <p className="text-xs text-slate-500 flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-vibe-purple shrink-0 mt-0.5" />
                        <span>{order.shippingAddress}</span>
                      </p>
                    )}

                    {order.items?.map((item) => {
                      const stepIdx = ORDER_STEPS.indexOf(item.status);
                      return (
                        <div key={item._id} className="space-y-2 pt-1">
                          <div className="flex justify-between text-xs sm:text-sm">
                            <span className="font-semibold text-slate-800">
                              {item.title} (×{item.quantity})
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md uppercase text-[10px] font-bold ${
                                item.status === 'delivered'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : item.status === 'cancelled'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-purple-100 text-vibe-purple'
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>

                          {item.status !== 'cancelled' && (
                            <div className="grid grid-cols-4 gap-1">
                              {ORDER_STEPS.map((step, idx) => (
                                <div key={step} className="space-y-1">
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      idx <= stepIdx ? 'bg-emerald-500' : 'bg-slate-200'
                                    }`}
                                  />
                                  <p className="text-[10px] capitalize text-slate-500">{step}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: NOTIFICATION SETTINGS */}
        {activeTab === 'notifications' && (
          <div className="bg-white/90 backdrop-blur-md p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-5 max-w-3xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Notification Preferences</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Choose how you want to be notified about orders, deals, and price changes.
                </p>
              </div>
              {notifSavedBanner && (
                <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Saved
                </span>
              )}
            </div>

            <div className="divide-y divide-slate-100">
              {[
                {
                  key: 'orderUpdates',
                  title: 'Order Confirmation & Status Alerts',
                  desc: 'Get notified immediately when an order is placed, packed, or delivered.',
                },
                {
                  key: 'shipmentTracking',
                  title: 'Live Delivery & Out-for-Delivery Updates',
                  desc: 'Receive timely alerts as your package moves toward your shipping address.',
                },
                {
                  key: 'priceDrops',
                  title: 'Discount & Price Drop Notifications',
                  desc: 'Stay informed when sellers apply percentage discounts or spec deals.',
                },
                {
                  key: 'promotions',
                  title: 'Seasonal Campaigns & Store Highlights',
                  desc: 'Occasional updates on ShopVibe mega sales and featured sellers.',
                },
              ].map((item) => {
                const enabled = Boolean(notifications[item.key]);
                return (
                  <div
                    key={item.key}
                    className="py-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">{item.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => toggleNotification(item.key)}
                      className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                        enabled ? 'bg-vibe-purple' : 'bg-slate-300'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                          enabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: PROFESSIONAL ADDRESS BOOK + GPS LOCATOR */}
        {activeTab === 'addresses' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left (7 cols): Saved Addresses */}
            <div className="lg:col-span-7 bg-white/90 backdrop-blur-md p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
              <h2 className="text-xl font-extrabold text-slate-900">
                Saved Delivery Addresses ({addresses.length})
              </h2>

              {addresses.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  No saved addresses yet. Use the form or GPS locator to add your first delivery
                  address.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {addresses.map((addr) => {
                    const LabelIcon = getLabelIcon(addr.label);
                    return (
                      <div
                        key={addr.id}
                        className={`p-4 rounded-2xl border transition flex items-start justify-between gap-3 ${
                          addr.isDefault
                            ? 'bg-purple-50/50 border-vibe-purple ring-1 ring-vibe-purple/30'
                            : 'bg-white border-slate-200/80'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="icon-pop inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-800">
                              <LabelIcon className="w-3.5 h-3.5 text-vibe-purple" />
                              {addr.label}
                            </span>
                            {addr.isDefault && (
                              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                                Default Address
                              </span>
                            )}
                          </div>

                          <p className="text-sm font-bold text-slate-900 pt-1">
                            {addr.fullName}{' '}
                            {addr.phone && (
                              <span className="text-xs font-medium text-slate-500 ml-2">
                                • {addr.phone}
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {addr.formattedFull}
                          </p>
                        </div>

                        <div className="flex flex-col gap-1.5 shrink-0">
                          {!addr.isDefault && (
                            <button
                              type="button"
                              onClick={() => handleSetDefaultAddress(addr.id)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-purple-50 text-vibe-purple hover:bg-purple-100 cursor-pointer"
                            >
                              Set Default
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteAddress(addr.id)}
                            aria-label="Delete address"
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 self-end cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right (5 cols): Add Address Form + GPS Locator */}
            <form
              onSubmit={handleAddAddress}
              className="lg:col-span-5 bg-white/90 backdrop-blur-md p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="text-lg font-extrabold text-slate-900">Add New Address</h3>
                <button
                  type="button"
                  onClick={handleDetectGps}
                  disabled={locatingGps}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-vibe-blue to-vibe-purple shadow-2xs hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
                >
                  {locatingGps ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Navigation className="w-3.5 h-3.5" />
                  )}
                  {locatingGps ? 'Locating...' : 'Use Current GPS'}
                </button>
              </div>

              {gpsStatus && (
                <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800 font-medium">
                  {gpsStatus}
                </div>
              )}

              {/* Address Type Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Address Type</label>
                <div className="grid grid-cols-3 gap-2">
                  {['Home', 'Work', 'Other'].map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setNewAddress((prev) => ({ ...prev, label: type }))}
                      className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        newAddress.label === type
                          ? 'bg-vibe-purple text-white border-vibe-purple'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-vibe-purple'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="Recipient Name"
                    className="w-full p-2.5 border rounded-xl text-sm bg-white"
                    value={newAddress.fullName}
                    onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    placeholder="10-digit mobile"
                    className="w-full p-2.5 border rounded-xl text-sm bg-white"
                    value={newAddress.phone}
                    onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  House / Flat / Street Address
                </label>
                <input
                  type="text"
                  required
                  placeholder="House no., building, street, area"
                  className="w-full p-2.5 border rounded-xl text-sm bg-white"
                  value={newAddress.houseStreet}
                  onChange={(e) => setNewAddress({ ...newAddress, houseStreet: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Landmark (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Near bus stand, school, temple..."
                  className="w-full p-2.5 border rounded-xl text-sm bg-white"
                  value={newAddress.landmark}
                  onChange={(e) => setNewAddress({ ...newAddress, landmark: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">City</label>
                  <input
                    type="text"
                    required
                    placeholder="City"
                    className="w-full p-2.5 border rounded-xl text-sm bg-white"
                    value={newAddress.city}
                    onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">State</label>
                  <input
                    type="text"
                    placeholder="State"
                    className="w-full p-2.5 border rounded-xl text-sm bg-white"
                    value={newAddress.state}
                    onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">PIN Code</label>
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="PIN"
                    className="w-full p-2.5 border rounded-xl text-sm bg-white"
                    value={newAddress.pincode}
                    onChange={(e) => setNewAddress({ ...newAddress, pincode: e.target.value })}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={newAddress.isDefault}
                  onChange={(e) => setNewAddress({ ...newAddress, isDefault: e.target.checked })}
                  className="rounded accent-vibe-purple"
                />
                Set as default delivery address
              </label>

              <button
                type="submit"
                className="w-full py-3 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-[#1e1b4b] via-vibe-purple to-vibe-coral shadow hover:opacity-95 transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Save Address
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}