import { useEffect, useState } from "react";
import { API_BASE } from "../config/api";
let cached = null;
export function useSite() {
  const [site, setSite] = useState(cached);
  useEffect(() => {
    if (cached) return;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/site`);
        const data = await res.json();
        cached = data.site || {};
        setSite(cached);
      } catch { /* defaults */ }
    })();
  }, []);
  return site;
}
