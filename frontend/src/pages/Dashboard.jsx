import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, Send, Loader2, Wallet } from "lucide-react";
import client, { errorMessage } from "../api/client";
import useDebounce from "../hooks/useDebounce";
import { formatINR, initials, newIdempotencyKey } from "../utils/format";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import Alert from "@/components/ui/alert";

export default function Dashboard() {
  const navigate = useNavigate();

  // --- balance ---
  const [balance, setBalance] = useState(null);
  const [balanceError, setBalanceError] = useState("");
  const loadBalance = useCallback(async () => {
    try {
      const { data } = await client.get("/account/balance");
      setBalance(data.balance);
      setBalanceError("");
    } catch (err) {
      setBalanceError(errorMessage(err));
    }
  }, []);
  useEffect(() => { loadBalance(); }, [loadBalance]);

  // --- deposit ---
  const [depositOpen, setDepositOpen] = useState(false);
  const [depositAmount, setDepositAmount] = useState("");
  const [depositState, setDepositState] = useState({ busy: false, error: "", ok: "" });

  const onDeposit = async (e) => {
    e.preventDefault();
    const amount = Number(depositAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setDepositState({ busy: false, error: "Enter a valid amount", ok: "" });
      return;
    }
    setDepositState({ busy: true, error: "", ok: "" });
    try {
      // Idempotency key: double-clicking "Add money" can never double-charge.
      const { data } = await client.post("/account/deposit", {
        amount,
        idempotencyKey: newIdempotencyKey(),
      });
      setBalance(data.balance);
      setDepositState({ busy: false, error: "", ok: `Added ${formatINR(amount)} via gateway` });
      setDepositAmount("");
    } catch (err) {
      setDepositState({ busy: false, error: errorMessage(err), ok: "" });
    }
  };

  // --- user search ---
  const [filter, setFilter] = useState("");
  const debouncedFilter = useDebounce(filter, 300);
  const [users, setUsers] = useState([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setSearching(true);
      try {
        const { data } = await client.get("/users/find", { params: { filter: debouncedFilter, limit: 20 } });
        if (!cancelled) setUsers(data.users);
      } catch {
        if (!cancelled) setUsers([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    })();
    return () => { cancelled = true; }; // ignore stale responses
  }, [debouncedFilter]);

  return (
    <div className="space-y-6">
      {/* Balance hero */}
      <Card className="overflow-hidden border-0 bg-gradient-to-br from-primary to-indigo-500 text-primary-foreground shadow-lg shadow-primary/20">
        <CardContent className="p-6 sm:p-7">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-sm text-primary-foreground/80">
                <Wallet className="size-4" /> Available balance
              </div>
              <div className="mt-2 text-4xl font-semibold tracking-tight">
                {balance === null ? <Skeleton className="h-10 w-40 bg-white/20" /> : formatINR(balance)}
              </div>
            </div>
            <Button
              variant="secondary"
              className="bg-white/15 text-primary-foreground backdrop-blur hover:bg-white/25"
              onClick={() => setDepositOpen((v) => !v)}
            >
              <Plus className="size-4" /> Add money
            </Button>
          </div>

          {balanceError ? <div className="mt-3"><Alert>{balanceError}</Alert></div> : null}

          {depositOpen ? (
            <form onSubmit={onDeposit} className="mt-5 animate-fade-in space-y-2 border-t border-white/20 pt-5">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  type="number" min="1" step="0.01" placeholder="Amount (₹)"
                  value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)}
                  className="border-white/30 bg-white/15 text-primary-foreground placeholder:text-primary-foreground/60 focus-visible:border-white focus-visible:ring-white/30 sm:max-w-[220px]"
                />
                <Button type="submit" variant="secondary" className="bg-white text-primary hover:bg-white/90" disabled={depositState.busy}>
                  {depositState.busy && <Loader2 className="size-4 animate-spin" />}
                  {depositState.busy ? "Contacting gateway…" : "Deposit"}
                </Button>
              </div>
              {depositState.error ? <Alert>{depositState.error}</Alert> : null}
              {depositState.ok ? <Alert variant="success">{depositState.ok}</Alert> : null}
            </form>
          ) : null}
        </CardContent>
      </Card>

      {/* Send money / search */}
      <Card>
        <CardContent className="p-6">
          <h2 className="mb-1 text-base font-semibold">Send money</h2>
          <p className="mb-4 text-sm text-muted-foreground">Search for someone to pay.</p>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name or username…"
              value={filter} onChange={(e) => setFilter(e.target.value)}
              className="pl-10"
            />
          </div>

          <ul className="mt-2 divide-y divide-border">
            {searching && users.length === 0
              ? Array.from({ length: 3 }).map((_, i) => (
                  <li key={i} className="flex items-center gap-3 py-3">
                    <Skeleton className="size-10 rounded-full" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-32" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                    <Skeleton className="h-9 w-20 rounded-lg" />
                  </li>
                ))
              : users.map((u) => (
                  <li key={u._id} className="flex items-center gap-3 py-3">
                    <div className="flex size-10 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
                      {initials(u)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{u.firstname} {u.lastname}</p>
                      <p className="truncate text-xs text-muted-foreground">@{u.username}</p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => navigate(`/send/${u._id}`, { state: { name: `${u.firstname} ${u.lastname}`, username: u.username } })}
                    >
                      <Send className="size-4" /> Send
                    </Button>
                  </li>
                ))}
            {!searching && users.length === 0 ? (
              <li className="py-8 text-center text-sm text-muted-foreground">No users found.</li>
            ) : null}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
