import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Wallet, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Alert from "@/components/ui/alert";

const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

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

  const validate = () => {
    const errors = {};
    if (!form.firstname.trim()) errors.firstname = "First name is required";
    if (!form.lastname.trim()) errors.lastname = "Last name is required";
    if (!/^[a-z0-9_]{3,30}$/.test(form.username))
      errors.username = "3-30 chars: lowercase letters, digits, underscore";
    if (!PASSWORD_RULE.test(form.password))
      errors.password = "8+ chars incl. upper, lower, digit & special character";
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
    <AuthShell title="Create your account" subtitle="Sign up and get a ₹1,000 welcome balance.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Alert>{apiError}</Alert>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="First name" error={fieldErrors.firstname}>
            <Input value={form.firstname} onChange={set("firstname")} autoComplete="given-name" />
          </FormField>
          <FormField label="Last name" error={fieldErrors.lastname}>
            <Input value={form.lastname} onChange={set("lastname")} autoComplete="family-name" />
          </FormField>
        </div>
        <FormField label="Username" error={fieldErrors.username}>
          <Input value={form.username} onChange={set("username")} autoComplete="username" placeholder="e.g. dhruv_k" />
        </FormField>
        <FormField label="Password" error={fieldErrors.password}>
          <Input type="password" value={form.password} onChange={set("password")} autoComplete="new-password" />
        </FormField>
        <Button className="w-full" size="lg" disabled={submitting}>
          {submitting && <Loader2 className="size-4 animate-spin" />}
          {submitting ? "Creating account…" : "Sign up"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to="/signin" className="font-medium text-primary hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  );
}

/* Shared auth-page shell + labeled field — colocated to keep auth self-contained. */
export function AuthShell({ title, subtitle, children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-accent/40 to-background p-4">
      <div className="w-full max-w-md animate-fade-in">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
            <Wallet className="size-6" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">{children}</div>
      </div>
    </div>
  );
}

export function FormField({ label, error, children }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
