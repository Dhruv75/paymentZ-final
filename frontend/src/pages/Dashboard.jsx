import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import client, { errorMessage } from "../api/client";
import useDebounce from "../hooks/useDebounce";
import { formatINR, initials, newIdempotencyKey } from "../utils/format";
import Alert from "../components/Alert";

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
      setDepositState({ busy: false, error: "", ok: `Added ${formatINR(amount)} via gateway (${data.gatewayRef?.slice(0, 16)}…)` });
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
        const { data } = await client.get("/users/find", {
          params: { filter: debouncedFilter, limit: 20 },
        });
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
    <div className="page">
      <section className="card balance-card">
        <div>
          <p className="muted">Available balance</p>
          <h2 className="balance-amount">{balance === null ? "…" : formatINR(balance)}</h2>
          <Alert>{balanceError}</Alert>
        </div>
        <div className="balance-actions">
          <button className="btn btn-secondary" onClick={() => setDepositOpen((v) => !v)}>
            {depositOpen ? "Close" : "Add money"}
          </button>
        </div>
        {depositOpen ? (
          <form className="deposit-form" onSubmit={onDeposit}>
            <input
              className="input"
              type="number"
              min="1"
              step="0.01"
              placeholder="Amount (₹)"
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
            />
            <button className="btn btn-primary" disabled={depositState.busy}>
              {depositState.busy ? "Contacting gateway…" : "Deposit"}
            </button>
            <div className="deposit-messages">
              <Alert>{depositState.error}</Alert>
              <Alert kind="success">{depositState.ok}</Alert>
            </div>
          </form>
        ) : null}
      </section>

      <section className="card">
        <h3 className="section-title">Send money</h3>
        <input
          className="input"
          placeholder="Search people by name or username…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <ul className="user-list">
          {users.map((u) => (
            <li key={u._id} className="user-row">
              <div className="avatar avatar-sm">{initials(u)}</div>
              <div className="user-meta">
                <span className="user-name">{u.firstname} {u.lastname}</span>
                <span className="muted">@{u.username}</span>
              </div>
              <button
                className="btn btn-primary btn-sm"
                onClick={() =>
                  navigate(`/send/${u._id}`, {
                    state: { name: `${u.firstname} ${u.lastname}`, username: u.username },
                  })
                }
              >
                Send
              </button>
            </li>
          ))}
          {!searching && users.length === 0 ? (
            <li className="muted empty-row">No users found.</li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}
