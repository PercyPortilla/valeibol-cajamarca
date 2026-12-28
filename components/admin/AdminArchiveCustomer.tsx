"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { archiveCustomerAction, type AdminActionResult } from "@/app/admin/(protected)/actions";

export function AdminArchiveCustomer({ customerId, name }: { customerId: string; name: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<AdminActionResult | null>(null);
  return <div>
    <button type="button" className="button button--ghost button--danger-soft button--small" disabled={pending} onClick={() => {
      const reason = window.prompt(`¿Por qué deseas archivar a ${name}? Las reservas y los cobros se conservarán.`);
      if (!reason?.trim() || !window.confirm(`¿Archivar a ${name}? Ya no aparecerá en el directorio de clientes.`)) return;
      startTransition(async () => {
        const next = await archiveCustomerAction(customerId, reason);
        setResult(next);
        if (next.ok) router.replace("/admin/clientes");
      });
    }}>{pending ? "Archivando…" : "Archivar cliente"}</button>
    {result ? <p role={result.ok ? "status" : "alert"}>{result.message}</p> : null}
  </div>;
}
