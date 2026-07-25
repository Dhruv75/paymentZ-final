// Deprecated: replaced by @/components/ui Label + Input. Kept as a thin shim.
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
export default function Field({ label, error, ...inputProps }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input {...inputProps} />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
