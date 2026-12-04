import { useEffect, useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Images,
  X,
  ShoppingCart,
  Hash,
  LayoutGrid,
  ShoppingBasket,
  Cpu,
  Laptop,
  Smartphone,
  Shirt,
  Footprints,
  Home,
  Sparkles,
  Baby,
  Dumbbell,
  BookOpen,
  Plus,
  Truck,
  CheckCircle2,
  Tag,
  Flame,
  UserCircle,
} from 'lucide-react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useCart, getFinalProductPrice } from '../context/CartContext';
import CustomerAiAgent from '../components/CustomerAiAgent';

const CATEGORY_ITEMS = [
  { name: 'All', shortLabel: 'All Items', icon: LayoutGrid, color: 'bg-slate-100 text-slate-700' },
  { name: 'Grocery', shortLabel: 'Grocery', icon: ShoppingBasket, color: 'bg-emerald-100 text-emerald-700' },
  { name: 'Electronics', shortLabel: 'Electronics', icon: Cpu, color: 'bg-blue-100 text-blue-700' },
  { name: 'Laptops & Computers', shortLabel: 'Laptops', icon: Laptop, color: 'bg-indigo-100 text-indigo-700' },
  { name: 'Mobile & Accessories', shortLabel: 'Mobiles', icon: Smartphone, color: 'bg-cyan-100 text-cyan-700' },
  { name: 'Fashion & Apparel', shortLabel: 'Fashion', icon: Shirt, color: 'bg-pink-100 text-pink-700' },
  { name: 'Footwear', shortLabel: 'Footwear', icon: Footprints, color: 'bg-amber-100 text-amber-700' },
  { name: 'Home & Kitchen', shortLabel: 'Home', icon: Home, color: 'bg-orange-100 text-orange-700' },
  { name: 'Beauty & Personal Care', shortLabel: 'Beauty', icon: Sparkles, color: 'bg-purple-100 text-purple-700' },
  { name: 'Toys & Baby Products', shortLabel: 'Toys & Baby', icon: Baby, color: 'bg-rose-100 text-rose-700' },
  { name: 'Sports & Fitness', shortLabel: 'Sports', icon: Dumbbell, color: 'bg-lime-100 text-lime-700' },
  { name: 'Books & Stationery', shortLabel: 'Books', icon: BookOpen, color: 'bg-teal-100 text-teal-700' },
];

const HERO_SLIDES = [
  {
    id: 'mega-deals',
    badge: 'Season Deals Live',
    title: 'Big Savings Up to 70% OFF',
    subtitle: 'Free delivery on orders above ₹499 across Grocery, Laptops, Fashion & more.',
    ctaText: 'Explore Deals →',
    targetCategory: 'All',
    targetQuery: '',
    gradient: 'from-[#1e1b4b] via-[#5B21B6] to-vibe-purple',
    badgeBg: 'bg-amber-400 text-slate-900',
    ctaBg: 'bg-amber-400 hover:bg-amber-300 text-slate-900',
  },
  {
    id: 'laptop-fest',
    badge: 'Tech & Computing',
    title: 'Performance Laptops Under ₹30,000',
    subtitle: 'Upgrade to fast SSD storage and 8GB+ RAM workstations from verified sellers.',
    ctaText: 'Shop Laptops →',
    targetCategory: 'Laptops & Computers',
    targetQuery: '',
    gradient: 'from-blue-900 via-vibe-blue to-indigo-600',
    badgeBg: 'bg-cyan-300 text-slate-900',
    ctaBg: 'bg-white hover:bg-slate-100 text-vibe-blue',
  },
  {
    id: 'fresh-grocery',
    badge: 'Daily Essentials',
    title: 'Farm-Fresh Grocery & Pantry Staples',
    subtitle: 'Stock up on organic grains, spices, and household essentials delivered fast.',
    ctaText: 'Shop Grocery →',
    targetCategory: 'Grocery',
    targetQuery: '',
    gradient: 'from-emerald-900 via-emerald-700 to-teal-600',
    badgeBg: 'bg-lime-300 text-slate-900',
    ctaBg: 'bg-lime-300 hover:bg-lime-200 text-slate-900',
  },
  {
    id: 'fashion-drop',
    badge: 'New Season Drop',
    title: 'Trending Fashion & Footwear',
    subtitle: 'Fresh styles in every size with 2–4 day doorstep delivery.',
    ctaText: 'Shop Fashion →',
    targetCategory: 'Fashion & Apparel',
    targetQuery: '',
    gradient: 'from-purple-900 via-pink-600 to-vibe-coral',
    badgeBg: 'bg-white text-vibe-purple',
    ctaBg: 'bg-white hover:bg-slate-100 text-vibe-purple',
  },
];

const ORDER_STEPS = ['pending', 'processing', 'shipped', 'delivered'];

function ProductCard({ product, onAddToCart, onOpenDetails, onTagClick }) {
  const gallery = product.images?.length > 0 ? product.images : [product.imageUrl];
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes?.[0] || '');

  const finalPrice = getFinalProductPrice(product);
  const hasDiscount = Number(product.discountPercentage || 0) > 0;

  const inlineTags = (product.description?.match(/#[a-zA-Z0-9_-]+/g) || []).map((t) =>
    t.slice(1).toLowerCase()
  );
  const displayTags = [...new Set([...(product.hashtags || []), ...inlineTags])];

  const prevImg = (e) => {
    e.stopPropagation();
    setActiveImgIdx((prev) => (prev === 0 ? gallery.length - 1 : prev - 1));
  };

  const nextImg = (e) => {
    e.stopPropagation();
    setActiveImgIdx((prev) => (prev === gallery.length - 1 ? 0 : prev + 1));
  };

  return (
    <div
      data-testid="product-card"
      className="bg-white/95 backdrop-blur-xs p-5 rounded-2xl shadow-sm border border-slate-200/80 flex flex-col justify-between hover:shadow-md transition-shadow"
    >
      <div>
        <div
          onClick={() => onOpenDetails(product, activeImgIdx)}
          className="relative group mb-3 rounded-xl overflow-hidden bg-slate-100 h-48 cursor-pointer"
        >
          <img
            src={gallery[activeImgIdx]}
            alt={`${product.title} - view ${activeImgIdx + 1}`}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />

          {hasDiscount && (
            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold shadow-2xs">
              {product.discountPercentage}% OFF
            </span>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDetails(product, activeImgIdx);
            }}
            className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-black/65 text-white text-[11px] font-semibold backdrop-blur-xs hover:bg-black/80 cursor-pointer"
          >
            <Images className="w-3 h-3" />
            {activeImgIdx + 1}/{gallery.length}
          </button>

          {gallery.length > 1 && (
            <>
              <button
                type="button"
                onClick={prevImg}
                aria-label="Previous image"
                className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 text-slate-800 flex items-center justify-center shadow opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={nextImg}
                aria-label="Next image"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 text-slate-800 flex items-center justify-center shadow opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <div className="absolute bottom-2 inset-x-0 flex justify-center gap-1.5">
                {gallery.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveImgIdx(idx);
                    }}
                    aria-label={`View image ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === activeImgIdx ? 'w-4 bg-white' : 'w-1.5 bg-white/60'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        <span className="text-[11px] font-bold text-vibe-purple uppercase tracking-wide">
          {product.category}
        </span>
        <h3
          onClick={() => onOpenDetails(product, activeImgIdx)}
          className="text-lg font-bold text-slate-900 leading-snug hover:text-vibe-purple transition-colors cursor-pointer"
        >
          {product.title}
        </h3>
        <p className="text-sm text-slate-500 line-clamp-2 mt-1">{product.description}</p>

        {displayTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {displayTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onTagClick(`#${tag}`)}
                className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-50 text-vibe-purple hover:bg-vibe-purple hover:text-white transition cursor-pointer"
              >
                #{tag}
              </button>
            ))}
          </div>
        )}

        <p className="text-xs text-slate-400 mt-2">
          Sold by:{' '}
          <span className="font-medium text-slate-600">
            {product.seller?.storeName || product.seller?.name}
          </span>
        </p>

        {product.sizes?.length > 0 && (
          <div className="flex items-center gap-1.5 mt-2.5">
            <span className="text-xs text-slate-500 font-medium mr-1">Size:</span>
            {product.sizes.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSelectedSize(sz)}
                className={`px-2 py-0.5 rounded text-xs font-bold border cursor-pointer ${
                  selectedSize === sz
                    ? 'bg-vibe-purple text-white border-vibe-purple'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-vibe-purple'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-1.5">
          <span className="text-xl font-extrabold text-vibe-blue">
            ₹{finalPrice.toLocaleString('en-IN')}
          </span>
          {hasDiscount && (
            <span className="text-xs text-slate-400 line-through">
              ₹{product.price.toLocaleString('en-IN')}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenDetails(product, activeImgIdx)}
            className="px-2.5 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition cursor-pointer"
          >
            Details
          </button>
          <button
            disabled={product.stock === 0}
            onClick={() => onAddToCart(product, selectedSize)}
            className="group/btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-vibe-blue hover:bg-blue-700 rounded-xl disabled:bg-slate-300 transition cursor-pointer"
          >
            <ShoppingCart className="w-3.5 h-3.5 icon-pop group-hover/btn:scale-125" />
            {product.stock > 0 ? `Add (${product.stock})` : 'Out'}
          </button>
        </div>
      </div>
    </div>
  );
}

function matchesSmartSearch(product, rawQuery) {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const effectivePrice = getFinalProductPrice(product);
  let workingQuery = q;
  let maxPrice = Infinity;
  let minPrice = 0;

  const underMatch = workingQuery.match(/(?:under|below|less than|<=|<)\s*₹?\s*([\d,]+)/);
  if (underMatch) {
    maxPrice = Number(underMatch[1].replace(/,/g, ''));
    workingQuery = workingQuery.replace(underMatch[0], ' ');
  }

  const aboveMatch = workingQuery.match(/(?:above|over|more than|>=|>)\s*₹?\s*([\d,]+)/);
  if (aboveMatch) {
    minPrice = Number(aboveMatch[1].replace(/,/g, ''));
    workingQuery = workingQuery.replace(aboveMatch[0], ' ');
  }

  if (effectivePrice > maxPrice || effectivePrice < minPrice) return false;

  const tagsText = (product.hashtags || []).map((t) => `#${t} ${t}`).join(' ');
  const fullText = `${product.title} ${product.category} ${product.description} ${tagsText} ${
    product.seller?.storeName || ''
  }`.toLowerCase();
  const compactText = fullText.replace(/[\s#-]+/g, '');

  const stopWords = new Set(['with', 'and', 'but', 'for', 'the', 'in', 'of', 'rs', 'inr']);
  const tokens = workingQuery
    .replace(/[#]/g, '')
    .split(/[\s,]+/)
    .filter((w) => w && !stopWords.has(w));

  return tokens.every((token) => fullText.includes(token) || compactText.includes(token));
}

export default function CustomerPortal() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart, totalItems } = useCart();

  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSlide, setActiveSlide] = useState(0);
  const [orders, setOrders] = useState([]);
  const [detailModal, setDetailModal] = useState({ product: null, index: 0, size: '' });
  const [cartToast, setCartToast] = useState(null);

  const topDealsRef = useRef(null);
  const toastTimerRef = useRef(null);

  const handleAddToCartWithPopup = (product, size) => {
    addToCart(product, size);
    const label = size ? `${product.title} (${size})` : product.title;
    setCartToast({ id: Date.now(), title: label });

    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setCartToast(null);
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const fetchProducts = async () => {
    const { data } = await API.get('/customer/products');
    setProducts(data);
  };

  const fetchOrders = async () => {
    if (user?.role === 'customer') {
      const { data } = await API.get('/customer/orders');
      setOrders(data);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchOrders();
  }, [user]);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const popularTags = [
    ...new Set(
      products.flatMap((p) => [
        ...(p.hashtags || []),
        ...(p.description?.match(/#[a-zA-Z0-9_-]+/g) || []).map((t) => t.slice(1).toLowerCase()),
      ])
    ),
  ].slice(0, 8);

  const filteredProducts = products.filter((p) => {
    const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
    return matchesCategory && matchesSmartSearch(p, searchQuery);
  });

  const topDeals = [...products]
    .filter((p) => p.stock > 0)
    .sort((a, b) => getFinalProductPrice(a) - getFinalProductPrice(b))
    .slice(0, 10);

  const scrollTopDeals = (direction) => {
    if (!topDealsRef.current) return;
    const scrollAmount = direction === 'left' ? -320 : 320;
    topDealsRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
  };

  const modalImages = detailModal.product
    ? detailModal.product.images?.length > 0
      ? detailModal.product.images
      : [detailModal.product.imageUrl]
    : [];

  const currentSlide = HERO_SLIDES[activeSlide];

  return (
    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden shopvibe-bg">
      {/* Pop-up Toast when Added to Cart */}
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

      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="w-80 h-80 rounded-full bg-vibe-blue/10 blur-3xl -top-20 -left-20 absolute" />
        <div className="w-96 h-96 rounded-full bg-vibe-purple/10 blur-3xl top-40 -right-24 absolute" />
        <div className="w-80 h-80 rounded-full bg-vibe-coral/10 blur-3xl bottom-10 left-1/3 absolute" />

        <ShoppingBasket className="pointer-events-auto icon-pop w-14 h-14 text-emerald-600/25 hover:text-emerald-600/85 absolute top-24 left-6" />
        <Laptop className="pointer-events-auto icon-pop w-14 h-14 text-vibe-blue/25 hover:text-vibe-blue/85 absolute top-64 right-8" />
        <Sparkles className="pointer-events-auto icon-pop w-12 h-12 text-vibe-purple/25 hover:text-vibe-purple/85 absolute bottom-48 left-10" />
        <Truck className="pointer-events-auto icon-pop w-14 h-14 text-vibe-coral/25 hover:text-vibe-coral/85 absolute bottom-20 right-12" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto p-6 md:p-8 space-y-8">
        {/* Top Seller CTA Banner + Separate Cart Page Link */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 rounded-2xl bg-gradient-to-r from-vibe-blue via-vibe-purple to-vibe-coral text-white shadow-sm">
          <div>
            <p className="font-bold text-lg">Want to sell your products on ShopVibe?</p>
            <p className="text-sm text-white/90">
              Open your store in minutes and reach thousands of shoppers.
            </p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <Link
              to="/cart"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold text-xs sm:text-sm rounded-xl shadow transition whitespace-nowrap"
            >
              <ShoppingCart className="w-4 h-4" />
              Cart ({totalItems})
            </Link>
            {user && (
              <Link
                to="/account"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm rounded-xl border border-white/30 transition whitespace-nowrap"
              >
                <UserCircle className="w-4 h-4 icon-pop" />
                Profile &amp; Addresses
              </Link>
            )}
            <Link
              to={user?.role === 'seller' ? '/seller' : '/auth?role=seller'}
              className="px-5 py-2.5 bg-white text-vibe-purple font-bold text-sm rounded-xl shadow hover:bg-slate-100 transition whitespace-nowrap"
            >
              {user?.role === 'seller' ? 'Go to Seller Portal →' : 'Become a Seller →'}
            </Link>
          </div>
        </div>

        {/* Category Tiles */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-800">Shop by Category</h2>
            {selectedCategory !== 'All' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('All')}
                className="text-xs font-bold text-vibe-purple hover:underline cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12 gap-2.5">
            {CATEGORY_ITEMS.map(({ name, shortLabel, icon: IconComponent, color }) => {
              const isSelected = selectedCategory === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setSelectedCategory(name)}
                  className={`group/tile flex flex-col items-center justify-center p-3 rounded-2xl border text-center transition cursor-pointer ${
                    isSelected
                      ? 'bg-purple-50/90 border-vibe-purple ring-2 ring-vibe-purple/20 shadow-xs'
                      : 'bg-white/90 backdrop-blur-xs border-slate-200/80 hover:border-vibe-purple/50 hover:shadow-xs'
                  }`}
                >
                  <div
                    className={`icon-pop w-10 h-10 rounded-xl flex items-center justify-center mb-1.5 ${
                      isSelected ? 'bg-vibe-purple text-white' : color
                    }`}
                  >
                    <IconComponent className="w-5 h-5" />
                  </div>
                  <span
                    className={`text-[11px] font-bold leading-tight ${
                      isSelected ? 'text-vibe-purple' : 'text-slate-700'
                    }`}
                  >
                    {shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Explore Products Search + Filter Pills */}
        <div id="catalog-section" className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-extrabold text-slate-900">
                {selectedCategory === 'All' ? 'Explore Products' : selectedCategory}
              </h1>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-white/90 border border-slate-200 text-slate-600">
                {filteredProducts.length} items
              </span>
            </div>

            <div className="relative w-full md:w-[28rem]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder='Try: "laptop under 30000 8 gb ram 500 gb ssd" or #8gbram'
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-9 py-2.5 bg-white/95 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-vibe-purple shadow-2xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {popularTags.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 shrink-0">
                <Hash className="w-3.5 h-3.5 text-vibe-purple icon-pop" /> Trending Specs:
              </span>
              {popularTags.map((tag) => {
                const hashLabel = `#${tag}`;
                const isActive = searchQuery.toLowerCase().includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSearchQuery(isActive ? '' : hashLabel)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
                      isActive
                        ? 'bg-vibe-purple text-white border-vibe-purple'
                        : 'bg-purple-50/80 text-vibe-purple border-purple-200 hover:bg-purple-100'
                    }`}
                  >
                    {hashLabel}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            {CATEGORY_ITEMS.map(({ name, icon: IconComponent }) => {
              const isSelected = selectedCategory === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setSelectedCategory(name)}
                  className={`group/pill inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-r from-vibe-blue to-vibe-purple text-white shadow-sm'
                      : 'bg-white/90 text-slate-600 border border-slate-200 hover:border-vibe-purple hover:text-vibe-purple'
                  }`}
                >
                  <IconComponent className="w-3.5 h-3.5 icon-pop group-hover/pill:scale-125" />
                  {name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hero Slider */}
        <div className="relative group rounded-2xl overflow-hidden shadow-md">
          <div
            className={`p-6 md:px-12 md:py-7 bg-gradient-to-r ${currentSlide.gradient} text-white transition-all duration-500 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-h-[148px]`}
          >
            <div className="space-y-1.5 max-w-xl">
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${currentSlide.badgeBg}`}
              >
                <Tag className="w-3 h-3 icon-pop" /> {currentSlide.badge}
              </span>
              <h2 className="text-2xl md:text-3xl font-extrabold leading-tight">
                {currentSlide.title}
              </h2>
              <p className="text-xs sm:text-sm text-white/90">{currentSlide.subtitle}</p>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedCategory(currentSlide.targetCategory);
                setSearchQuery(currentSlide.targetQuery);
                document.getElementById('product-grid')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`px-5 py-2.5 font-extrabold text-xs sm:text-sm rounded-xl shadow transition whitespace-nowrap cursor-pointer w-fit ${currentSlide.ctaBg}`}
            >
              {currentSlide.ctaText}
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              setActiveSlide((prev) => (prev === 0 ? HERO_SLIDES.length - 1 : prev - 1))
            }
            aria-label="Previous slide"
            className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 text-slate-800 flex items-center justify-center shadow opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)}
            aria-label="Next slide"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 text-slate-800 flex items-center justify-center shadow opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div className="absolute bottom-2.5 inset-x-0 flex justify-center gap-1.5">
            {HERO_SLIDES.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveSlide(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === activeSlide ? 'w-5 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Top Deals */}
        {topDeals.length > 0 && (
          <div className="bg-white/95 backdrop-blur-xs p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="icon-pop w-8 h-8 rounded-xl bg-orange-100 text-vibe-coral flex items-center justify-center">
                  <Flame className="w-4 h-4 fill-current" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 leading-none">Top Deals</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Best value picks across ShopVibe stores
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollTopDeals('left')}
                  aria-label="Scroll Top Deals left"
                  className="w-8 h-8 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center transition cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollTopDeals('right')}
                  aria-label="Scroll Top Deals right"
                  className="w-8 h-8 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center transition cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSearchQuery('');
                    document.getElementById('product-grid')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="text-xs font-bold text-vibe-purple hover:underline ml-1 cursor-pointer"
                >
                  See All →
                </button>
              </div>
            </div>

            <div ref={topDealsRef} className="flex gap-4 overflow-x-auto pb-2 scroll-smooth">
              {topDeals.map((deal) => {
                const dealPrice = getFinalProductPrice(deal);
                const hasDealDiscount = Number(deal.discountPercentage || 0) > 0;
                const badgePct = hasDealDiscount
                  ? deal.discountPercentage
                  : Math.round(
                      ((Math.round(deal.price * 1.2) - deal.price) / Math.round(deal.price * 1.2)) *
                        100
                    );

                return (
                  <div
                    key={`deal-${deal._id}`}
                    onClick={() =>
                      setDetailModal({
                        product: deal,
                        index: 0,
                        size: deal.sizes?.[0] || '',
                      })
                    }
                    className="w-52 shrink-0 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-white hover:shadow-md transition p-3 flex flex-col justify-between cursor-pointer group"
                  >
                    <div>
                      <div className="relative h-32 rounded-lg overflow-hidden bg-white border border-slate-100 mb-2.5">
                        <img
                          src={deal.images?.[0] || deal.imageUrl}
                          alt={deal.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        {badgePct > 0 && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold">
                            {badgePct}% OFF
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-bold uppercase text-vibe-purple block">
                        {deal.category}
                      </span>
                      <h3 className="text-sm font-bold text-slate-800 truncate">{deal.title}</h3>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between">
                      <div>
                        <span className="text-base font-extrabold text-vibe-blue">
                          ₹{dealPrice.toLocaleString('en-IN')}
                        </span>
                        {hasDealDiscount && (
                          <span className="text-[11px] text-slate-400 line-through ml-1.5">
                            ₹{deal.price.toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddToCartWithPopup(deal, deal.sizes?.[0] || '');
                        }}
                        aria-label={`Add ${deal.title} to cart`}
                        className="icon-pop w-7 h-7 rounded-lg bg-vibe-purple hover:bg-purple-700 text-white flex items-center justify-center transition cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Full-Width Product Grid */}
        <div id="product-grid">
          {filteredProducts.length === 0 ? (
            <div className="p-10 bg-white/95 rounded-2xl border text-center space-y-2">
              <h3 className="text-lg font-bold text-slate-700">
                {products.length === 0 ? 'No products listed yet' : 'No matching products found'}
              </h3>
              <p className="text-sm text-slate-500">
                {products.length === 0
                  ? 'Click Become a Seller above to open a store and add products.'
                  : 'Try adjusting your price limit, #hashtags, or category filter.'}
              </p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-6">
              {filteredProducts.map((p) => (
                <ProductCard
                  key={p._id}
                  product={p}
                  onAddToCart={handleAddToCartWithPopup}
                  onOpenDetails={(product, index) =>
                    setDetailModal({
                      product,
                      index,
                      size: product.sizes?.[0] || '',
                    })
                  }
                  onTagClick={(tag) => setSearchQuery(tag)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Logged-in Customer Order History */}
        {user?.role === 'customer' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-slate-900">My Orders</h2>
              <Link to="/account" className="text-xs font-bold text-vibe-purple hover:underline">
                Profile &amp; Saved Addresses →
              </Link>
            </div>
            {orders.length === 0 ? (
              <p className="text-sm text-slate-500">No orders yet.</p>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {orders.map((order) => (
                  <div
                    key={order._id}
                    className="bg-white/95 p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3"
                  >
                    <div className="flex justify-between items-center text-sm font-bold border-b pb-2.5">
                      <span className="text-slate-700">Order #{order._id.slice(-6).toUpperCase()}</span>
                      <span className="text-vibe-blue">
                        Total: ₹{order.totalAmount.toLocaleString('en-IN')}
                      </span>
                    </div>
                    {order.items.map((item) => {
                      const currentStepIdx = ORDER_STEPS.indexOf(item.status);
                      return (
                        <div key={item._id} className="space-y-2 py-1">
                          <div className="flex justify-between text-sm">
                            <span className="font-semibold text-slate-800">
                              {item.title} (×{item.quantity})
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md uppercase text-[11px] font-bold ${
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
                                      idx <= currentStepIdx ? 'bg-emerald-500' : 'bg-slate-200'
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

        {/* Full Product Details Modal */}
        {detailModal.product && (
          <div
            onClick={() => setDetailModal({ product: null, index: 0, size: '' })}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-2xl grid grid-cols-1 md:grid-cols-2 gap-6 max-h-[90vh] overflow-y-auto"
            >
              <div className="space-y-3">
                <div className="relative bg-slate-100 rounded-2xl overflow-hidden h-72 sm:h-80 flex items-center justify-center border">
                  <img
                    src={modalImages[detailModal.index]}
                    alt={detailModal.product.title}
                    className="max-h-full max-w-full object-contain"
                  />
                  {modalImages.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setDetailModal((prev) => ({
                            ...prev,
                            index: prev.index === 0 ? modalImages.length - 1 : prev.index - 1,
                          }))
                        }
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 shadow flex items-center justify-center cursor-pointer"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDetailModal((prev) => ({
                            ...prev,
                            index: prev.index === modalImages.length - 1 ? 0 : prev.index + 1,
                          }))
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 shadow flex items-center justify-center cursor-pointer"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2 overflow-x-auto py-1">
                  {modalImages.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setDetailModal((prev) => ({ ...prev, index: idx }))}
                      className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition cursor-pointer ${
                        idx === detailModal.index
                          ? 'border-vibe-purple scale-105'
                          : 'border-transparent opacity-65 hover:opacity-100'
                      }`}
                    >
                      <img src={img} alt={`Thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold uppercase text-vibe-purple">
                        {detailModal.product.category}
                      </span>
                      <h2 className="text-2xl font-extrabold text-slate-900 mt-0.5">
                        {detailModal.product.title}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDetailModal({ product: null, index: 0, size: '' })}
                      className="p-2 rounded-full hover:bg-slate-100 text-slate-600 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span className="text-3xl font-extrabold text-vibe-blue">
                      ₹{getFinalProductPrice(detailModal.product).toLocaleString('en-IN')}
                    </span>
                    {Number(detailModal.product.discountPercentage || 0) > 0 && (
                      <>
                        <span className="text-base text-slate-400 line-through">
                          ₹{detailModal.product.price.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs font-extrabold px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">
                          {detailModal.product.discountPercentage}% OFF
                        </span>
                      </>
                    )}
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {detailModal.product.stock > 0
                        ? `${detailModal.product.stock} in stock`
                        : 'Out of stock'}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">
                    {detailModal.product.description}
                  </p>

                  {detailModal.product.hashtags?.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold text-slate-500">Specifications &amp; Tags:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {detailModal.product.hashtags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => {
                              setSearchQuery(`#${tag}`);
                              setDetailModal({ product: null, index: 0, size: '' });
                            }}
                            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-purple-50 text-vibe-purple border border-purple-200 hover:bg-vibe-purple hover:text-white transition cursor-pointer"
                          >
                            #{tag}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {detailModal.product.sizes?.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold text-slate-500">Select Size:</p>
                      <div className="flex gap-2">
                        {detailModal.product.sizes.map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setDetailModal((prev) => ({ ...prev, size: sz }))}
                            className={`w-10 h-10 rounded-xl text-xs font-bold border transition cursor-pointer ${
                              detailModal.size === sz
                                ? 'bg-vibe-purple text-white border-vibe-purple'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-vibe-purple'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5 text-xs text-slate-600">
                    <p className="flex items-center gap-2 font-medium">
                      <Truck className="w-4 h-4 text-vibe-purple icon-pop" />
                      Fast Delivery by 2–4 business days
                    </p>
                    <p className="flex items-center gap-2 font-medium">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 icon-pop" />
                      Sold by{' '}
                      {detailModal.product.seller?.storeName || detailModal.product.seller?.name}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t">
                  <button
                    type="button"
                    disabled={detailModal.product.stock === 0}
                    onClick={() => {
                      handleAddToCartWithPopup(detailModal.product, detailModal.size);
                      setDetailModal({ product: null, index: 0, size: '' });
                    }}
                    className="py-3 px-4 rounded-xl font-bold text-sm text-white bg-vibe-purple hover:opacity-95 disabled:bg-slate-300 transition cursor-pointer"
                  >
                    Add to Cart
                  </button>
                  <button
                    type="button"
                    disabled={detailModal.product.stock === 0}
                    onClick={() => {
                      addToCart(detailModal.product, detailModal.size);
                      setDetailModal({ product: null, index: 0, size: '' });
                      navigate('/cart');
                    }}
                    className="py-3 px-4 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-vibe-coral to-orange-600 hover:opacity-95 disabled:bg-slate-300 transition cursor-pointer"
                  >
                    Buy Now
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Customer Shopping AI Agent */}
      <CustomerAiAgent
        products={products}
        selectedCategory={selectedCategory}
        searchQuery={searchQuery}
        onApplySearch={setSearchQuery}
        onSelectCategory={setSelectedCategory}
        onAddToCart={handleAddToCartWithPopup}
        onOpenDetails={(product, index) =>
          setDetailModal({ product, index, size: product.sizes?.[0] || '' })
        }
      />
    </div>
  );
}