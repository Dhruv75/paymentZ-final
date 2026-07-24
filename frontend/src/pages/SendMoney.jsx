import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import client, { errorMessage } from "../api/client";
import { formatINR, newIdempotencyKey } from "../utils/format";
import Alert from "../components/Alert";

export default function SendMoney() {
  const { userId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();

  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);

  // One idempotency key per payment attempt "session": retries of the same
  // submission replay server-side instead of transferring twice.
  const idempotencyKey = useMemo(newIdempotencyKey, []);

  const recipientName = state?.name || "recipient";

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
      const { data } = await client.post("/account/transfer", {
        targetUserId: userId,
        amount: value,
        idempotencyKey,
      });
      setDone({ amount: value, balance: data.balance });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="page page-narrow">
        <div className="card success-card">
          <div className="success-icon">✓</div>
          <h2>Payment sent</h2>
          <p>
            {formatINR(done.amount)} sent to <strong>{recipientName}</strong>.
          </p>
          {done.balance !== undefined ? (
            <p className="muted">New balance: {formatINR(done.balance)}</p>
          ) : null}
          <div className="success-actions">
            <button className="btn btn-primary" onClick={() => navigate("/")}>Back to dashboard</button>
            <Link className="btn btn-ghost" to="/history">View history</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page page-narrow">
      <form className="card" onSubmit={onSubmit} noValidate>
        <h2 className="section-title">Send to {recipientName}</h2>
        {state?.username ? <p className="muted">@{state.username}</p> : null}
        <Alert>{error}</Alert>
        <label className="field">
          <span className="field-label">Amount (₹)</span>
          <input
            className="input input-lg"
            type="number"
            min="0.01"
            step="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
          />
        </label>
        <div className="quick-amounts">
          {[100, 500, 1000].map((v) => (
            <button type="button" key={v} className="chip" onClick={() => setAmount(String(v))}>
              {formatINR(v)}
            </button>
          ))}
        </div>
        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? "Sending…" : "Send payment"}
        </button>
        <Link to="/" className="btn btn-ghost btn-block">Cancel</Link>
      </form>
    </div>
  );
}
