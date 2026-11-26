"use client";

import { Suspense } from "react";
import { FornecedoresList } from "@/components/dashboard/fin/FornecedoresList";

export default function FornecedoresPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col px-4">
        <div className="mb-2 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.4em] text-blue-400">
          Gestão Financeira
        </div>
        <h1 className="mt-1 font-[family-name:var(--font-playfair)] text-4xl font-bold text-white">
          Fornecedores
        </h1>
        <p className="mt-1 max-w-xl font-medium leading-relaxed text-white/40">
          Cadastro de fornecedores para contas a pagar.
        </p>
      </div>
      <div className="animate-in fade-in slide-in-from-bottom-4 px-0 delay-100 duration-700">
        <Suspense
          fallback={
            <div className="p-12 text-center font-medium text-white/20 animate-pulse">
              Carregando fornecedores…
            </div>
          }
        >
          <FornecedoresList />
        </Suspense>
      </div>
    </div>
  );
}
