"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ContaPagarDetalhe } from "@/components/dashboard/fin/ContaPagarDetalhe";

function ContaPagarDetalheInner() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id") ?? "";
  if (!id) {
    return (
      <div className="px-4 py-16 text-center text-sm text-white/40">
        Informe o id da conta a pagar.
      </div>
    );
  }
  return <ContaPagarDetalhe contaPagarId={id} />;
}

export default function ContaPagarDetalhePage() {
  return (
    <Suspense
      fallback={
        <div className="px-4 py-16 text-center text-sm font-medium text-white/30 animate-pulse">
          Carregando…
        </div>
      }
    >
      <ContaPagarDetalheInner />
    </Suspense>
  );
}
