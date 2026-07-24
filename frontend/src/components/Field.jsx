/** Labeled input with inline error slot — consistent form UI everywhere. */
export default function Field({ label, error, ...inputProps }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input className={`input ${error ? "input-error" : ""}`} {...inputProps} />
      {error ? <span className="field-error">{error}</span> : null}
    </label>
  );
}
