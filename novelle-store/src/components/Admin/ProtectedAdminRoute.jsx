import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { onAuthStateChanged, getIdTokenResult } from "firebase/auth";
import { auth } from "../../firebase/firebase";

// بيحمي صفحات الأدمن وبيستنى Firebase يرجّع الجلسة بعد الـ Refresh،
// فالأدمن المسجل ما يتطردش لصفحة اللوجين. اللي مش أدمن بيروح للوجين.
function ProtectedAdminRoute() {
  const location = useLocation();
  // "loading" | "admin" | "denied"
  const [state, setState] = useState("loading");

  useEffect(() => {
    let cancelled = false;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        if (!cancelled) setState("denied");
        return;
      }

      try {
        const tokenResult = await getIdTokenResult(user);
        if (!cancelled) {
          setState(tokenResult.claims.admin === true ? "admin" : "denied");
        }
      } catch (error) {
        console.error("Admin auth check failed:", error);
        if (!cancelled) setState("denied");
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  if (state === "loading") {
    return (
      <div
        style={{
          minHeight: "60vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--secondary-text)",
        }}
      >
        جاري التحقق من تسجيل الدخول...
      </div>
    );
  }

  if (state !== "admin") {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return <Outlet />;
}

export default ProtectedAdminRoute;
