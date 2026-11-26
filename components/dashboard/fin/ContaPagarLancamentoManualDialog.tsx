"use client";

import { useEffect, useState } from "react";
import { InputText } from "primereact/inputtext";
import { Dropdown } from "primereact/dropdown";
import { toast } from "sonner";
import { DashboardDialog } from "@/components/dashboard/DashboardDialog";
import { dashboardDialogPt } from "@/lib/dashboard-dialog";
import {
  DashboardCalendar,
  DASHBOARD_CALENDAR_INPUT_CLASS,
  DASHBOARD_FORM_INPUT_CLASS,
} from "@/lib/dashboard-calendar";
import {
  finService,
  type Fornecedor,
  type PlanoConta,
} from "@/lib/fin-service";

const FORM_LABEL_CLASS =
  "text-[10px] font-bold uppercase tracking-[0.2em] text-white/35";
const FORM_INPUT_CLASS = DASHBOARD_FORM_INPUT_CLASS;

const DIALOG_PT = dashboardDialogPt({
  header: {
    className:
      "border-b border-white/[0.06] bg-transparent px-6 py-5 font-[family-name:var(--font-playfair)] text-xl font-semibold text-white",
  },
  content: { className: "bg-transparent overflow-visible px-6 py-6" },
  footer: { className: "border-t border-white/[0.06] bg-transparent px-6 py-5" },
});

const DROPDOWN_PT = {
  input: { className: FORM_INPUT_CLASS },
  panel: { className: "border-white/10 bg-[#071C33] shadow-2xl" },
  item: { className: "text-white/90" },
};

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function labelDespesa(d: PlanoConta) {
  const pai = d.nomePai?.trim();
  return pai
    ? `${d.codigo} — ${d.nome} · ${pai}`
    : `${d.codigo} — ${d.nome}`;
}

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
  const [competencia, setCompetencia] = useState(toIsoDate(new Date()));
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
        setFornecedorId(null);
        setCompetencia(toIsoDate(new Date()));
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
    <DashboardDialog
      header="Lançamento manual"
      visible={visible}
      onHide={() => !saving && onHide()}
      className="w-full max-w-lg border border-white/10 bg-[#071C33] shadow-2xl"
      pt={DIALOG_PT}
      modal
      draggable={false}
      footer={
        <div className="flex justify-end gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={onHide}
            className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] px-5 py-2.5 text-xs font-bold uppercase tracking-widest text-white/60 transition hover:border-white/15 hover:bg-white/[0.08] hover:text-white/90 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold uppercase tracking-widest text-white shadow-lg shadow-blue-900/30 transition hover:bg-blue-500 disabled:pointer-events-none disabled:opacity-50"
          >
            {saving ? "A lançar…" : "Confirmar"}
          </button>
        </div>
      }
    >
      <p className="mb-5 text-sm leading-relaxed text-white/45">
        Débito na subconta de despesa e crédito em Contas a pagar (2.1.2.01).
      </p>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="relative z-20 flex flex-col gap-2 sm:col-span-2">
          <label className={FORM_LABEL_CLASS}>Competência</label>
          <DashboardCalendar
            value={parseIsoDate(competencia)}
            onChange={(e) => {
              const d = e.value as Date | null;
              if (d) setCompetencia(toIsoDate(d));
            }}
            placeholder="00/00/0000"
            mask="99/99/9999"
            appendTo="self"
            panelClassName="z-[2000]"
            className="w-full"
            inputClassName={DASHBOARD_CALENDAR_INPUT_CLASS}
            disabled={saving}
          />
        </div>

        <div className="flex flex-col gap-2 sm:col-span-2">
          <label className={FORM_LABEL_CLASS}>Histórico</label>
          <InputText
            value={historico}
            onChange={(e) => setHistorico(e.target.value)}
            className={FORM_INPUT_CLASS}
            placeholder="Descrição do lançamento"
            disabled={saving}
          />
        </div>

        <div className="flex flex-col gap-2 sm:col-span-2">
          <label className={FORM_LABEL_CLASS}>Fornecedor (opcional)</label>
          <Dropdown
            value={fornecedorId}
            options={[
              { label: "—", value: null },
              ...fornecedores.map((f) => ({ label: f.nome, value: f.id })),
            ]}
            onChange={(e) => setFornecedorId(e.value)}
            className="w-full"
            showClear
            disabled={saving}
            pt={DROPDOWN_PT}
          />
        </div>

        <div className="flex flex-col gap-2 sm:col-span-2">
          <label className={FORM_LABEL_CLASS}>Despesa (débito)</label>
          <Dropdown
            value={contaDespesaId}
            options={despesas.map((d) => ({
              label: labelDespesa(d),
              value: d.id,
            }))}
            onChange={(e) => setContaDespesaId(e.value)}
            className="w-full"
            filter
            disabled={saving}
            pt={DROPDOWN_PT}
          />
        </div>

        <div className="flex flex-col gap-2 sm:col-span-2">
          <label className={FORM_LABEL_CLASS}>Valor</label>
          <InputText
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            className={FORM_INPUT_CLASS}
            placeholder="0,00"
            disabled={saving}
          />
        </div>
      </div>
    </DashboardDialog>
  );
}
