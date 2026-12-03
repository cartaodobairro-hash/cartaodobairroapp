import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Camera, CheckCircle2, XCircle } from "lucide-react";
import { QrScanner } from "@/components/qr-scanner";
import { supabase } from "@/integrations/supabase/client";
import { useWorkplace } from "@/lib/auth";
import { PageHeader } from "@/components/shells";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { brl, dateBR } from "@/lib/format";

type Found = {
  id: string;
  customer_id: string;
  card_number: string;
  status: string;
  expires_at: string | null;
};

export const Route = createFileRoute("/_authenticated/parceiro/validar")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Validar cartão | Cartão do Bairro" },
      { name: "description", content: "Validação de cartões e registro de compras no parceiro Cartão do Bairro." },
      { property: "og:title", content: "Validar cartão | Cartão do Bairro" },
      { property: "og:description", content: "Validação de cartões e registro de compras no parceiro Cartão do Bairro." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ValidateCard,
});

function ValidateCard() {
  const { partner, employee } = useWorkplace();
  const [code, setCode] = useState("");
  const [benefitId, setBenefitId] = useState("");
  const [purchaseAmount, setPurchaseAmount] = useState("");
  const [amount, setAmount] = useState("");
  const [product, setProduct] = useState("");
  const [card, setCard] = useState<Found | null>(null);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const lookupSequence = useRef(0);

  const { data: benefits } = useQuery({
    queryKey: ["partner-benefits", partner?.id],
    enabled: !!partner?.id,
    queryFn: async () => {
      if (!partner) return [];
      const { data, error } = await supabase
        .from("benefits")
        .select("id, title")
        .eq("partner_id", partner.id)
        .eq("status", "ativo");
      if (error) throw error;
      return data;
    },
  });

  const handleScan = useCallback((text: string) => {
    setScanning(false);
    setCode(text);
    void search(text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function search(override?: string) {
    const sequence = ++lookupSequence.current;
    setCard(null);
    setBusy(true);
    const value = (override ?? code).trim();
    try {
      const { data, error } = await supabase.rpc("lookup_card_for_validation", { _code: value });
      if (sequence !== lookupSequence.current) return;
      if (error) throw error;
      const found = (data ?? [])[0];
      if (!found) {
        toast.error("Cartão não encontrado");
        return;
      }
      setCard(found as Found);
    } catch {
      if (sequence === lookupSequence.current) toast.error("Não foi possível consultar o cartão. Tente novamente.");
    } finally {
      if (sequence === lookupSequence.current) setBusy(false);
    }
  }

  async function confirm() {
    if (!card || !partner) return;
    const purchase = Number(purchaseAmount);
    const discount = Number(amount);
    if (!purchaseAmount || !Number.isFinite(purchase) || purchase <= 0) {
      toast.error("Informe o valor total da compra");
      return;
    }
    if (!Number.isFinite(discount) || discount < 0 || discount > purchase) {
      toast.error("O desconto deve ser menor ou igual ao valor da compra");
      return;
    }
    if (!benefitId && !product.trim()) {
      toast.error("Selecione o benefício ou digite o produto comprado");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("card_usage").insert({
      card_id: card.id,
      customer_id: card.customer_id,
      partner_id: partner.id,
      employee_id: employee?.id ?? null,
      benefit_id: benefitId || null,
      product_description: product.trim() || null,
      purchase_amount: purchase,
      amount_saved: discount,
    });
    setBusy(false);
    if (error) {
      toast.error("Não foi possível registrar", { description: error.message });
      return;
    }
    toast.success("Benefício validado!");
    setCard(null);
    setCode("");
    setPurchaseAmount("");
    setAmount("");
    setProduct("");
    setBenefitId("");
  }

  if (!partner) return <p className="text-sm text-muted-foreground">Cadastre sua empresa primeiro.</p>;
  if (employee && !employee.can_validate)
    return <p className="text-sm text-muted-foreground">Seu acesso para validar cartões está bloqueado. Fale com o responsável do estabelecimento.</p>;

  const valid = card?.status === "ativo";

  return (
    <div className="max-w-lg">
      <PageHeader title="Validar cartão" description="Informe o código do QR Code ou o número do cartão" />

      <div className="rounded-2xl border border-border bg-card p-4 shadow-card">
        <Label>Código do cartão</Label>
        <Button className="mt-2 w-full" variant="secondary" disabled={busy} onClick={() => setScanning((v) => !v)}>
          <Camera className="size-4" /> {scanning ? "Fechar câmera" : "Ler QR Code com a câmera"}
        </Button>
        {scanning ? <QrScanner onResult={handleScan} onClose={() => setScanning(false)} /> : null}
        <div className="mt-3 flex gap-2">
          <Input value={code} disabled={busy} onChange={(e) => { setCode(e.target.value); setCard(null); }} placeholder="QR ou número" />
          <Button onClick={() => search()} disabled={busy || !code}>
            Buscar
          </Button>
        </div>
      </div>

      {card ? (
        <div className="mt-4 rounded-2xl border border-border bg-card p-4 shadow-card">
          <div className="flex items-center gap-2">
            {valid ? (
              <CheckCircle2 className="size-6 text-primary" />
            ) : (
              <XCircle className="size-6 text-destructive" />
            )}
            <div>
              <p className="font-bold">{card.card_number}</p>
              <p className="text-xs text-muted-foreground">
                {valid ? "Cartão ativo" : `Cartão ${card.status}`} • validade {dateBR(card.expires_at)}
              </p>
            </div>
          </div>

          {valid ? (
            <div className="mt-4 space-y-3">
              <div>
                <Label>Benefício utilizado</Label>
                <select
                  className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                  value={benefitId}
                  onChange={(e) => setBenefitId(e.target.value)}
                >
                  <option value="">Selecione</option>
                  {(benefits ?? []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Produto comprado {benefitId ? "(opcional)" : ""}</Label>
                <Input
                  className="mt-1"
                  maxLength={200}
                  value={product}
                  onChange={(e) => setProduct(e.target.value)}
                  placeholder="Digite o produto caso não esteja cadastrado"
                />
              </div>
              <div>
                <Label>Valor total da compra ({brl(0).replace(/[\d.,\s]/g, "")})</Label>
                <Input
                  className="mt-1"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={purchaseAmount}
                  onChange={(e) => setPurchaseAmount(e.target.value)}
                />
              </div>
              <div>
                <Label>Desconto aplicado ({brl(0).replace(/[\d.,\s]/g, "")})</Label>
                <Input
                  className="mt-1"
                  type="number"
                  min="0"
                  max={purchaseAmount || undefined}
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <Button onClick={confirm} disabled={busy} className="w-full">
                Confirmar validação
              </Button>
            </div>
          ) : (
            <p className="mt-3 text-sm text-destructive">
              Este cartão não está ativo e não pode receber benefícios.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
