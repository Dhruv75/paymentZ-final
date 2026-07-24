import { useEffect, useState } from "react";
import client, { errorMessage } from "../api/client";
import { formatDate, formatINR } from "../utils/format";
import Alert from "../components/Alert";

const STATUS_LABEL = { COMPLETED: "Completed", PENDING: "Pending", FAILED: "Failed" };

export default function History() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await client.get("/account/transactions", { params: { page, limit: 10 } });
        if (!cancelled) { setData(res.data); setError(""); }
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      }
    })();
    return () => { cancelled = true; };
  }, [page]);

  return (
    <div className="page">
      <section className="card">
        <h3 className="section-title">Transaction history</h3>
        <Alert>{error}</Alert>
        {!data ? <p className="muted">Loading…</p> : null}
        {data && data.transactions.length === 0 ? (
          <p className="muted">No transactions yet — send someone money or add funds.</p>
        ) : null}
        <ul className="txn-list">
          {data?.transactions.map((t) => (
            <li key={t.id} className="txn-row">
              <div className={`txn-icon ${t.direction === "DEBIT" ? "txn-out" : "txn-in"}`}>
                {t.direction === "DEBIT" ? "↑" : "↓"}
              </div>
              <div className="txn-meta">
                <span className="txn-title">
                  {t.type === "DEPOSIT"
                    ? "Added via gateway"
                    : t.direction === "DEBIT"
                    ? `To ${t.counterparty ? `${t.counterparty.firstname} ${t.counterparty.lastname}` : "user"}`
                    : `From ${t.counterparty ? `${t.counterparty.firstname} ${t.counterparty.lastname}` : "user"}`}
                </span>
                <span className="muted">
                  {formatDate(t.createdAt)} · {STATUS_LABEL[t.status] ?? t.status}
                  {t.failureReason ? ` (${t.failureReason})` : ""}
                </span>
              </div>
              <span className={`txn-amount ${t.direction === "DEBIT" ? "txn-out-text" : "txn-in-text"} ${t.status !== "COMPLETED" ? "txn-muted" : ""}`}>
                {t.direction === "DEBIT" ? "−" : "+"}{formatINR(t.amount)}
              </span>
            </li>
          ))}
        </ul>
        {data && data.pages > 1 ? (
          <div className="pager">
            <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</button>
            <span className="muted">Page {data.page} of {data.pages}</span>
            <button className="btn btn-ghost btn-sm" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Next →</button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
