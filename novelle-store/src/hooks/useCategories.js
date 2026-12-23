import { useEffect, useState } from "react";
import { API_BASE } from "../config/api";
import { categoryTree as defaultTree } from "../data/categories";

// بيجيب شجرة التصنيفات من السيرفر (اللي بتتعدل من الداشبورد)،
// ولو السيرفر مش متاح بيستخدم الافتراضية.
let cached = null;

export function useCategories() {
  const [tree, setTree] = useState(cached || defaultTree);
  useEffect(() => {
    if (cached) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/categories`);
        const data = await res.json();
        if (!cancelled && data.success && Array.isArray(data.tree) && data.tree.length) {
          cached = data.tree;
          setTree(data.tree);
        }
      } catch { /* الافتراضية شغالة */ }
    })();
    return () => { cancelled = true; };
  }, []);
  return tree;
}
