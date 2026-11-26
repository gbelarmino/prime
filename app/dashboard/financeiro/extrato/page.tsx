"use client";

import { Suspense } from "react";
import { ExtratoCategorizacaoWorkspace } from "@/components/dashboard/fin/ExtratoCategorizacaoWorkspace";

export default function ExtratoCategorizacaoPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col px-4">
        <div className="mb-2 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.4em] text-blue-400">
          Gestão Financeira
        </div>
        <h1 className="mt-1 font-[family-name:var(--font-playfair)] text-4xl font-bold text-white">
          Extrato — despesas
        </h1>
        <p className="mt-1 max-w-xl font-medium leading-relaxed text-white/40">
          Importe o extrato, revise as sugestões e lance no razão (débito despesa / crédito banco).
        </p>
      </div>
      <div className="animate-in fade-in slide-in-from-bottom-4 px-0 delay-100 duration-700">
        <Suspense
          fallback={
            <div className="p-12 text-center font-medium text-white/20 animate-pulse">
              Carregando…
            </div>
          }
        >
          <ExtratoCategorizacaoWorkspace />
        </Suspense>
      </div>
    </div>
  );
}
