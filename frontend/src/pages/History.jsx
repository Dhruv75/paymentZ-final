import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Receipt } from "lucide-react";
import client, { errorMessage } from "../api/client";
import { formatDate, formatINR } from "../utils/format";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import Alert from "@/components/ui/alert";

const STATUS = {
  COMPLETED: { label: "Completed", variant: "success" },
  PENDING: { label: "Pending", variant: "warning" },
  FAILED: { label: "Failed", variant: "destructive" },
};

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
    <Card>
      <CardContent className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <Receipt className="size-5 text-muted-foreground" />
          <h2 className="text-base font-semibold">Transaction history</h2>
        </div>
        <Alert>{error}</Alert>

        {!data ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 py-2">
                <Skeleton className="size-10 rounded-full" />
                <div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-40" /><Skeleton className="h-3 w-24" /></div>
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        ) : data.transactions.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            No transactions yet — send someone money or add funds.
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {data.transactions.map((t) => {
              const debit = t.direction === "DEBIT";
              const cp = t.counterparty ? `${t.counterparty.firstname} ${t.counterparty.lastname}` : "user";
              const title = t.type === "DEPOSIT" ? "Added via gateway" : debit ? `To ${cp}` : `From ${cp}`;
              const st = STATUS[t.status] ?? { label: t.status, variant: "outline" };
              return (
                <li key={t.id} className="flex items-center gap-3 py-3.5">
                  <span className={`flex size-10 items-center justify-center rounded-full ${debit ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"}`}>
                    {debit ? <ArrowUpRight className="size-5" /> : <ArrowDownLeft className="size-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{title}</p>
                    <div className="mt-0.5 flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">{formatDate(t.createdAt)}</span>
                      {t.status !== "COMPLETED" ? <Badge variant={st.variant}>{st.label}</Badge> : null}
                    </div>
                  </div>
                  <span className={`shrink-0 text-sm font-semibold tabular-nums ${t.status !== "COMPLETED" ? "text-muted-foreground line-through" : debit ? "text-destructive" : "text-success"}`}>
                    {debit ? "−" : "+"}{formatINR(t.amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        {data && data.pages > 1 ? (
          <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft className="size-4" /> Prev
            </Button>
            <span className="text-sm text-muted-foreground">Page {data.page} of {data.pages}</span>
            <Button variant="outline" size="sm" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>
              Next <ChevronRight className="size-4" />
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
