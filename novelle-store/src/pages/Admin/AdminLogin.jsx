import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  signInWithEmailAndPassword,
  getIdTokenResult,
  signOut,
} from "firebase/auth";

import { auth } from "../../firebase/firebase";

import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
} from "lucide-react";

export default function AdminLogin() {
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);

      const userCredential = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      const tokenResult = await getIdTokenResult(
        userCredential.user,
        true
      );

      if (tokenResult.claims.admin !== true) {
        await signOut(auth);
        setError("Access denied. Admin privileges required.");
        return;
      }

      const destination =
        location.state?.from || "/admin/dashboard";

      navigate(destination, { replace: true });

    } catch (err) {
      console.error("Admin Login Error:", err);

      if (err.code === "auth/invalid-credential") {
        setError("Invalid email or password.");
      } else if (err.code === "auth/too-many-requests") {
        setError("Too many attempts. Please try again later.");
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-page">
      <style>{`
        .admin-login-page {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #202020;
          padding: 24px;
          font-family: Arial, sans-serif;
        }

        .admin-login-card {
          width: 100%;
          max-width: 430px;
          padding: 45px 38px;
          background: #292929;
          border: 1px solid #414141;
          border-radius: 18px;
          box-shadow: 0 20px 60px rgba(0,0,0,.3);
        }

        .admin-login-logo {
          text-align: center;
          color: #fff;
          font-size: 32px;
          letter-spacing: 5px;
          font-weight: 700;
          margin-bottom: 8px;
        }

        .admin-login-subtitle {
          text-align: center;
          color: #aaa;
          font-size: 13px;
          letter-spacing: 2px;
          margin-bottom: 35px;
        }

        .admin-login-icon {
          width: 65px;
          height: 65px;
          border-radius: 50%;
          background: #641e2b;
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 22px;
        }

        .admin-login-title {
          color: white;
          text-align: center;
          font-size: 23px;
          margin-bottom: 8px;
        }

        .admin-login-description {
          color: #aaa;
          text-align: center;
          font-size: 14px;
          margin-bottom: 30px;
        }

        .admin-login-field {
          margin-bottom: 20px;
        }

        .admin-login-field label {
          display: block;
          color: #ddd;
          font-size: 13px;
          margin-bottom: 9px;
        }

        .admin-login-input-wrapper {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 0 14px;
          height: 50px;
          border: 1px solid #505050;
          border-radius: 9px;
          background: #202020;
          color: #999;
        }

        .admin-login-input-wrapper:focus-within {
          border-color: #8b2635;
        }

        .admin-login-input-wrapper input {
          width: 100%;
          border: none;
          outline: none;
          background: transparent;
          color: white;
          font-size: 14px;
        }

        .admin-login-input-wrapper button {
          border: none;
          background: transparent;
          color: #aaa;
          cursor: pointer;
        }

        .admin-login-error {
          padding: 12px;
          border-radius: 8px;
          background: rgba(220, 50, 50, .12);
          color: #ff8585;
          font-size: 13px;
          margin-bottom: 18px;
        }

        .admin-login-submit {
          width: 100%;
          height: 50px;
          background: #641e2b;
          color: white;
          border: none;
          border-radius: 9px;
          font-size: 15px;
          font-weight: 600;
          cursor: pointer;
          transition: .2s;
          margin-top: 8px;
        }

        .admin-login-submit:hover {
          background: #8b2635;
        }

        .admin-login-submit:disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        .admin-login-footer {
          text-align: center;
          color: #777;
          font-size: 12px;
          margin-top: 28px;
        }

        @media (max-width: 480px) {
          .admin-login-card {
            padding: 35px 24px;
          }
        }
      `}</style>

      <div className="admin-login-card">
        <div className="admin-login-logo">NOVELLE</div>

        <div className="admin-login-subtitle">
          ADMINISTRATION PANEL
        </div>

        <div className="admin-login-icon">
          <ShieldCheck size={32} />
        </div>

        <h2 className="admin-login-title">Welcome Back</h2>

        <p className="admin-login-description">
          Sign in to manage your store
        </p>

        <form onSubmit={handleLogin}>
          <div className="admin-login-field">
            <label>Email Address</label>

            <div className="admin-login-input-wrapper">
              <Mail size={18} />

              <input
                type="email"
                placeholder="Admin Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
              />
            </div>
          </div>

          <div className="admin-login-field">
            <label>Password</label>

            <div className="admin-login-input-wrapper">
              <Lock size={18} />

              <input
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="admin-login-error">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="admin-login-submit"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="admin-login-footer">
          NOVELLE © 2026 — Authorized Access Only
        </div>
      </div>
    </div>
  );
}