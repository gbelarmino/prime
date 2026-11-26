"use client";

import { useEffect, useState } from "react";
import { Dialog } from "primereact/dialog";
import { InputText } from "primereact/inputtext";
import { Dropdown } from "primereact/dropdown";
import { toast } from "sonner";
import {
  finService,
  type Fornecedor,
  type PlanoConta,
} from "@/lib/fin-service";

type Props = {
  visible: boolean;
  onHide: () => void;
  onCreated: () => void;
  contaPagarId?: string | null;
};

export function ContaPagarLancamentoManualDialog({
  visible,
  onHide,
  onCreated,
  contaPagarId,
}: Props) {
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  const [contas, setContas] = useState<PlanoConta[]>([]);
  const [saving, setSaving] = useState(false);
  const [competencia, setCompetencia] = useState(new Date().toISOString().slice(0, 10));
  const [historico, setHistorico] = useState("");
  const [fornecedorId, setFornecedorId] = useState<string | null>(null);
  const [contaDespesaId, setContaDespesaId] = useState("");
  const [contaPagarContaId, setContaPagarContaId] = useState("");
  const [valor, setValor] = useState("");

  useEffect(() => {
    if (!visible) return;
    void (async () => {
      try {
        const [f, todas, despesas] = await Promise.all([
          finService.listFornecedoresAtivos({ skipLoading: true }),
          finService.listPlanoContas(true, { skipLoading: true }),
          finService.listDespesasAnaliticas({ skipLoading: true }),
        ]);
        setFornecedores(f);
        setContas(todas.filter((c) => c.analitica));
        const aPagar = todas.find((c) => c.codigo === "2.1.2.01");
        setContaPagarContaId(aPagar?.id ?? "");
        setContaDespesaId(despesas.find((d) => d.codigo === "4.2.01")?.id ?? despesas[0]?.id ?? "");
        setHistorico("");
        setValor("");
        setCompetencia(new Date().toISOString().slice(0, 10));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Erro ao carregar contas.");
      }
    })();
  }, [visible]);

  const save = async () => {
    const v = Number(String(valor).replace(",", "."));
    if (!historico.trim() || !(v > 0) || !contaDespesaId || !contaPagarContaId) {
      toast.error("Informe histórico, valor, despesa e conta a pagar.");
      return;
    }
    setSaving(true);
    try {
      await finService.criarLancamentoManual({
        competencia,
        historico: historico.trim(),
        contaPagarId: contaPagarId || null,
        fornecedorId: fornecedorId || null,
        linhas: [
          { contaId: contaDespesaId, debito: v, credito: 0 },
          { contaId: contaPagarContaId, debito: 0, credito: v },
        ],
      });
      toast.success("Lançamento manual criado.");
      onHide();
      onCreated();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao lançar.");
    } finally {
      setSaving(false);
    }
  };

  const despesas = contas.filter((c) => c.natureza === "DESPESA");

  return (
    <Dialog
      header="Lançamento manual — contas a pagar"
      visible={visible}
      onHide={onHide}
      style={{ width: "34rem" }}
      modal
      dismissableMask
    >
      <div className="flex flex-col gap-3 pt-2">
        <p className="text-xs text-white/45">
          Débito na subconta de despesa e crédito em Contas a pagar (2.1.2.01).
        </p>
        <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
          Competência
          <InputText
            type="date"
            value={competencia}
            onChange={(e) => setCompetencia(e.target.value)}
            className="mt-1 w-full"
          />
        </label>
        <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
          Histórico
          <InputText
            value={historico}
            onChange={(e) => setHistorico(e.target.value)}
            className="mt-1 w-full"
          />
        </label>
        <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
          Fornecedor (opcional)
          <Dropdown
            value={fornecedorId}
            options={[
              { label: "—", value: null },
              ...fornecedores.map((f) => ({ label: f.nome, value: f.id })),
            ]}
            onChange={(e) => setFornecedorId(e.value)}
            className="mt-1 w-full"
            showClear
          />
        </label>
        <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
          Despesa (débito)
          <Dropdown
            value={contaDespesaId}
            options={despesas.map((d) => ({
              label: `${d.codigo} — ${d.nome}`,
              value: d.id,
            }))}
            onChange={(e) => setContaDespesaId(e.value)}
            className="mt-1 w-full"
            filter
          />
        </label>
        <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
          Valor
          <InputText
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            className="mt-1 w-full"
          />
        </label>
        <button
          type="button"
          disabled={saving}
          onClick={() => void save()}
          className="mt-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-50"
        >
          {saving ? "Lançando…" : "Confirmar"}
        </button>
      </div>
    </Dialog>
  );
}
