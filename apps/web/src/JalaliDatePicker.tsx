import { useState } from "react";
import DatePicker, { DateObject } from "react-multi-date-picker";
import gregorian from "react-date-object/calendars/gregorian";
import persian from "react-date-object/calendars/persian";
import persianFa from "react-date-object/locales/persian_fa";

export function JalaliDatePicker({
  label,
  name,
  required = false,
  onValueChange,
}: {
  label: string;
  name: string;
  required?: boolean;
  onValueChange: (value: string) => void;
}) {
  const [hiddenValue, setHiddenValue] = useState("");
  return (
    <label className="field">
      <span>{label}</span>
      <input type="hidden" name={name} value={hiddenValue} readOnly />
      <DatePicker
        calendar={persian}
        locale={persianFa}
        required={required}
        inputClass="jalali-date-input"
        format="YYYY/MM/DD"
        containerClassName="jalali-date-container"
        onChange={(value: DateObject | DateObject[] | null) => {
          const selected = Array.isArray(value) ? value[0] : value;
          const converted = selected ? selected.convert(gregorian).format("YYYY-MM-DD") : "";
          setHiddenValue(converted);
          onValueChange(converted);
        }}
      />
    </label>
  );
}
