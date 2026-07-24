import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../api/client";
import Field from "../components/Field";
import Alert from "../components/Alert";

export default function Signin() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ username: "", password: "" });
  const [apiError, setApiError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.username.trim() || !form.password) {
      setApiError("Please enter your username and password.");
      return;
    }
    setSubmitting(true);
    setApiError("");
    try {
      await login({ username: form.username.trim().toLowerCase(), password: form.password });
      navigate(location.state?.from || "/");
    } catch (err) {
      setApiError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={onSubmit} noValidate>
        <h1 className="auth-title">Welcome back</h1>
        <p className="auth-subtitle">Sign in to your PaymentZ account.</p>
        {params.get("expired") ? <Alert kind="info">Your session expired — please sign in again.</Alert> : null}
        <Alert>{apiError}</Alert>
        <Field label="Username" value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} autoComplete="username" />
        <Field label="Password" type="password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} autoComplete="current-password" />
        <button className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? "Signing in…" : "Sign in"}
        </button>
        <p className="auth-switch">
          New here? <Link to="/signup">Create an account</Link>
        </p>
      </form>
    </div>
  );
}
