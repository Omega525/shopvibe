import { useEffect, useState, useRef } from 'react';
import {
  Camera,
  X,
  TrendingUp,
  Package,
  Clock,
  RotateCcw,
  Wallet,
  Pencil,
  Trash2,
  Plus,
  Minus,
  AlertTriangle,
  Search,
  MapPin,
  Mail,
  Phone,
  QrCode,
  CheckCircle2,
  Upload,
  FileJson,
  Percent,
} from 'lucide-react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { SAMPLE_TEST_PRODUCTS } from '../data/sampleTestProducts';
import SellerAiCopilot from '../components/SellerAiCopilot';

const CATEGORIES = [
  'Grocery',
  'Electronics',
  'Laptops & Computers',
  'Mobile & Accessories',
  'Fashion & Apparel',
  'Footwear',
  'Home & Kitchen',
  'Beauty & Personal Care',
  'Toys & Baby Products',
  'Sports & Fitness',
  'Books & Stationery',
];

const AVAILABLE_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const ORDER_STATUS_TABS = ['all', 'pending', 'processing', 'shipped', 'delivered', 'cancelled'];
const QUICK_SPEC_TAGS = [
  '#8GBRAM',
  '#16GBRAM',
  '#500GBSSD',
  '#1TBSSD',
  '#5G',
  '#Wireless',
  '#Organic',
  '#1YearWarranty',
];

export default function SellerPortal() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [bulkProgress, setBulkProgress] = useState('');

  // Seller Payment QR, UPI & WhatsApp Notification State
  const paymentStorageKey = `shopvibe_seller_payment_${user?.id || user?.email || 'default'}`;
  const [sellerPayment, setSellerPayment] = useState({
    upiId: '',
    qrCodeUrl: '',
    whatsappNumber: '',
  });
  const [paymentSavedNotice, setPaymentSavedNotice] = useState(false);

  // Inventory & Order Filters
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryCategory, setInventoryCategory] = useState('All');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');

  // Edit mode state (null = Add mode)
  const [editingProductId, setEditingProductId] = useState(null);
  const [existingImages, setExistingImages] = useState([]);

  const [form, setForm] = useState({
    title: '',
    category: 'Grocery',
    price: '',
    discountPercentage: '',
    stock: '',
    description: '',
    hashtags: '',
  });
  const [selectedSizes, setSelectedSizes] = useState([]);
  const [imageFiles, setImageFiles] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);

  const formRef = useRef(null);

  const loadData = async () => {
    try {
      const [prodRes, ordRes] = await Promise.all([
        API.get('/seller/products'),
        API.get('/seller/orders'),
      ]);
      setProducts(prodRes.data);
      setOrders(ordRes.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (user) {
      try {
        const saved = JSON.parse(localStorage.getItem(paymentStorageKey) || '{}');
        setSellerPayment({
          upiId: saved.upiId || user.upiId || '',
          qrCodeUrl: saved.qrCodeUrl || user.paymentQrUrl || '',
          whatsappNumber: saved.whatsappNumber || user.whatsappNumber || user.phone || '',
        });
      } catch {}
    }
    if (user?.isApproved) loadData();
  }, [user, paymentStorageKey]);

  if (!user || user.role !== 'seller') {
    return <div className="p-8 text-red-600 font-semibold">Seller access only.</div>;
  }

  if (!user.isApproved) {
    return (
      <div className="max-w-lg mx-auto mt-16 p-6 bg-amber-50 border border-amber-200 rounded-2xl text-center">
        <h2 className="text-xl font-bold text-amber-800">Account Pending Admin Approval</h2>
        <p className="text-sm text-amber-700 mt-2">
          Log into the Admin portal to approve <strong>{user.storeName || user.name}</strong>, then
          re-login here.
        </p>
      </div>
    );
  }

  const handleQrFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const updated = { ...sellerPayment, qrCodeUrl: reader.result };
      setSellerPayment(updated);
      localStorage.setItem(paymentStorageKey, JSON.stringify(updated));
      setPaymentSavedNotice(true);
      setTimeout(() => setPaymentSavedNotice(false), 2500);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSellerPayment = async (e) => {
    e.preventDefault();
    localStorage.setItem(paymentStorageKey, JSON.stringify(sellerPayment));
    try {
      await API.patch('/seller/profile', {
        upiId: sellerPayment.upiId,
        whatsappNumber: sellerPayment.whatsappNumber,
      });
    } catch {
      // Fallback gracefully if /seller/profile route is not added yet
    }
    setPaymentSavedNotice(true);
    setTimeout(() => setPaymentSavedNotice(false), 2500);
  };

  // Bulk Upload Helper (Sample Test Products or JSON Batch)
  const uploadProductBatch = async (items) => {
    setBulkUploading(true);
    let created = 0;

    try {
      for (let idx = 0; idx < items.length; idx++) {
        const item = items[idx];
        setBulkProgress(`Uploading ${idx + 1}/${items.length}: ${item.title}...`);

        const formData = new FormData();
        formData.append('title', item.title);
        formData.append('category', CATEGORIES.includes(item.category) ? item.category : 'Grocery');
        formData.append('price', item.price);
        formData.append('discountPercentage', item.discountPercentage || 0);
        formData.append('stock', item.stock ?? 10);
        formData.append('description', item.description || item.title);
        formData.append(
          'hashtags',
          Array.isArray(item.hashtags)
            ? item.hashtags.map((t) => `#${String(t).replace(/^#/, '')}`).join(' ')
            : item.hashtags || ''
        );
        formData.append('sizes', JSON.stringify(item.sizes || []));

        const urls = Array.isArray(item.images) ? item.images : [];
        for (let i = 0; i < urls.length; i++) {
          const res = await fetch(urls[i]);
          const blob = await res.blob();
          const ext = (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
          const file = new File([blob], `bulk-${Date.now()}-${idx}-${i}.${ext}`, {
            type: blob.type || 'image/jpeg',
          });
          formData.append('images', file);
        }

        await API.post('/seller/products', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        created += 1;
      }

      alert(`Bulk upload complete! Added ${created} test products.`);
      loadData();
    } catch (err) {
      alert(
        `Uploaded ${created}/${items.length} products before error: ${
          err.response?.data?.message || err.message
        }`
      );
      loadData();
    } finally {
      setBulkUploading(false);
      setBulkProgress('');
    }
  };

  const handleBulkJsonImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed.products;
      if (!Array.isArray(list) || list.length === 0) {
        return alert('JSON must be a non-empty array of products.');
      }
      await uploadProductBatch(list);
    } catch {
      alert('Invalid JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadSampleJson = () => {
    const blob = new Blob([JSON.stringify(SAMPLE_TEST_PRODUCTS, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'shopvibe-sample-products.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalPhotoCount = existingImages.length + imageFiles.length;

  const resetForm = () => {
    imagePreviews.forEach((url) => URL.revokeObjectURL(url));
    setEditingProductId(null);
    setExistingImages([]);
    setImageFiles([]);
    setImagePreviews([]);
    setSelectedSizes([]);
    setForm({
      title: '',
      category: 'Grocery',
      price: '',
      discountPercentage: '',
      stock: '',
      description: '',
      hashtags: '',
    });
  };

  // Quick Inline Stock Adjustment (+/-)
  const handleQuickStockChange = async (product, delta) => {
    const nextStock = Math.max(0, product.stock + delta);
    if (nextStock === product.stock) return;

    setProducts((prev) =>
      prev.map((p) => (p._id === product._id ? { ...p, stock: nextStock } : p))
    );

    try {
      await API.patch(`/seller/products/${product._id}/stock`, { stock: nextStock });
    } catch (err) {
      loadData();
      alert(err.response?.data?.message || 'Failed to update stock');
    }
  };

  // Populate form when seller clicks Edit on an inventory item
  const handleStartEdit = (product) => {
    imagePreviews.forEach((url) => URL.revokeObjectURL(url));
    setEditingProductId(product._id);
    setForm({
      title: product.title,
      category: product.category,
      price: product.price,
      discountPercentage: product.discountPercentage ? String(product.discountPercentage) : '',
      stock: product.stock,
      description: product.description,
      hashtags: product.hashtags?.length
        ? product.hashtags.map((t) => `#${t}`).join(' ')
        : '',
    });
    setSelectedSizes(product.sizes || []);
    setExistingImages(
      product.images?.length ? product.images : product.imageUrl ? [product.imageUrl] : []
    );
    setImageFiles([]);
    setImagePreviews([]);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Delete product from inventory
  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`Delete "${product.title}" from your store?`)) return;
    try {
      await API.delete(`/seller/products/${product._id}`);
      if (editingProductId === product._id) resetForm();
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete product');
    }
  };

  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    if (totalPhotoCount + files.length > 7) {
      alert('You can have a maximum of 7 images per product.');
      return;
    }

    setImageFiles((prev) => [...prev, ...files]);
    const newPreviews = files.map((file) => URL.createObjectURL(file));
    setImagePreviews((prev) => [...prev, ...newPreviews]);
  };

  const removeExistingImage = (index) => {
    setExistingImages((prev) => prev.filter((_, i) => i !== index));
  };

  const removeNewImage = (index) => {
    URL.revokeObjectURL(imagePreviews[index]);
    setImageFiles((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const toggleSize = (size) => {
    setSelectedSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
    );
  };

  const handleAddSpecTag = (tag) => {
    setForm((prev) => ({
      ...prev,
      hashtags: prev.hashtags.toLowerCase().includes(tag.toLowerCase())
        ? prev.hashtags
        : `${prev.hashtags} ${tag}`.trim(),
    }));
  };

  const handleSubmitProduct = async (e) => {
    e.preventDefault();
    if (totalPhotoCount < 2 || totalPhotoCount > 7) {
      return alert('Please include a minimum of 2 and maximum of 7 images for this product.');
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', form.title);
      formData.append('category', form.category);
      formData.append('price', form.price);
      formData.append('discountPercentage', form.discountPercentage || 0);
      formData.append('stock', form.stock);
      formData.append('description', form.description);
      formData.append('hashtags', form.hashtags);
      formData.append('sizes', JSON.stringify(selectedSizes));
      imageFiles.forEach((file) => formData.append('images', file));

      if (editingProductId) {
        formData.append('existingImages', JSON.stringify(existingImages));
        await API.put(`/seller/products/${editingProductId}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        alert('Product updated successfully!');
      } else {
        await API.post('/seller/products', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        alert('Product published to ShopVibe!');
      }

      resetForm();
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save product');
    } finally {
      setSubmitting(false);
    }
  };

  const updateStatus = async (orderId, itemId, status) => {
    await API.patch(`/seller/orders/${orderId}/items/${itemId}`, { status });
    loadData();
  };

  const sellerItems = orders.flatMap((o) =>
    o.items
      .filter((i) => i.seller === user.id)
      .map((i) => ({
        ...i,
        orderId: o._id,
        createdAt: o.createdAt,
        shippingAddress: o.shippingAddress,
        customerName: o.customer?.name || `${o.guestInfo?.name || 'Guest'} (Guest)`,
        customerEmail: o.customer?.email || o.guestInfo?.email || '',
      }))
  );

  const totalSales = sellerItems
    .filter((i) => i.status !== 'cancelled')
    .reduce((sum, i) => sum + i.price * i.quantity, 0);
  const pendingCount = sellerItems.filter((i) => ['pending', 'processing'].includes(i.status)).length;
  const cancelledCount = sellerItems.filter((i) => i.status === 'cancelled').length;

  const commissionRate = Number(user?.commissionRate ?? 8);
  const commissionAmount = Math.round(totalSales * (commissionRate / 100));
  const netEarnings = Math.max(0, totalSales - commissionAmount);

  const filteredProducts = products.filter((p) => {
    const matchesCat = inventoryCategory === 'All' || p.category === inventoryCategory;
    const q = inventorySearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      (p.hashtags || []).some((t) => `#${t}`.includes(q) || t.includes(q));
    return matchesCat && matchesQuery;
  });

  const filteredOrders = sellerItems.filter((item) => {
    const matchesStatus = orderStatusFilter === 'all' || item.status === orderStatusFilter;
    const q = orderSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.customerName.toLowerCase().includes(q) ||
      item.orderId.toLowerCase().includes(q) ||
      item.shippingAddress?.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const lowStockCount = products.filter((p) => p.stock < 5).length;

  return (
    <div className="max-w-7xl mx-auto p-6 md:p-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-vibe-purple">
            Seller Business Center
          </span>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900">
            {user.storeName || `${user.name}'s Store`}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {lowStockCount > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full bg-amber-100 text-amber-800">
              <AlertTriangle className="w-3.5 h-3.5" />
              {lowStockCount} Low Stock
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-700 w-fit">
            ● Verified Store Active
          </span>
        </div>
      </div>

      {/* Bulk Test Product Upload Bar */}
      <div className="bg-white p-5 rounded-2xl border border-purple-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="text-sm font-extrabold text-slate-900">
            Bulk Product Upload (Testing &amp; Batch Import)
          </h2>
          <p className="text-xs text-slate-500">
            Add {SAMPLE_TEST_PRODUCTS.length} sample products across categories in one click, or
            import a custom <strong>.json</strong> product list.
          </p>
          {bulkProgress && (
            <p className="text-xs font-bold text-vibe-purple pt-0.5">{bulkProgress}</p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={bulkUploading}
            onClick={() => uploadProductBatch(SAMPLE_TEST_PRODUCTS)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-vibe-blue to-vibe-purple hover:opacity-95 disabled:opacity-50 transition cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {bulkUploading
              ? 'Uploading Batch...'
              : `Seed ${SAMPLE_TEST_PRODUCTS.length} Test Products`}
          </button>

          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-purple-50 text-vibe-purple border border-purple-200 hover:bg-vibe-purple hover:text-white transition cursor-pointer">
            <FileJson className="w-3.5 h-3.5" />
            Import JSON
            <input
              type="file"
              accept="application/json,.json"
              disabled={bulkUploading}
              onChange={handleBulkJsonImport}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={handleDownloadSampleJson}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition cursor-pointer"
          >
            Sample JSON
          </button>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN (7 cols): Analytics, Payment QR & Order Alerts Setup, Inventory & Orders */}
        <div className="lg:col-span-7 space-y-6">
          {/* Total Sales Hero Banner */}
          <div className="p-6 rounded-2xl bg-gradient-to-r from-[#5B21B6] via-vibe-purple to-indigo-600 text-white shadow-md flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-purple-100">Total Sales</p>
              <p className="text-4xl font-extrabold mt-1">₹{totalSales.toLocaleString('en-IN')}</p>
              <p className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 mt-2">
                <TrendingUp className="w-4 h-4" /> Platform commission: {commissionRate}% (₹
                {commissionAmount.toLocaleString('en-IN')})
              </p>
            </div>
            <div className="flex items-end gap-2 h-16 px-2">
              <div className="w-2.5 h-6 bg-white/30 rounded-t" />
              <div className="w-2.5 h-10 bg-white/50 rounded-t" />
              <div className="w-2.5 h-8 bg-white/40 rounded-t" />
              <div className="w-2.5 h-14 bg-white/80 rounded-t" />
              <div className="w-2.5 h-16 bg-white rounded-t" />
            </div>
          </div>

          {/* KPI Stat Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="flex items-center justify-between text-slate-400 mb-1">
                <span className="text-xs font-medium text-slate-500">Orders</span>
                <Package className="w-4 h-4 text-vibe-blue" />
              </div>
              <p className="text-2xl font-extrabold text-slate-900">{sellerItems.length}</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="flex items-center justify-between text-slate-400 mb-1">
                <span className="text-xs font-medium text-slate-500">Pending</span>
                <Clock className="w-4 h-4 text-rose-500" />
              </div>
              <p className="text-2xl font-extrabold text-rose-600">{pendingCount}</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="flex items-center justify-between text-slate-400 mb-1">
                <span className="text-xs font-medium text-slate-500">Returns</span>
                <RotateCcw className="w-4 h-4 text-amber-500" />
              </div>
              <p className="text-2xl font-extrabold text-slate-900">{cancelledCount}</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="flex items-center justify-between text-slate-400 mb-1">
                <span className="text-xs font-medium text-slate-500">Fee ({commissionRate}%)</span>
                <Percent className="w-4 h-4 text-vibe-purple" />
              </div>
              <p className="text-xl font-extrabold text-vibe-purple">
                ₹{commissionAmount.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm col-span-2 sm:col-span-1">
              <div className="flex items-center justify-between text-slate-400 mb-1">
                <span className="text-xs font-medium text-slate-500">Earnings</span>
                <Wallet className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-xl font-extrabold text-emerald-600">
                ₹{netEarnings.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {/* Seller Payment QR Code, UPI & Order Alerts (Email + WhatsApp) */}
          <form
            onSubmit={handleSaveSellerPayment}
            className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-vibe-purple" />
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Store Payment QR, UPI &amp; Order Notifications
                  </h2>
                  <p className="text-xs text-slate-500">
                    Buyers pay via your UPI/QR; new orders notify you at{' '}
                    <strong>{user.email}</strong> and your WhatsApp number.
                  </p>
                </div>
              </div>
              {paymentSavedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Saved
                </span>
              )}
            </div>

            <div className="grid sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-7 space-y-2.5">
                <input
                  type="text"
                  placeholder="Store UPI ID (e.g., storename@ybl)"
                  className="w-full p-2.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-vibe-purple"
                  value={sellerPayment.upiId}
                  onChange={(e) =>
                    setSellerPayment({ ...sellerPayment, upiId: e.target.value })
                  }
                />

                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    placeholder="WhatsApp Number for Order Alerts (e.g., +919876543210)"
                    className="w-full pl-8 pr-2.5 py-2.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-vibe-purple"
                    value={sellerPayment.whatsappNumber || ''}
                    onChange={(e) =>
                      setSellerPayment({ ...sellerPayment, whatsappNumber: e.target.value })
                    }
                  />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <label className="px-3 py-2 rounded-xl text-xs font-bold bg-purple-50 text-vibe-purple border border-purple-200 hover:bg-vibe-purple hover:text-white transition cursor-pointer">
                    Upload Payment QR Image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleQrFileChange}
                      className="hidden"
                    />
                  </label>

                  {sellerPayment.qrCodeUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        const updated = { ...sellerPayment, qrCodeUrl: '' };
                        setSellerPayment(updated);
                        localStorage.setItem(paymentStorageKey, JSON.stringify(updated));
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-600 hover:text-white transition cursor-pointer"
                    >
                      Remove QR
                    </button>
                  )}

                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-vibe-purple hover:opacity-95 transition cursor-pointer"
                  >
                    Save Settings
                  </button>
                </div>
              </div>

              <div className="sm:col-span-5 flex flex-col items-center justify-center p-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 min-h-[136px]">
                {sellerPayment.qrCodeUrl ? (
                  <>
                    <img
                      src={sellerPayment.qrCodeUrl}
                      alt="Seller Payment QR Code"
                      className="w-28 h-28 object-contain rounded-lg bg-white border p-1"
                    />
                    <span className="text-[11px] font-semibold text-slate-600 mt-1">
                      Active Store QR
                    </span>
                  </>
                ) : (
                  <p className="text-[11px] text-slate-400 text-center">
                    No QR uploaded yet (auto-UPI QR will still generate from UPI ID)
                  </p>
                )}
              </div>
            </div>
          </form>

          {/* Active Inventory with Search, Category Filter, Low-Stock Warnings & Inline +/- Stock */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">
                Active Inventory ({filteredProducts.length}/{products.length})
              </h2>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search items or #tags..."
                    value={inventorySearch}
                    onChange={(e) => setInventorySearch(e.target.value)}
                    className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-vibe-purple w-36 sm:w-44"
                  />
                </div>
                <select
                  value={inventoryCategory}
                  onChange={(e) => setInventoryCategory(e.target.value)}
                  className="py-1.5 px-2.5 border border-slate-200 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-vibe-purple"
                >
                  <option value="All">All Categories</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">
                {products.length === 0
                  ? 'No products listed yet. Use the form or Seed Test Products above to add items.'
                  : 'No inventory items match your filter.'}
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {filteredProducts.map((p) => {
                  const isBeingEdited = editingProductId === p._id;
                  const isOutOfStock = p.stock === 0;
                  const isLowStock = p.stock > 0 && p.stock < 5;
                  const discountedPrice =
                    p.discountPercentage > 0
                      ? Math.round(p.price * (1 - p.discountPercentage / 100))
                      : p.price;

                  return (
                    <div
                      key={p._id}
                      className={`p-3.5 rounded-xl border transition space-y-3 ${
                        isBeingEdited
                          ? 'border-vibe-purple bg-purple-50/50 ring-1 ring-vibe-purple'
                          : isOutOfStock
                          ? 'border-rose-200 bg-rose-50/30'
                          : isLowStock
                          ? 'border-amber-200 bg-amber-50/30'
                          : 'border-slate-200/80 bg-slate-50/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={p.images?.[0] || p.imageUrl}
                            alt={p.title}
                            className="w-14 h-14 rounded-lg object-cover border bg-white shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-bold uppercase text-vibe-purple">
                                {p.category}
                              </span>
                              {isOutOfStock && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                                  Out of Stock
                                </span>
                              )}
                              {isLowStock && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                  <AlertTriangle className="w-2.5 h-2.5" /> Low Stock
                                </span>
                              )}
                            </div>
                            <p className="text-sm font-bold text-slate-800 truncate">{p.title}</p>
                            <div className="text-xs font-semibold text-slate-600 flex items-center flex-wrap gap-1.5">
                              <span>₹{discountedPrice.toLocaleString('en-IN')}</span>
                              {p.discountPercentage > 0 && (
                                <>
                                  <span className="line-through text-slate-400 font-normal">
                                    ₹{p.price.toLocaleString('en-IN')}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                                    {p.discountPercentage}% OFF
                                  </span>
                                </>
                              )}
                              <span>• {p.images?.length || 1} photos</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(p)}
                            title="Edit product"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 hover:border-vibe-purple hover:text-vibe-purple transition cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p)}
                            title="Delete product"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-600 hover:text-white transition cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </button>
                        </div>
                      </div>

                      {p.hashtags?.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {p.hashtags.slice(0, 4).map((tag) => (
                            <span
                              key={tag}
                              className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-purple-100/70 text-vibe-purple"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/70">
                        <span className="text-xs font-medium text-slate-500">Quick Stock:</span>
                        <div className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-1.5 py-0.5">
                          <button
                            type="button"
                            onClick={() => handleQuickStockChange(p, -1)}
                            disabled={p.stock === 0}
                            aria-label="Decrease stock"
                            className="p-1 text-slate-600 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span
                            className={`text-xs font-extrabold min-w-[2.2rem] text-center ${
                              isOutOfStock
                                ? 'text-rose-600'
                                : isLowStock
                                ? 'text-amber-700'
                                : 'text-slate-800'
                            }`}
                          >
                            {p.stock} left
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuickStockChange(p, 1)}
                            aria-label="Increase stock"
                            className="p-1 text-slate-600 hover:text-emerald-600 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Orders with Status Filter Tabs, Search & Shipping Address Details */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">
                Recent Orders ({filteredOrders.length})
              </h2>
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search order, buyer, city..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-vibe-purple"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {ORDER_STATUS_TABS.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setOrderStatusFilter(status)}
                  className={`px-3 py-1 rounded-full text-xs font-bold capitalize whitespace-nowrap transition cursor-pointer ${
                    orderStatusFilter === status
                      ? 'bg-vibe-purple text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            {filteredOrders.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">
                {sellerItems.length === 0
                  ? 'No customer orders yet.'
                  : `No ${orderStatusFilter === 'all' ? '' : orderStatusFilter} orders match your search.`}
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredOrders.map((item) => (
                  <div
                    key={item._id}
                    className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-400">
                          #{item.orderId.slice(-6).toUpperCase()}
                        </span>
                        <span className="font-bold text-sm text-slate-800">
                          {item.title} × {item.quantity}
                        </span>
                      </div>

                      <p className="text-xs font-medium text-slate-600">
                        Buyer: <span className="font-semibold">{item.customerName}</span>
                        {item.customerEmail && (
                          <span className="inline-flex items-center gap-1 text-slate-400 ml-2">
                            <Mail className="w-3 h-3" /> {item.customerEmail}
                          </span>
                        )}
                      </p>

                      {item.shippingAddress && (
                        <p className="inline-flex items-start gap-1 text-xs text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                          <MapPin className="w-3.5 h-3.5 text-vibe-purple shrink-0 mt-0.5" />
                          <span>Ship to: {item.shippingAddress}</span>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                      <span className="font-bold text-sm text-slate-900">
                        ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                      </span>
                      <select
                        value={item.status}
                        onChange={(e) => updateStatus(item.orderId, item._id, e.target.value)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase border cursor-pointer ${
                          item.status === 'delivered'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : item.status === 'shipped'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : item.status === 'cancelled'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        <option value="pending">Pending</option>
                        <option value="processing">Processing</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): Add / Edit Product Form */}
        <form
          ref={formRef}
          onSubmit={handleSubmitProduct}
          className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4 sticky top-20"
        >
          <div className="flex items-center justify-between border-b pb-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                {editingProductId ? 'Edit Product' : 'Add Product'}
              </h2>
              {editingProductId && (
                <p className="text-xs text-vibe-purple font-medium">Editing active listing</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">
                {totalPhotoCount}/7 Photos (Min 2)
              </span>
              {editingProductId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>

          {/* Multi-Image Upload Box (Min 2, Max 7) */}
          <div>
            <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-purple-300 rounded-2xl bg-purple-50/40 hover:bg-purple-50 transition cursor-pointer">
              <div className="w-10 h-10 rounded-full bg-vibe-purple text-white flex items-center justify-center mb-2 shadow-sm">
                <Camera className="w-5 h-5" />
              </div>
              <span className="text-sm font-bold text-vibe-purple">
                {editingProductId ? 'Add More Product Images' : 'Upload Product Images'}
              </span>
              <span className="text-xs text-slate-500 mt-0.5">(Minimum 2, up to 7 images total)</span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageChange}
                className="hidden"
              />
            </label>

            {(existingImages.length > 0 || imagePreviews.length > 0) && (
              <div className="grid grid-cols-4 gap-2.5 mt-3">
                {existingImages.map((src, idx) => (
                  <div
                    key={`existing-${idx}`}
                    className="relative group aspect-square rounded-xl overflow-hidden border"
                  >
                    <img src={src} alt={`Saved ${idx + 1}`} className="w-full h-full object-cover" />
                    {idx === 0 && (
                      <span className="absolute bottom-1 left-1 text-[9px] font-bold bg-black/70 text-white px-1.5 py-0.5 rounded">
                        Cover
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeExistingImage(idx)}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center opacity-90 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}

                {imagePreviews.map((src, idx) => (
                  <div
                    key={`new-${idx}`}
                    className="relative group aspect-square rounded-xl overflow-hidden border border-vibe-purple"
                  >
                    <img src={src} alt={`New ${idx + 1}`} className="w-full h-full object-cover" />
                    {existingImages.length === 0 && idx === 0 && (
                      <span className="absolute bottom-1 left-1 text-[9px] font-bold bg-black/70 text-white px-1.5 py-0.5 rounded">
                        Cover
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeNewImage(idx)}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center opacity-90 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Product Name */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Product Name</label>
            <input
              type="text"
              placeholder="e.g., Organic Basmati Rice / Gaming Laptop"
              required
              className="w-full p-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-vibe-purple"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          {/* Category Dropdown */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Category</label>
            <select
              className="w-full p-2.5 border rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-vibe-purple"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Price, Discount (%) & Stock Row */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Price (₹)</label>
              <input
                type="number"
                placeholder="499"
                min="1"
                required
                className="w-full p-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-vibe-purple"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Discount (%)</label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  maxLength={2}
                  className="w-full p-2.5 pr-7 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-vibe-purple"
                  value={form.discountPercentage}
                  onChange={(e) => {
                    const digitsOnly = e.target.value.replace(/[^0-9]/g, '');
                    const clamped =
                      digitsOnly === '' ? '' : String(Math.min(99, Number(digitsOnly)));
                    setForm({ ...form, discountPercentage: clamped });
                  }}
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-extrabold text-vibe-purple pointer-events-none">
                  %
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Stock</label>
              <input
                type="number"
                placeholder="100"
                min="0"
                required
                className="w-full p-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-vibe-purple"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
              />
            </div>
          </div>

          {/* Live Customer Price Preview when Discount > 0 */}
          {Number(form.price) > 0 && Number(form.discountPercentage) > 0 && (
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
              <span className="font-semibold text-emerald-800">
                Customer Price ({form.discountPercentage}% OFF):
              </span>
              <span className="font-extrabold text-emerald-700">
                ₹
                {Math.round(
                  Number(form.price) * (1 - Number(form.discountPercentage) / 100)
                ).toLocaleString('en-IN')}{' '}
                <span className="line-through text-slate-400 font-normal ml-1">
                  ₹{Number(form.price).toLocaleString('en-IN')}
                </span>
              </span>
            </div>
          )}

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Description</label>
            <textarea
              rows={2}
              placeholder="Key specifications, weight, warranty, or highlights (you can also type #tags here)..."
              required
              className="w-full p-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-vibe-purple"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          {/* # Search Tags & Specifications */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-600">
                # Search Tags &amp; Specifications
              </label>
              <span className="text-[11px] text-slate-400">Helps buyers filter specs</span>
            </div>
            <input
              type="text"
              placeholder="e.g., #Laptop #8GBRAM #500GBSSD #IntelCorei5"
              className="w-full p-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-vibe-purple"
              value={form.hashtags}
              onChange={(e) => setForm({ ...form, hashtags: e.target.value })}
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {QUICK_SPEC_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleAddSpecTag(tag)}
                  className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-50 text-vibe-purple border border-purple-200 hover:bg-vibe-purple hover:text-white transition cursor-pointer"
                >
                  + {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Sizes */}
          {['Fashion & Apparel', 'Footwear', 'Sports & Fitness'].includes(form.category) && (
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Available Sizes</label>
              <div className="flex gap-2">
                {AVAILABLE_SIZES.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => toggleSize(size)}
                    className={`w-9 h-9 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      selectedSizes.includes(size)
                        ? 'bg-vibe-purple text-white border-vibe-purple'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-vibe-purple'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Submit / Save Changes Button */}
          <div className="flex gap-2.5">
            {editingProductId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-3 font-bold text-sm text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={submitting || totalPhotoCount < 2}
              className="flex-1 py-3 font-bold text-sm text-white rounded-xl bg-gradient-to-r from-[#5B21B6] to-vibe-purple shadow-sm hover:opacity-95 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting
                ? editingProductId
                  ? 'Saving Changes...'
                  : 'Uploading Product...'
                : totalPhotoCount < 2
                ? `Add ${2 - totalPhotoCount} More Photo(s) to ${editingProductId ? 'Save' : 'Submit'}`
                : editingProductId
                ? 'Save Changes'
                : 'Submit Product'}
            </button>
          </div>
        </form>
      </div>

      {/* Seller Operations AI Copilot */}
      <SellerAiCopilot
        storeName={user.storeName || `${user.name}'s Store`}
        products={products}
        totalSales={totalSales}
        commissionRate={commissionRate}
        commissionAmount={commissionAmount}
        netEarnings={netEarnings}
        pendingCount={pendingCount}
        cancelledCount={cancelledCount}
        currentForm={form}
        onApplyListingDraft={(draft) =>
          setForm((prev) => ({
            ...prev,
            title: prev.title || draft.title,
            description: draft.description,
            hashtags: draft.hashtags,
          }))
        }
      />
    </div>
  );
}