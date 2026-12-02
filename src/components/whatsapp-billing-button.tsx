import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { whatsappBillingLink } from "@/lib/whatsapp-billing";

export function WhatsappBillingButton(props: {
  name?: string | null;
  phone?: string | null;
  amount?: number | null;
  dueDate?: string | null;
  status?: string | null;
}) {
  const href = whatsappBillingLink(props);
  const needsAttention = props.status === "pendente" || props.status === "atrasado";
  return (
    <Button
      type="button"
      size="sm"
      variant={needsAttention ? "default" : "outline"}
      disabled={!href}
      title={href ? "Abrir cobrança pronta no WhatsApp" : "Cliente sem telefone válido cadastrado"}
      aria-label={`Cobrar via WhatsApp: ${props.name || "cliente"}`}
      onClick={() => { if (href) window.open(href, "_blank", "noopener,noreferrer"); }}
    >
      <MessageCircle className="size-4 shrink-0" /> Cobrar via WhatsApp
    </Button>
  );
}