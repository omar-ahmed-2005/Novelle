import { useEffect, useState } from "react";
import { API_BASE } from "../config/api";

// جلب منتجات الهوم من نفس API الشوب (GET /api/products)،
// وتطبيع السعر/الخصم بنفس طريقة Shop.jsx بالظبط.
// الطلب بيحصل مرة واحدة ويتشارك بين BestSellers وNewArrivals.
let productsPromise = null;

function fetchProducts() {
  if (!productsPromise) {
    productsPromise = fetch(`${API_BASE}/api/products`)
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(data.message || "Failed to load products.");
        }

        return (data.products || [])
          .filter((product) => product.productCode)
          .map((product) => {
            const discount = Number(product.discount || 0);
            const originalPrice = Number(product.price || 0);

            return {
              ...product,
              discount,
              price:
                originalPrice - (originalPrice * discount) / 100,
              oldPrice: discount > 0 ? originalPrice : null,
              isNew: product.isNew || false,
              isBestSeller: product.isBestSeller || false,
            };
          });
      })
      .catch((error) => {
        // اسمح بإعادة المحاولة لو الصفحة اتفتحت تاني بعد فشل
        productsPromise = null;
        throw error;
      });
  }

  return productsPromise;
}

export function useProducts() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchProducts()
      .then((data) => {
        if (!cancelled) setProducts(data);
      })
      .catch((err) => {
        console.error("Home Products Error:", err);
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { products, loading, error };
}

export function productName(product, isArabic) {
  return isArabic
    ? product.nameAr || product.name || ""
    : product.name || product.nameAr || "";
}

export function formatPrice(value) {
  return Number(value || 0).toLocaleString("en-EG", {
    maximumFractionDigits: 2,
  });
}
