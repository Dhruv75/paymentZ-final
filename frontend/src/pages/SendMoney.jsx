import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Loader2, Send } from "lucide-react";
import client, { errorMessage } from "../api/client";
import { formatINR, newIdempotencyKey } from "../utils/format";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Alert from "@/components/ui/alert";

export default function SendMoney() {
  const { userId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();

  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);

  // One idempotency key per payment attempt: retries replay, never double-send.
  const idempotencyKey = useMemo(newIdempotencyKey, []);
  const recipientName = state?.name || "recipient";
  const recipientInitials = recipientName.split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();

  const onSubmit = async (e) => {
    e.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a valid amount greater than zero.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { data } = await client.post("/account/transfer", { targetUserId: userId, amount: value, idempotencyKey });
      setDone({ amount: value, balance: data.balance });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="mx-auto max-w-md animate-fade-in">
        <Card>
          <CardContent className="flex flex-col items-center p-8 text-center">
            <span className="mb-4 flex size-16 items-center justify-center rounded-full bg-success/10 text-success">
              <CheckCircle2 className="size-9" />
            </span>
            <h2 className="text-xl font-semibold">Payment sent</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {formatINR(done.amount)} sent to <span className="font-medium text-foreground">{recipientName}</span>
            </p>
            {done.balance !== undefined ? (
              <p className="mt-4 rounded-lg bg-secondary px-4 py-2 text-sm">
                New balance: <span className="font-semibold">{formatINR(done.balance)}</span>
              </p>
            ) : null}
            <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row">
              <Button className="flex-1" onClick={() => navigate("/")}>Back to dashboard</Button>
              <Button variant="outline" className="flex-1" asChild><Link to="/history">View history</Link></Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <Button variant="ghost" size="sm" className="mb-3" onClick={() => navigate("/")}>
        <ArrowLeft className="size-4" /> Back
      </Button>
      <Card>
        <CardContent className="p-6 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-full bg-accent text-base font-semibold text-accent-foreground">
              {recipientInitials || "?"}
            </div>
            <div>
              <p className="font-semibold">{recipientName}</p>
              {state?.username ? <p className="text-sm text-muted-foreground">@{state.username}</p> : null}
            </div>
          </div>

          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <Alert>{error}</Alert>
            <div className="space-y-1.5">
              <Label>Amount</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-medium text-muted-foreground">₹</span>
                <Input
                  type="number" min="0.01" step="0.01" placeholder="0.00" autoFocus
                  value={amount} onChange={(e) => setAmount(e.target.value)}
                  className="h-16 pl-9 text-2xl font-semibold"
                />
              </div>
            </div>
            <div className="flex gap-2">
              {[100, 500, 1000].map((v) => (
                <button
                  type="button" key={v} onClick={() => setAmount(String(v))}
                  className="flex-1 rounded-lg border border-border bg-card py-2 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                >
                  {formatINR(v)}
                </button>
              ))}
            </div>
            <Button className="w-full" size="lg" disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              {busy ? "Sending…" : "Send payment"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
