import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../api/client";
import { AuthShell, FormField } from "./Signup";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Alert from "@/components/ui/alert";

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
    <AuthShell title="Welcome back" subtitle="Sign in to your PaymentZ account.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {params.get("expired") ? <Alert variant="info">Your session expired — please sign in again.</Alert> : null}
        <Alert>{apiError}</Alert>
        <FormField label="Username">
          <Input value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} autoComplete="username" />
        </FormField>
        <FormField label="Password">
          <Input type="password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} autoComplete="current-password" />
        </FormField>
        <Button className="w-full" size="lg" disabled={submitting}>
          {submitting && <Loader2 className="size-4 animate-spin" />}
          {submitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New here?{" "}
        <Link to="/signup" className="font-medium text-primary hover:underline">Create an account</Link>
      </p>
    </AuthShell>
  );
}
