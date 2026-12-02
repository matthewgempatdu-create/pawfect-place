export default function TextArea({
  id,
  name,
  label,
  value,
  onChange,
  placeholder,
  error,
  optional = false,
  wide = false,
  rows = 4,
}) {
  return (
    <div className={`field ${wide ? "field--wide" : ""}`}>
      <label htmlFor={id}>
        {label}
        {optional && <span className="field__optional"> (optional)</span>}
      </label>
      <textarea
        id={id}
        name={name}
        rows={rows}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={error ? "has-error" : ""}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && (
        <p className="field__error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}