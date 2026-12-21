"use client";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

export function SearchBox({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative col-span-full flex-1 sm:max-w-sm sm:mr-auto">
      <Search
        aria-hidden
        className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
      />
      <Input
        aria-label={label}
        type="search"
        className="pl-9"
        placeholder={label}
        value={value}
        maxLength={253}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function FilterSelect({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<string, string>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select
      value={value || "all"}
      onValueChange={(next) => onChange(next === "all" ? "" : next)}
    >
      <SelectTrigger className="w-full min-w-0 sm:w-fit" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        <SelectItem value="all">{label}</SelectItem>
        {Object.entries(options).map(([key, text]) => (
          <SelectItem value={key} key={key}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
