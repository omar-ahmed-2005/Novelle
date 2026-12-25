import { useEffect, useState } from "react";
import { compressImageFile } from "../../utils/compressImage";
import { useNavigate } from "react-router-dom";
import {
  getIdToken,
  getIdTokenResult,
  onAuthStateChanged,
  signOut,
} from "firebase/auth";

import {
  Plus,
  Search,
  RefreshCw,
  Package,
  Edit,
  Eye,
  EyeOff,
  X,
  Save,
  ArrowLeft,
  Trash2,
} from "lucide-react";

import { auth } from "../../firebase/firebase";
import {
  findCategoryNode,
  getProductCategoryPath,
  categoryPathLabel,
} from "../../data/categories";

import { API_BASE } from "../../config/api";
import { useCategories } from "../../hooks/useCategories";
import { exportCsv } from "../../utils/exportCsv";

const API_URL = `${API_BASE}/api/products`;

const initialForm = {
  name: "",
  nameAr: "",
  price: "",
  categoryPath: [],
  description: "",
  descriptionAr: "",
  stock: "0",
  discount: "0",
  image: "",
  images: [],
  isBestSeller: false,
  isNew: false,
  sizes: [],
  customId: "",
  sortOrder: "0",
};

const newSizeRow = () => ({
  id: `size-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  label: "",
  price: "",
  stock: "0",
});

export default function AdminProducts() {
  const categoryTree = useCategories();
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [selected, setSelected] = useState([]);
  const [bulkDiscount, setBulkDiscount] = useState("30");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkPrice, setBulkPrice] = useState("");
  const [bulkStock, setBulkStock] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterStock, setFilterStock] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  const applyBulk = async (updates, label) => {
    if (!selected.length) return;
    setBulkBusy(true); setError(""); setSuccess("");
    try {
      const token = await getAdminToken();
      const response = await fetch(`${API_URL}/bulk`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ productCodes: selected, updates }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "معرفتش أعدّل.");
      setSuccess(`${label} لـ ${data.updated} منتج ✅`);
      setSelected([]);
      await fetchProducts();
    } catch (err) { setError(err.message); }
    finally { setBulkBusy(false); }
  };

  const toggleSelected = (code) =>
    setSelected((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));

  const duplicateProduct = async (product) => {
    if (!window.confirm(`تنسخ «${product.nameAr || product.name}» كمنتج جديد؟`)) return;
    try {
      const token = await getAdminToken();
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: `${product.name} (Copy)`,
          nameAr: product.nameAr ? `${product.nameAr} (نسخة)` : "",
          price: product.price,
          category: product.category,
          categoryPath: getProductCategoryPath(product),
          description: product.description || "",
          descriptionAr: product.descriptionAr || "",
          stock: product.stock || 0,
          discount: product.discount || 0,
          image: product.image || "",
          images: Array.isArray(product.images) && product.images.length ? product.images : product.image ? [product.image] : [],
          isBestSeller: product.isBestSeller === true,
          isNew: product.isNew === true,
          sizes: product.sizes || [],
          sortOrder: 0,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "معرفتش أنسخ المنتج.");
      setSuccess(`اتنسخ المنتج، الـ ID الجديد ${data.product.productCode} ✅ عدّل اسمه وصورته براحتك.`);
      await fetchProducts();
    } catch (err) { setError(err.message); }
  };

  const importProducts = async (file) => {
    if (!file) return;
    try {
      const items = JSON.parse(await file.text());
      if (!Array.isArray(items) || !items.length) throw new Error("الملف مش فيه منتجات.");
      const token = await getAdminToken();
      let done = 0;
      for (const item of items) {
        const response = await fetch(API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(item),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || `معرفتش أضيف ${item.nameAr || item.name}`);
        done += 1;
        setSuccess(`بضيف المنتجات... ${done} من ${items.length}`);
      }
      setSuccess(`اتضاف ${done} منتج جديد ✅`);
      await fetchProducts();
    } catch (err) { setError(err.message); }
  };

  const exportProducts = () => {
    exportCsv("novelle-products.csv", [
      ["الكود", "الاسم", "الاسم بالعربي", "التصنيف", "السعر", "الخصم %", "المخزون", "الحالة"],
      ...filteredProducts.map((p) => [p.productCode, p.name, p.nameAr || "", (p.categoryPath || []).join("/"), p.price, p.discount || 0, p.stock ?? 0, p.active ? "ظاهر" : "مخفي"]),
    ]);
  };

  const applyBulkDiscount = async () => {
    if (!selected.length) return;
    setBulkBusy(true); setError(""); setSuccess("");
    try {
      const token = await getAdminToken();
      const response = await fetch(`${API_URL}/bulk-discount`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ productCodes: selected, discount: Number(bulkDiscount) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "معرفتش أعدّل الخصم.");
      setSuccess(`اتعدّل خصم ${data.updated} منتج لـ ${data.discount}% ✅`);
      setSelected([]);
      await fetchProducts();
    } catch (err) { setError(err.message); }
    finally { setBulkBusy(false); }
  };

  // Get Admin Token
  const getAdminToken = async () => {
    const user = auth.currentUser;

    if (!user) {
      navigate("/admin/login", {
        state: { from: "/admin/products" },
        replace: true,
      });

      return null;
    }

    const tokenResult = await getIdTokenResult(user, true);

    if (tokenResult.claims.admin !== true) {
      await signOut(auth);

      navigate("/admin/login", {
        state: { from: "/admin/products" },
        replace: true,
      });

      return null;
    }

    return getIdToken(user);
  };

  // Fetch Products
  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError("");

      const token = await getAdminToken();

      if (!token) return;

      const response = await fetch(`${API_URL}/admin/all`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load products.");
      }

      setProducts(data.products || []);
    } catch (err) {
      console.error("Fetch Products Error:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Wait for Firebase Auth before fetching products
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setLoading(false);

        navigate("/admin/login", {
          state: { from: "/admin/products" },
          replace: true,
        });

        return;
      }

      try {
        const tokenResult = await getIdTokenResult(user, true);

        if (tokenResult.claims.admin !== true) {
          await signOut(auth);

          navigate("/admin/login", {
            state: { from: "/admin/products" },
            replace: true,
          });

          setLoading(false);
          return;
        }

        await fetchProducts();
      } catch (err) {
        console.error("Authentication Error:", err);
        setError("Authentication failed. Please login again.");
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Handle Form Changes
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  // اختيار التصنيف مستوى مستوى: براويز -> ديني -> قرآن.
  // تغيير مستوى بيمسح اللي تحته، والمنتج بيظهر تلقائيًا في مكانه.
  const handleCategoryChange = (level, value) => {
    setForm((previous) => ({
      ...previous,
      categoryPath: value
        ? [...previous.categoryPath.slice(0, level), value]
        : previous.categoryPath.slice(0, level),
    }));
  };

  // المقاسات: كل مقاس بسعره ومخزونه، وتقدر تزود وتشيل على مزاجك.
  // لو فيه مقاسات، سعر المنتج = أقل سعر مقاس والمخزون = المجموع (بيتحسب في السيرفر).
  const addSizeRow = () => {
    setForm((previous) => ({
      ...previous,
      sizes: [...previous.sizes, newSizeRow()],
    }));
  };

  const removeSizeRow = (index) => {
    setForm((previous) => ({
      ...previous,
      sizes: previous.sizes.filter((_, i) => i !== index),
    }));
  };

  const handleSizeChange = (index, field, value) => {
    setForm((previous) => ({
      ...previous,
      sizes: previous.sizes.map((size, i) =>
        i === index ? { ...size, [field]: value } : size
      ),
    }));
  };

  const hasFormSizes = form.sizes.length > 0;
  const derivedPrice = hasFormSizes
    ? Math.min(...form.sizes.map((size) => Number(size.price) || 0))
    : null;
  const derivedStock = hasFormSizes
    ? form.sizes.reduce(
        (total, size) => total + (Number(size.stock) || 0),
        0
      )
    : null;

  // مستويات التصنيف اللي تظهر في الفورم حسب الاختيار الحالي
  const categoryLevels = [categoryTree];
  for (let level = 0; level < form.categoryPath.length; level += 1) {
    const node = findCategoryNode(form.categoryPath.slice(0, level + 1), categoryTree);
    if (node?.children?.length) categoryLevels.push(node.children);
  }

  // Open Add Product Form
  const openAddForm = () => {
    setEditingProduct(null);
    setForm({ ...initialForm, sizes: [] });
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // Open Edit Product Form
  const openEditForm = (product) => {
    setEditingProduct(product);

    setForm({
      name: product.name || "",
      nameAr: product.nameAr || "",
      price: String(product.price ?? ""),
      categoryPath: getProductCategoryPath(product),
      description: product.description || "",
      descriptionAr: product.descriptionAr || "",
      stock: String(product.stock ?? 0),
      discount: String(product.discount ?? 0),
      sortOrder: String(product.sortOrder ?? 0),
      image: product.image || "",
      images: Array.isArray(product.images) && product.images.length
        ? product.images
        : product.image ? [product.image] : [],
      isBestSeller: product.isBestSeller === true,
      isNew: product.isNew === true,
      sizes: Array.isArray(product.sizes)
        ? product.sizes.map((size) => ({
            id: size.id,
            label: size.label || "",
            price: String(size.price ?? ""),
            stock: String(size.stock ?? 0),
          }))
        : [],
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // Add or Update Product
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const token = await getAdminToken();

      if (!token) return;

      // التحقق من المقاسات قبل الإرسال
      const cleanSizes = form.sizes.map((size) => ({
        id: size.id,
        label: size.label.trim(),
        price: Number(size.price),
        stock: Number(size.stock),
      }));

      const sizeLabels = cleanSizes.map((size) =>
        size.label.toLowerCase()
      );

      if (
        cleanSizes.some(
          (size) =>
            !size.label ||
            !Number.isFinite(size.price) ||
            size.price < 0 ||
            !Number.isInteger(size.stock) ||
            size.stock < 0
        ) ||
        new Set(sizeLabels).size !== sizeLabels.length
      ) {
        setError(
          "راجع المقاسات: كل مقاس لازم له اسم وسعر ومخزون صحيح، ومن غير تكرار."
        );
        setSaving(false);
        return;
      }

      const productData = {
        name: form.name.trim(),
        nameAr: form.nameAr.trim(),
        price:
          cleanSizes.length > 0
            ? Math.min(...cleanSizes.map((size) => size.price))
            : Number(form.price),
        category: form.categoryPath[0] || "",
        categoryPath: form.categoryPath,
        description: form.description.trim(),
        descriptionAr: form.descriptionAr.trim(),
        stock:
          cleanSizes.length > 0
            ? cleanSizes.reduce((total, size) => total + size.stock, 0)
            : Number(form.stock),
        discount: Number(form.discount),
        image: (form.images[0] || form.image || "").trim(),
        images: form.images.slice(0, 8),
        isBestSeller: form.isBestSeller === true,
        isNew: form.isNew === true,
        sizes: cleanSizes,
        productCode: editingProduct ? undefined : form.customId.trim() || undefined,
        sortOrder: Number(form.sortOrder || 0),
      };

      const isEditing = Boolean(editingProduct);

      const url = isEditing
        ? `${API_URL}/${editingProduct.productCode}`
        : API_URL;

      const response = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(productData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to save product.");
      }

      setSuccess(
        isEditing
          ? "Product updated successfully!"
          : `Product created successfully! ID: ${data.product.productCode}`
      );

      setShowForm(false);
      setForm({ ...initialForm, sizes: [] });
      setEditingProduct(null);

      await fetchProducts();
    } catch (err) {
      console.error("Save Product Error:", err);
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Upload a product photo from the device. It is compressed hard in
  // the browser first (see utils/compressImage) because the photo is
  // stored with the product and sent with every store request.
  const [imageUrl, setImageUrl] = useState("");
  const handleImageFile = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    const room = 8 - form.images.length;
    if (room <= 0) { setError("أقصى عدد صور للمنتج 8 صور."); return; }
    try {
      const added = [];
      for (const file of files.slice(0, room)) {
        if (!file.type.startsWith("image/")) {
          setError("في ملف مش صورة، اختار صور JPG أو PNG بس.");
          continue;
        }
        added.push(await compressImageFile(file));
      }
      if (added.length) {
        setError("");
        setForm((previous) => {
          const images = [...previous.images, ...added].slice(0, 8);
          return { ...previous, images, image: images[0] || "" };
        });
      }
    } catch {
      setError("معرفتش أجهّز الصور، جرّب صور تانية.");
    }
  };

  const removeImageAt = (index) =>
    setForm((previous) => {
      const images = previous.images.filter((_, i) => i !== index);
      return { ...previous, images, image: images[0] || "" };
    });

  const addImageUrl = () => {
    const url = imageUrl.trim();
    if (!url) return;
    if (!/^https?:\/\//.test(url)) { setError("لينك الصورة لازم يبدأ بـ http."); return; }
    if (form.images.length >= 8) { setError("أقصى عدد صور للمنتج 8 صور."); return; }
    setForm((previous) => {
      const images = [...previous.images, url].slice(0, 8);
      return { ...previous, images, image: images[0] || "" };
    });
    setImageUrl("");
    setError("");
  };

  const deleteProduct = async (product) => {
    if (
      !window.confirm(
        `متأكد إنك عاوز تحذف "${product.nameAr || product.name}" نهائيًا؟ الحذف ده مش هيتراجع فيه.`
      )
    ) {
      return;
    }

    try {
      setError("");
      setSuccess("");

      const token = await getAdminToken();

      if (!token) return;

      const response = await fetch(`${API_URL}/${product.productCode}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to delete product");
      }

      setProducts((previous) =>
        previous.filter((item) => item.productCode !== product.productCode)
      );
      setSuccess("تم حذف المنتج نهائيًا.");
    } catch (err) {
      setError(err.message || "حصلت مشكلة أثناء حذف المنتج.");
    }
  };

  const toggleProductStatus = async (product) => {
    const action = product.active ? "hide" : "activate";

    if (!window.confirm(`Are you sure you want to ${action} this product?`)) {
      return;
    }

    try {
      setError("");
      setSuccess("");

      const token = await getAdminToken();

      if (!token) return;

      const response = await fetch(
        `${API_URL}/${product.productCode}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            active: !product.active,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to update product.");
      }

      setSuccess(
        product.active
          ? "Product hidden successfully."
          : "Product activated successfully."
      );

      await fetchProducts();
    } catch (err) {
      setError(err.message);
    }
  };

  // Search Products
  const filteredProducts = products.filter((product) => {
    const value = search.toLowerCase();
    const matchesSearch =
      product.name?.toLowerCase().includes(value) ||
      product.nameAr?.toLowerCase().includes(value) ||
      product.productCode?.toLowerCase().includes(value);
    const path = getProductCategoryPath(product);
    const matchesCategory = !filterCategory || path[0] === filterCategory;
    const stock = Number(product.stock ?? 0);
    const matchesStock =
      filterStock === "all" ||
      (filterStock === "low" && stock > 0 && stock <= 5) ||
      (filterStock === "out" && stock === 0);
    const matchesStatus =
      filterStatus === "all" ||
      (filterStatus === "active" && product.active) ||
      (filterStatus === "hidden" && !product.active);
    return matchesSearch && matchesCategory && matchesStock && matchesStatus;
  });

  // Format Price
  const formatPrice = (price) =>
    `${Number(price || 0).toLocaleString("en-EG")} EGP`;

  return (
    <div className="admin-products-page">
      <style>{`
        .admin-products-page {
          min-height: 100vh;
          background: #202020;
          color: #f7f5f2;
          padding: 35px 5%;
          font-family: Arial, sans-serif;
        }

        .products-container {
          max-width: 1400px;
          margin: auto;
        }

        .products-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
          margin-bottom: 30px;
          flex-wrap: wrap;
        }

        .products-header h1 {
          font-size: 27px;
          margin: 0 0 8px;
        }

        .products-header p {
          color: #aaa;
          margin: 0;
          font-size: 14px;
        }

        .products-actions {
          display: flex;
          gap: 10px;
        }

        .products-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 11px 17px;
          border-radius: 8px;
          border: 1px solid #505050;
          background: #303030;
          color: white;
          cursor: pointer;
          font-size: 13px;
        }

        .products-btn-primary {
          background: #641e2b;
          border-color: #641e2b;
        }

        .products-btn:hover {
          background: #8b2635;
        }

        .products-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .products-summary {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 15px;
          margin-bottom: 25px;
        }

        .products-summary-card {
          padding: 22px;
          border: 1px solid #414141;
          background: #292929;
          border-radius: 11px;
        }

        .products-summary-card span {
          display: block;
          color: #aaa;
          font-size: 13px;
          margin-bottom: 12px;
        }

        .products-summary-card strong {
          font-size: 25px;
        }

        .products-toolbar {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 18px;
          background: #292929;
          border: 1px solid #414141;
          border-radius: 11px 11px 0 0;
        }

        .products-search {
          display: flex;
          align-items: center;
          gap: 10px;
          background: #202020;
          border: 1px solid #505050;
          border-radius: 8px;
          padding: 0 13px;
          height: 43px;
          flex: 1;
          color: #aaa;
        }

        .products-search input {
          background: transparent;
          border: none;
          outline: none;
          color: white;
          width: 100%;
        }

        .products-table-wrapper {
          overflow-x: auto;
          background: #292929;
          border: 1px solid #414141;
          border-top: none;
          border-radius: 0 0 11px 11px;
        }

        .products-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 900px;
        }

        .products-table th,
        .products-table td {
          padding: 16px 18px;
          text-align: left;
          border-bottom: 1px solid #414141;
          font-size: 13px;
        }

        .products-table th {
          color: #aaa;
          font-weight: 500;
          background: #252525;
        }

        .product-code {
          color: #c17b88;
          font-weight: bold;
        }

        .product-name {
          font-weight: bold;
          margin-bottom: 5px;
        }

        .product-arabic {
          color: #aaa;
          font-size: 12px;
        }

        .product-status {
          padding: 6px 10px;
          border-radius: 20px;
          font-size: 11px;
          font-weight: bold;
        }

        .product-active {
          background: rgba(76,175,128,.12);
          color: #4caf80;
        }

        .product-inactive {
          background: rgba(228,91,91,.12);
          color: #e45b5b;
        }

        .product-actions {
          display: flex;
          gap: 8px;
        }

        .product-icon-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 34px;
          height: 34px;
          border-radius: 7px;
          border: 1px solid #505050;
          background: #333;
          color: white;
          cursor: pointer;
        }

        .product-icon-btn:hover {
          background: #641e2b;
        }

        .product-delete-btn {
          color: #ff8585;
          border-color: rgba(228,91,91,.45);
        }

        .products-message {
          padding: 13px;
          margin-bottom: 15px;
          border-radius: 8px;
          font-size: 13px;
        }

        .products-error {
          background: rgba(220,50,50,.12);
          color: #ff8585;
        }

        .products-success {
          background: rgba(76,175,128,.12);
          color: #70d6a1;
        }

        .products-empty {
          text-align: center;
          padding: 55px;
          color: #aaa;
        }

        .product-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          background: rgba(0,0,0,.8);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
        }

        .product-modal {
          width: 100%;
          max-width: 650px;
          max-height: 90vh;
          overflow-y: auto;
          background: #292929;
          border: 1px solid #505050;
          border-radius: 14px;
          padding: 25px;
        }

        .product-modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 25px;
        }

        .product-modal-header h2 {
          margin: 0;
          font-size: 21px;
        }

        .product-modal-close {
          background: transparent;
          border: none;
          color: white;
          cursor: pointer;
        }

        .product-form-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 17px;
        }

        .product-form-group {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .product-form-group.full {
          grid-column: 1 / -1;
        }

        .product-form-group label {
          color: #ccc;
          font-size: 13px;
        }

        .product-form-group input,
        .product-form-group textarea,
        .product-form-group select {
          width: 100%;
          background: #202020;
          color: white;
          border: 1px solid #505050;
          border-radius: 7px;
          padding: 12px;
          outline: none;
          font-size: 13px;
        }

        .product-form-group textarea {
          min-height: 85px;
          resize: vertical;
        }

        .product-form-group input:focus,
        .product-form-group textarea:focus,
        .product-form-group select:focus {
          border-color: #8b2635;
        }

        .size-row {
          display: grid;
          grid-template-columns: 1.4fr 1fr 1fr auto;
          gap: 8px;
          align-items: center;
        }

        .product-form-footer {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 25px;
        }

        @media(max-width: 650px) {
          .products-summary {
            grid-template-columns: 1fr;
          }

          .product-form-grid {
            grid-template-columns: 1fr;
          }

          .product-form-group.full {
            grid-column: auto;
          }

          .products-header {
            align-items: flex-start;
          }

          .products-actions {
            flex-wrap: wrap;
          }
        }
      `}</style>

      <div className="products-container">
        <div className="products-header">
          <div>
            <h1>Products Management</h1>
            <p>Manage your NOVELLE store catalog.</p>
          </div>

          <div className="products-actions">
            <button
              className="products-btn"
              onClick={() => navigate("/admin/dashboard")}
            >
              <ArrowLeft size={16} />
              Dashboard
            </button>

            <button
              className="products-btn"
              onClick={fetchProducts}
              disabled={loading}
            >
              <RefreshCw size={16} />
              Refresh
            </button>

            <button
              className="products-btn products-btn-primary"
              onClick={openAddForm}
            >
              <Plus size={17} />
              Add Product
            </button>
          </div>
        </div>

        <div className="products-summary">
          <div className="products-summary-card">
            <span>Total Products</span>
            <strong>{products.length}</strong>
          </div>

          <div className="products-summary-card">
            <span>Active Products</span>
            <strong>
              {products.filter((product) => product.active).length}
            </strong>
          </div>

          <div className="products-summary-card">
            <span>Hidden Products</span>
            <strong>
              {products.filter((product) => !product.active).length}
            </strong>
          </div>
        </div>

        {error && (
          <div className="products-message products-error">
            {error}
          </div>
        )}

        {success && (
          <div className="products-message products-success">
            {success}
          </div>
        )}

        <div className="products-toolbar">
          <div className="products-search">
            <Search size={18} />

            <input
              type="text"
              placeholder="Search by name or Product ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", margin: "12px 0" }} dir="rtl">
          <strong>تعديل خصم جماعي:</strong>
          <span>علّم على المنتجات اللي عاوزها ({selected.length} متعلم)</span>
          <input type="number" min="0" max="100" value={bulkDiscount} onChange={(e) => setBulkDiscount(e.target.value)} style={{ width: 80, padding: 8, borderRadius: 8 }} />
          <span>%</span>
          <button type="button" disabled={!selected.length || bulkBusy} onClick={applyBulkDiscount} style={{ padding: "8px 16px", borderRadius: 8, cursor: "pointer" }}>
            {bulkBusy ? "بيعدّل…" : "طبّق الخصم على المتعلم عليهم"}
          </button>
          {selected.length > 0 && <button type="button" onClick={() => setSelected([])} style={{ padding: "8px 12px", borderRadius: 8, cursor: "pointer" }}>شيل التعليم</button>}
          <span style={{ width: "100%" }} />
          <strong>سعر جماعي:</strong>
          <input type="number" min="0" placeholder="السعر" value={bulkPrice} onChange={(e) => setBulkPrice(e.target.value)} style={{ width: 100, padding: 8, borderRadius: 8 }} />
          <button type="button" disabled={!selected.length || bulkBusy || bulkPrice === ""} onClick={() => applyBulk({ price: Number(bulkPrice) }, "اتعدّل السعر")} style={{ padding: "8px 16px", borderRadius: 8, cursor: "pointer" }}>طبّق السعر</button>
          <strong>مخزون جماعي:</strong>
          <input type="number" min="0" placeholder="المخزون" value={bulkStock} onChange={(e) => setBulkStock(e.target.value)} style={{ width: 100, padding: 8, borderRadius: 8 }} />
          <button type="button" disabled={!selected.length || bulkBusy || bulkStock === ""} onClick={() => applyBulk({ stock: Number(bulkStock) }, "اتعدّل المخزون")} style={{ padding: "8px 16px", borderRadius: 8, cursor: "pointer" }}>طبّق المخزون</button>
          <button type="button" disabled={!selected.length || bulkBusy} onClick={() => applyBulk({ active: false }, "اتخفى")} style={{ padding: "8px 16px", borderRadius: 8, cursor: "pointer" }}>اخفي المتعلم عليهم</button>
          <button type="button" disabled={!selected.length || bulkBusy} onClick={() => applyBulk({ active: true }, "اتظهر")} style={{ padding: "8px 16px", borderRadius: 8, cursor: "pointer" }}>اظهر المتعلم عليهم</button>
          <button type="button" disabled={!selected.length || bulkBusy} onClick={() => applyBulk({ sizeStock: 50, namePrefixAr: "برواز", namePrefixEn: "Frame" }, "اتظبط مخزون المقاسات والأسماء")} style={{ padding: "8px 16px", borderRadius: 8, cursor: "pointer", fontWeight: 700 }}>مخزون المقاسات 50 + برواز قبل الاسم</button>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", margin: "12px 0" }} dir="rtl">
          <strong>فلترة:</strong>
          <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} style={{ padding: 8, borderRadius: 8 }}>
            <option value="">كل التصنيفات</option>
            {categoryTree.map((node) => <option key={node.id} value={node.id}>{node.ar}</option>)}
          </select>
          <select value={filterStock} onChange={(e) => setFilterStock(e.target.value)} style={{ padding: 8, borderRadius: 8 }}>
            <option value="all">كل المخزون</option>
            <option value="low">قرب يخلص (5 أو أقل)</option>
            <option value="out">خلص من المخزون</option>
          </select>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} style={{ padding: 8, borderRadius: 8 }}>
            <option value="all">الظاهر والمخفي</option>
            <option value="active">الظاهر بس</option>
            <option value="hidden">المخفي بس</option>
          </select>
          <span>النتيجة: {filteredProducts.length} منتج</span>
          <button type="button" onClick={() => setSelected(filteredProducts.map((p) => p.productCode))} style={{ padding: "8px 12px", borderRadius: 8, cursor: "pointer" }}>علّم على نتيجة الفلترة كلها</button>
          <button type="button" onClick={exportProducts} style={{ padding: "8px 12px", borderRadius: 8, cursor: "pointer" }}>تصدير Excel</button>
          <label style={{ padding: "8px 12px", borderRadius: 8, cursor: "pointer", border: "1px solid #888" }}>
            استيراد منتجات
            <input type="file" accept="application/json" hidden onChange={(e) => importProducts(e.target.files?.[0])} />
          </label>
        </div>

        <div className="products-table-wrapper">
          {loading ? (
            <div className="products-empty">
              <RefreshCw size={25} />
              <p>Loading products...</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="products-empty">
              <Package size={35} />
              <p>No products found.</p>
            </div>
          ) : (
            <table className="products-table">
              <thead>
                <tr>
                  <th></th>
                  <th>Product ID</th>
                  <th>Product Name</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Discount</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredProducts.map((product) => (
                  <tr key={product.productCode}>
                    <td>
                      <input type="checkbox" checked={selected.includes(product.productCode)} onChange={() => toggleSelected(product.productCode)} />
                    </td>
                    <td className="product-code">
                      {product.productCode}
                    </td>

                    <td>
                      <div className="product-name">
                        {product.name}
                      </div>

                      <div className="product-arabic">
                        {product.nameAr}
                      </div>
                    </td>

                    <td>{categoryPathLabel(getProductCategoryPath(product), false, categoryTree) || "Uncategorized"}</td>

                    <td>
                      {Array.isArray(product.sizes) &&
                      product.sizes.length > 1
                        ? `يبدأ من ${formatPrice(product.price)}`
                        : formatPrice(product.price)}
                    </td>

                    <td>{product.discount || 0}%</td>

                    <td>
                      {product.stock ?? 0}
                      {Array.isArray(product.sizes) &&
                        product.sizes.length > 0 && (
                          <div className="product-arabic">
                            {product.sizes.length} مقاسات
                          </div>
                        )}
                    </td>

                    <td>
                      <span
                        className={`product-status ${
                          product.active
                            ? "product-active"
                            : "product-inactive"
                        }`}
                      >
                        {product.active ? "Active" : "Hidden"}
                      </span>
                    </td>

                    <td>
                      <div className="product-actions">
                        <button
                          className="product-icon-btn"
                          title="Edit product"
                          onClick={() => openEditForm(product)}
                        >
                          <Edit size={15} />
                        </button>

                        <button
                          className="product-icon-btn"
                          title={
                            product.active
                              ? "Hide product"
                              : "Activate product"
                          }
                          onClick={() => toggleProductStatus(product)}
                        >
                          {product.active ? (
                            <EyeOff size={15} />
                          ) : (
                            <Eye size={15} />
                          )}
                        </button>

                        <button
                          className="product-icon-btn"
                          title="نسخ المنتج"
                          onClick={() => duplicateProduct(product)}
                        >
                          نسخ
                        </button>

                        <button
                          className="product-icon-btn product-delete-btn"
                          title="حذف المنتج نهائيًا"
                          onClick={() => deleteProduct(product)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {showForm && (
        <div
          className="product-modal-overlay"
          onClick={() => setShowForm(false)}
        >
          <div
            className="product-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="product-modal-header">
              <h2>
                {editingProduct ? "Edit Product" : "Add New Product"}
              </h2>

              <button
                className="product-modal-close"
                onClick={() => setShowForm(false)}
              >
                <X size={23} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="product-form-grid">
                <div className="product-form-group">
                  <label>Product Name (English)</label>
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    required
                    maxLength={120}
                  />
                </div>

                {!editingProduct && (
                  <div className="product-form-group">
                    <label>ID المنتج (اختياري — سيبه فاضي وهيتعمل تلقائي NVL-xxxx)</label>
                    <input
                      name="customId"
                      value={form.customId}
                      onChange={handleChange}
                      placeholder="مثال: GRAD-2026"
                      maxLength={40}
                    />
                  </div>
                )}

                <div className="product-form-group">
                  <label>Product Name (Arabic)</label>
                  <input
                    name="nameAr"
                    value={form.nameAr}
                    onChange={handleChange}
                    required
                    maxLength={120}
                  />
                </div>

                <div className="product-form-group">
                  <label>
                    {hasFormSizes
                      ? `السعر (يبدأ من ${derivedPrice} ج.م — من المقاسات)`
                      : "Price (EGP)"}
                  </label>
                  <input
                    type="number"
                    name="price"
                    value={hasFormSizes ? derivedPrice : form.price}
                    onChange={handleChange}
                    min="0.01"
                    step="0.01"
                    required={!hasFormSizes}
                    disabled={hasFormSizes}
                  />
                </div>

                {categoryLevels.map((options, level) => (
                  <div
                    className="product-form-group"
                    key={`category-level-${level}`}
                  >
                    <label>
                      {level === 0
                        ? "Category"
                        : level === 1
                          ? "Subcategory"
                          : "Type"}
                    </label>
                    <select
                      value={form.categoryPath[level] || ""}
                      onChange={(e) =>
                        handleCategoryChange(level, e.target.value)
                      }
                      required={level === 0}
                    >
                      <option value="">
                        {level === 0
                          ? "Select Category"
                          : "Select (optional)"}
                      </option>
                      {options.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.en} — {option.ar}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}

                <div className="product-form-group">
                  <label>
                    {hasFormSizes
                      ? `المخزون الكلي (${derivedStock} — مجموع المقاسات)`
                      : "Stock Quantity"}
                  </label>
                  <input
                    type="number"
                    name="stock"
                    value={hasFormSizes ? derivedStock : form.stock}
                    onChange={handleChange}
                    min="0"
                    step="1"
                    required={!hasFormSizes}
                    disabled={hasFormSizes}
                  />
                </div>

                <div className="product-form-group">
                  <label>Discount (%)</label>
                  <input
                    type="number"
                    name="discount"
                    value={form.discount}
                    onChange={handleChange}
                    min="0"
                    max="100"
                    step="1"
                    required
                  />
                </div>

                <div className="product-form-group">
                  <label>ترتيب الظهور (0 = عادي، 1 يطلع الأول، 2 اللي بعده...)</label>
                  <input type="number" name="sortOrder" value={form.sortOrder} onChange={handleChange} min="0" step="1" />
                </div>

                <div className="product-form-group">
                  <label>
                    <input
                      type="checkbox"
                      name="isBestSeller"
                      checked={form.isBestSeller}
                      onChange={handleChange}
                    />{" "}
                    يظهر في عروض الصفحة الرئيسية
                  </label>
                </div>

                <div className="product-form-group">
                  <label>
                    <input
                      type="checkbox"
                      name="isNew"
                      checked={form.isNew}
                      onChange={handleChange}
                    />{" "}
                    يظهر في أحدث الإضافات
                  </label>
                </div>

                <div className="product-form-group full">
                  <label>
                    المقاسات (اختياري) — كل مقاس بسعره ومخزونه،
                    زي 20×30 و30×40 و40×60
                  </label>

                  {form.sizes.map((size, index) => (
                    <div className="size-row" key={size.id}>
                      <input
                        type="text"
                        placeholder="المقاس (20×30)"
                        value={size.label}
                        maxLength={40}
                        onChange={(e) =>
                          handleSizeChange(index, "label", e.target.value)
                        }
                      />
                      <input
                        type="number"
                        placeholder="السعر"
                        value={size.price}
                        min="0"
                        step="0.01"
                        onChange={(e) =>
                          handleSizeChange(index, "price", e.target.value)
                        }
                      />
                      <input
                        type="number"
                        placeholder="المخزون"
                        value={size.stock}
                        min="0"
                        step="1"
                        onChange={(e) =>
                          handleSizeChange(index, "stock", e.target.value)
                        }
                      />
                      <button
                        type="button"
                        className="product-icon-btn"
                        title="شيل المقاس ده"
                        onClick={() => removeSizeRow(index)}
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    className="products-btn"
                    onClick={addSizeRow}
                  >
                    <Plus size={16} />
                    ضيف مقاس
                  </button>

                  {hasFormSizes && (
                    <small style={{ color: "#aaa" }}>
                      طول ما فيه مقاسات، سعر المنتج ومخزونه اللي فوق
                      بيتحسبوا من المقاسات لوحدهم. شيل كل المقاسات
                      لو عاوز ترجع لسعر ومخزون واحد.
                    </small>
                  )}
                </div>

                <div className="product-form-group full">
                  <label>صور المنتج (لحد 8 صور — أول صورة هي الرئيسية)</label>
                  {form.images.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                      {form.images.map((img, index) => (
                        <div key={index} style={{ position: "relative", width: 90 }}>
                          <img src={img} alt={`صورة ${index + 1}`}
                            style={{ width: 90, height: 90, objectFit: "cover", borderRadius: 10,
                              border: index === 0 ? "2px solid #c9a24b" : "1px solid #444" }} />
                          {index === 0 && (
                            <span style={{ position: "absolute", bottom: 4, insetInlineStart: 4, background: "#c9a24b", color: "#111", fontSize: 11, fontWeight: 700, borderRadius: 6, padding: "1px 6px" }}>
                              الرئيسية
                            </span>
                          )}
                          <button type="button" aria-label="شيل الصورة"
                            onClick={() => removeImageAt(index)}
                            style={{ position: "absolute", top: -8, insetInlineEnd: -8, width: 24, height: 24, borderRadius: "50%", border: "none", background: "#e45b5b", color: "#fff", cursor: "pointer", display: "grid", placeItems: "center" }}>
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <input type="file" accept="image/*" multiple onChange={handleImageFile} />
                  <small style={{ color: "#aaa" }}>
                    اختار كذا صورة مع بعض من جهازك، هيتضغطوا لوحدهم.
                    أو الصق لينك صورة واضغط «ضيف اللينك».
                  </small>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input type="text" value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://example.com/image.jpg" style={{ flex: 1 }} />
                    <button type="button" className="products-btn" onClick={addImageUrl}>
                      ضيف اللينك
                    </button>
                  </div>
                </div>

                <div className="product-form-group full">
                  <label>Description (English)</label>
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                  />
                </div>

                <div className="product-form-group full">
                  <label>Description (Arabic)</label>
                  <textarea
                    name="descriptionAr"
                    value={form.descriptionAr}
                    onChange={handleChange}
                  />
                </div>
              </div>

              {error && (
                <div
                  className="products-message products-error"
                  style={{ marginTop: 18 }}
                >
                  {error}
                </div>
              )}

              <div className="product-form-footer">
                <button
                  type="button"
                  className="products-btn"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="products-btn products-btn-primary"
                  disabled={saving}
                >
                  <Save size={16} />
                  {saving ? "Saving..." : "Save Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}