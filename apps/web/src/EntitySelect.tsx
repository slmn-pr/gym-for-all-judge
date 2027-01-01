import { useEffect, useId, useState } from "react";

export interface SelectOption {
  id: string;
  label: string;
}

export function EntitySelect({
  label,
  value,
  onChange,
  load,
  placeholder = "انتخاب کنید",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  load: () => Promise<SelectOption[]>;
  placeholder?: string;
  required?: boolean;
}) {
  const id = useId();
  const [options, setOptions] = useState<SelectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    load()
      .then((items) => {
        if (active) setOptions(items);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "اطلاعات قابل دریافت نیست.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        disabled={loading || !!error}
      >
        <option value="">
          {loading ? "در حال دریافت..." : error ? "دریافت ناموفق" : options.length === 0 ? "موردی موجود نیست" : placeholder}
        </option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>{option.label}</option>
        ))}
      </select>
      {error && <small className="field-error" role="alert">{error}</small>}
    </label>
  );
}
