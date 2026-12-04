import { useEffect, useState, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ShoppingCart,
  MapPin,
  Truck,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Store,
  RotateCcw,
  Banknote,
  Headphones,
  X,
} from 'lucide-react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useCart, getFinalProductPrice } from '../context/CartContext';
import CustomerAiAgent from '../components/CustomerAiAgent';

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart, totalItems } = useCart();

  const [allProducts, setAllProducts] = useState([]);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [pincodeInput, setPincodeInput] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [editingLocation, setEditingLocation] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [cartToast, setCartToast] = useState(null);

  const toastTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setSavedAddresses([]);
      return;
    }
    try {
      const raw = localStorage.getItem(`shopvibe_addr_${user.id || user.email}`);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list) && list.length > 0) {
        setSavedAddresses(list);
        const def = list.find((a) => a.isDefault) || list[0];
        setDeliveryLocation(`${def.label}: ${def.formattedFull}`);
      }
    } catch {}
  }, [user]);

  useEffect(() => {
    let active = true;
    const loadCatalog = async () => {
      setLoading(true);
      try {
        const { data } = await API.get('/customer/products');
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        setAllProducts(list);

        const found = list.find((item) => String(item._id) === String(id)) || null;
        setProduct(found);
        setSelectedSize(found?.sizes?.[0] || '');
        setQuantity(1);
      } catch (err) {
        console.error(err);
        if (active) setProduct(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadCatalog();
    return () => {
      active = false;
    };
  }, [id]);

  const triggerCartToast = (label) => {
    setCartToast({ id: Date.now(), title: label });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setCartToast(null), 3200);
  };

  const handleAddItem = (targetProduct, sizeOverride) => {
    if (!targetProduct || targetProduct.stock <= 0) return;
    const chosenSize = sizeOverride !== undefined ? sizeOverride : selectedSize;
    const countToAdd =
      targetProduct._id === product?._id
        ? Math.min(quantity, targetProduct.stock)
        : 1;

    for (let i = 0; i < countToAdd; i++) {
      addToCart(targetProduct, chosenSize);
    }

    const label = chosenSize ? `${targetProduct.title} (${chosenSize})` : targetProduct.title;
    triggerCartToast(countToAdd > 1 ? `${label} ×${countToAdd}` : label);
  };

  const handleBuyNow = () => {
  if (!product || product.stock <= 0) return;
  handleAddItem(product, selectedSize);
  if (!user) {
    navigate('/auth?role=customer&mode=login&redirect=/payment');
    return;
  }
  navigate('/payment');
};

  const handleSaveLocation = (e) => {
    e.preventDefault();
    const clean = pincodeInput.trim();
    if (!clean) return;
    setDeliveryLocation(clean);
    setEditingLocation(false);
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] shopvibe-bg flex items-center justify-center p-8">
        <p className="text-sm font-bold text-slate-600">Loading product details...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-[calc(100vh-4rem)] shopvibe-bg p-8">
        <div className="max-w-lg mx-auto bg-white/95 rounded-2xl border border-slate-200 p-8 text-center space-y-4 shadow-xs">
          <h1 className="text-xl font-extrabold text-slate-900">Product not found</h1>
          <p className="text-sm text-slate-500">
            This product may have been removed or the link may be invalid.
          </p>
          <Link
            to="/"
            className="inline-block px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-vibe-blue to-vibe-purple"
          >
            Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  const gallery = product.images?.length > 0 ? product.images : [product.imageUrl];
  const finalPrice = getFinalProductPrice(product);
  const hasDiscount = Number(product.discountPercentage || 0) > 0;
  const estimatedEmi = Math.max(199, Math.round(finalPrice / 3));

  const inlineTags = (product.description?.match(/#[a-zA-Z0-9_-]+/g) || []).map((t) =>
    t.slice(1).toLowerCase()
  );
  const displayTags = [...new Set([...(product.hashtags || []), ...inlineTags])];

  const similarProducts = allProducts
    .filter((item) => String(item._id) !== String(product._id))
    .map((item) => {
      const sameCategory = item.category === product.category ? 10 : 0;
      const itemTags = new Set(
        (item.hashtags || []).map((t) => String(t).toLowerCase())
      );
      const sharedTags = displayTags.filter((t) => itemTags.has(t)).length * 3;
      const priceDiffPenalty =
        Math.abs(getFinalProductPrice(item) - finalPrice) / Math.max(1, finalPrice);
      return {
        item,
        score: sameCategory + sharedTags - priceDiffPenalty,
      };
    })
    .filter(({ item }) => item.category === product.category || allProducts.length <= 5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(({ item }) => item);

  return (
    <div className="relative min-h-[calc(100vh-4rem)] shopvibe-bg py-6 px-4 sm:px-6 lg:px-8">
      {/* Add-to-Cart Pop-up Toast */}
      {cartToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100%-2.5rem)] bg-slate-900 text-white px-4 py-3.5 rounded-2xl shadow-xl border border-white/15 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-emerald-300 uppercase tracking-wide">
                Added to Cart
              </p>
              <p className="text-xs sm:text-sm font-bold text-white truncate">{cartToast.title}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/cart"
              className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-extrabold whitespace-nowrap transition"
            >
              View Cart ({totalItems})
            </Link>
            <button
              type="button"
              onClick={() => setCartToast(null)}
              aria-label="Close notification"
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Lightbox for Clicking Any Angle */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative bg-white rounded-2xl p-4 max-w-2xl w-full shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Close image preview"
              className="absolute top-3 right-3 p-2 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={lightboxImage}
              alt={product.title}
              className="w-full max-h-[75vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto space-y-8">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-700 hover:text-vibe-purple transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Products
          </Link>

          <Link
            to="/cart"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs sm:text-sm font-extrabold shadow-xs transition"
          >
            <ShoppingCart className="w-4 h-4" />
            Cart ({totalItems})
          </Link>
        </div>

        {/* Reference-Inspired 2-Column Split: Multi-Angle Image Grid (Left) + Price/Delivery/Seller/Actions (Right) */}
        <div className="bg-white/95 rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left 7 Cols: Multi-Angle Gallery Grid */}
          <div className="lg:col-span-7 p-4 sm:p-6 bg-slate-50/60 border-b lg:border-b-0 lg:border-r border-slate-200/70">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {gallery.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setLightboxImage(imgUrl)}
                  className="group relative aspect-square bg-white rounded-xl border border-slate-200/80 overflow-hidden flex items-center justify-center p-3 hover:border-vibe-purple transition cursor-pointer"
                >
                  <img
                    src={imgUrl}
                    alt={`${product.title} angle ${idx + 1}`}
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                  />
                  {idx === 0 && hasDiscount && (
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-extrabold">
                      {product.discountPercentage}% OFF
                    </span>
                  )}
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-slate-900/70 text-white text-[10px] font-semibold">
                    View {idx + 1}/{gallery.length}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Right 5 Cols: Title, Price & Offer Card, Delivery Details, Seller, Trust Strip & Actions */}
          <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-vibe-purple">
                    {product.category}
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                      product.stock > 0
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
                  {product.title}
                </h1>
              </div>

              {/* Price & Offers Box */}
              <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-3.5 space-y-2.5">
                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold text-slate-900">
                      ₹{finalPrice.toLocaleString('en-IN')}
                    </span>
                    {hasDiscount && (
                      <>
                        <span className="text-xs text-slate-400 line-through">
                          ₹{product.price.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs font-extrabold text-emerald-700">
                          {product.discountPercentage}% off
                        </span>
                      </>
                    )}
                  </div>
                  <span className="text-[11px] font-bold text-vibe-blue">
                    or ₹{estimatedEmi.toLocaleString('en-IN')} × 3m
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-blue-100 text-[11px]">
                  <div className="bg-white rounded-lg p-2 border border-slate-200/70">
                    <p className="font-extrabold text-slate-800">UPI &amp; Instant Pay</p>
                    <p className="text-slate-500">Zero convenience fee</p>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-slate-200/70">
                    <p className="font-extrabold text-slate-800">Multi-Seller Store</p>
                    <p className="text-slate-500">Direct dispatch</p>
                  </div>
                </div>
              </div>

              {/* Delivery Details */}
              <div className="rounded-xl border border-slate-200/80 p-3.5 space-y-2 text-xs">
                <p className="font-extrabold text-slate-900">Delivery details</p>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <MapPin className="w-3.5 h-3.5 text-vibe-purple shrink-0" />
                    {deliveryLocation ? `Deliver to ${deliveryLocation}` : 'Location not set'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingLocation((v) => !v)}
                    className="font-bold text-vibe-blue hover:underline cursor-pointer shrink-0"
                  >
                    {deliveryLocation ? 'Change' : 'Select delivery location'}
                  </button>
                </div>

                {editingLocation && (
                  <div className="space-y-2 pt-1">
                    {savedAddresses.length > 0 && (
                      <div className="space-y-1.5">
                        {savedAddresses.map((addr) => (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => {
                              setDeliveryLocation(`${addr.label}: ${addr.formattedFull}`);
                              setEditingLocation(false);
                            }}
                            className="w-full text-left p-2 rounded-lg border border-slate-200 hover:border-vibe-purple bg-slate-50 text-[11px] cursor-pointer"
                          >
                            <span className="font-bold text-slate-900">{addr.label}</span> —{' '}
                            {addr.formattedFull}
                          </button>
                        ))}
                      </div>
                    )}
                    <form onSubmit={handleSaveLocation} className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder="Enter PIN code or city"
                        value={pincodeInput}
                        onChange={(e) => setPincodeInput(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-vibe-purple text-white font-bold text-xs cursor-pointer"
                      >
                        Set
                      </button>
                    </form>
                  </div>
                )}

                <p className="inline-flex items-center gap-1.5 text-slate-700 font-semibold">
                  <Truck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  Delivery in 2–4 business days
                </p>

                <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                  <span className="inline-flex items-center gap-1.5 text-slate-700 font-semibold">
                    <Store className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    Seller:{' '}
                    <strong>{product.seller?.storeName || product.seller?.name || 'ShopVibe'}</strong>
                  </span>
                </div>
              </div>

              {/* Description, Specs & Size/Qty */}
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {product.description}
              </p>

              {displayTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {displayTags.map((tag) => (
                    <Link
                      key={tag}
                      to={`/?q=${encodeURIComponent(`#${tag}`)}`}
                      className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-purple-50 text-vibe-purple border border-purple-200 hover:bg-vibe-purple hover:text-white transition"
                    >
                      #{tag}
                    </Link>
                  ))}
                </div>
              )}

              {product.sizes?.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-600">Size:</span>
                  {product.sizes.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSelectedSize(sz)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                        selectedSize === sz
                          ? 'bg-vibe-purple text-white border-vibe-purple'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-vibe-purple'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              )}

              {product.stock > 0 && (
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-600">Qty:</span>
                  <div className="inline-flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="text-xs font-extrabold text-slate-700 cursor-pointer"
                    >
                      -
                    </button>
                    <span className="text-xs font-extrabold min-w-[1rem] text-center">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                      className="text-xs font-extrabold text-slate-700 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              {/* Peace-of-Mind / Trust Strip */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2.5">
                <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-vibe-blue" />
                  Shop with peace of mind
                </p>
                <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-semibold text-slate-700">
                  <div className="bg-white rounded-lg p-2 border border-slate-100 flex flex-col items-center gap-1">
                    <RotateCcw className="w-4 h-4 text-vibe-purple" />
                    <span>Easy Returns</span>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-slate-100 flex flex-col items-center gap-1">
                    <Banknote className="w-4 h-4 text-emerald-600" />
                    <span>Cash on Delivery</span>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-slate-100 flex flex-col items-center gap-1">
                    <Headphones className="w-4 h-4 text-vibe-blue" />
                    <span>Seller Support</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Action Bar */}
            <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-slate-200">
              <button
                type="button"
                disabled={product.stock === 0}
                onClick={() => handleAddItem(product, selectedSize)}
                className="py-3 px-3 rounded-xl font-bold text-xs sm:text-sm text-slate-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 disabled:bg-slate-200 transition cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <ShoppingCart className="w-4 h-4" />
                {product.stock > 0 ? 'Add to Cart' : 'Out of Stock'}
              </button>
              <button
                type="button"
                disabled={product.stock === 0}
                onClick={handleBuyNow}
                className="py-3 px-3 rounded-xl font-extrabold text-xs sm:text-sm text-slate-900 bg-amber-400 hover:bg-amber-300 disabled:bg-slate-200 transition cursor-pointer"
              >
                Buy now at ₹{finalPrice.toLocaleString('en-IN')}
              </button>
            </div>
          </div>
        </div>

        {/* Similar Products Section */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-vibe-purple" />
              <h2 className="text-xl font-extrabold text-slate-900">Similar Products</h2>
            </div>
            <Link
              to={`/?category=${encodeURIComponent(product.category)}`}
              className="text-xs font-bold text-vibe-purple hover:underline"
            >
              More in {product.category} →
            </Link>
          </div>

          {similarProducts.length === 0 ? (
            <div className="bg-white/95 rounded-2xl border border-slate-200/80 p-6 text-center text-sm text-slate-500">
              No similar products in this category yet.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {similarProducts.map((sim) => {
                const simPrice = getFinalProductPrice(sim);
                const simDiscount = Number(sim.discountPercentage || 0) > 0;
                return (
                  <div
                    key={sim._id}
                    className="bg-white/95 rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col justify-between hover:shadow-md transition"
                  >
                    <div>
                      <Link
                        to={`/product/${sim._id}`}
                        className="relative block h-40 rounded-xl overflow-hidden bg-slate-100 mb-3"
                      >
                        <img
                          src={sim.images?.[0] || sim.imageUrl}
                          alt={sim.title}
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                        />
                        {simDiscount && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold">
                            {sim.discountPercentage}% OFF
                          </span>
                        )}
                      </Link>
                      <span className="text-[10px] font-bold uppercase text-vibe-purple">
                        {sim.category}
                      </span>
                      <Link
                        to={`/product/${sim._id}`}
                        className="block text-sm font-bold text-slate-900 hover:text-vibe-purple truncate mt-0.5"
                      >
                        {sim.title}
                      </Link>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-base font-extrabold text-vibe-blue">
                          ₹{simPrice.toLocaleString('en-IN')}
                        </span>
                        {simDiscount && (
                          <span className="text-[11px] text-slate-400 line-through ml-1.5">
                            ₹{sim.price.toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={sim.stock === 0}
                        onClick={() => handleAddItem(sim, sim.sizes?.[0] || '')}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-vibe-blue hover:bg-blue-700 disabled:bg-slate-300 transition cursor-pointer"
                      >
                        {sim.stock > 0 ? 'Add' : 'Out'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Customer Shopping AI Agent */}
      <CustomerAiAgent
        products={allProducts}
        selectedCategory={product.category}
        searchQuery=""
        onApplySearch={(q) => navigate(`/?q=${encodeURIComponent(q)}`)}
        onSelectCategory={(cat) => navigate(`/?category=${encodeURIComponent(cat)}`)}
        onAddToCart={handleAddItem}
        onOpenDetails={(target) => navigate(`/product/${target._id}`)}
      />
    </div>
  );
}