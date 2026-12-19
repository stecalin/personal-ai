"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { BasePicker } from "@/components/ai/base-picker";
import { BASES, type BaseId } from "@/lib/bases";
import { updateBase } from "./actions";

export function BaseSettings({ initial }: { initial: BaseId }) {
  const [base, setBase] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <div className={pending ? "pointer-events-none opacity-60" : ""}>
      <BasePicker
        value={base}
        onChange={(b) => {
          const prev = base;
          setBase(b);
          start(async () => {
            const res = await updateBase(b);
            if (res.error) { setBase(prev); toast.error(res.error); }
            else toast.success(`Switched to ${BASES[b].name}`);
          });
        }}
      />
    </div>
  );
}
