import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../api/client";
import Field from "../components/Field";
import Alert from "../components/Alert";

const PASSWORD_RULE =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ firstname: "", lastname: "", username: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setFieldErrors((fe) => ({ ...fe, [key]: undefined }));
  };

  // Client-side validation mirrors the server's Zod schema for instant
  // feedback; the server remains the authority.
  const validate = () => {
    const errors = {};
    if (!form.firstname.trim()) errors.firstname = "First name is required";
    if (!form.lastname.trim()) errors.lastname = "Last name is required";
    if (!/^[a-z0-9_]{3,30}$/.test(form.username))
      errors.username = "3-30 chars: lowercase letters, digits, underscore";
    if (!PASSWORD_RULE.test(form.password))
      errors.password = "Min 8 chars incl. upper, lower, digit and special character";
    return errors;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    setApiError("");
    try {
      await signup(form);
      navigate("/");
    } catch (err) {
      setApiError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={onSubmit} noValidate>
        <h1 className="auth-title">Create your account</h1>
        <p className="auth-subtitle">Sign up and get a ₹1,000 welcome balance.</p>
        <Alert>{apiError}</Alert>
        <div className="field-row">
          <Field label="First name" value={form.firstname} onChange={set("firstname")} error={fieldErrors.firstname} autoComplete="given-name" />
          <Field label="Last name" value={form.lastname} onChange={set("lastname")} error={fieldErrors.lastname} autoComplete="family-name" />
        </div>
        <Field label="Username" value={form.username} onChange={set("username")} error={fieldErrors.username} autoComplete="username" placeholder="e.g. dhruv_k" />
        <Field label="Password" type="password" value={form.password} onChange={set("password")} error={fieldErrors.password} autoComplete="new-password" />
        <button className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? "Creating account…" : "Sign up"}
        </button>
        <p className="auth-switch">
          Already have an account? <Link to="/signin">Sign in</Link>
        </p>
      </form>
    </div>
  );
}
