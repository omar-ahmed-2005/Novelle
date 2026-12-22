import { API_BASE } from "../config/api";

// مزامنة البروفايل مع الباك إند بعد التسجيل/الدخول
export async function syncProfile(firebaseUser, details = {}) {
  const token = await firebaseUser.getIdToken();
  const response = await fetch(`${API_BASE}/api/account/sync`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(details),
  });
  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.message || "حصلت مشكلة، جرّب تاني.");
  }
  return data.profile;
}
