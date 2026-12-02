import { Copy, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { whatsappBillingLink, whatsappBillingMessage } from "@/lib/whatsapp-billing";

export function WhatsappBillingButton(props: {
  name?: string | null;
  phone?: string | null;
  amount?: number | null;
  dueDate?: string | null;
  status?: string | null;
}) {
  const href = whatsappBillingLink(props);
  const needsAttention = props.status === "pendente" || props.status === "atrasado";
  async function copyMessage() {
    const message = whatsappBillingMessage(props);
    try {
      try {
        await navigator.clipboard.writeText(message);
      } catch {
        const previousFocus = document.activeElement;
        const field = document.createElement("textarea");
        field.value = message;
        field.className = "sr-only";
        document.body.appendChild(field);
        try {
          field.select();
          if (!document.execCommand("copy")) throw new Error("Copy failed");
        } finally {
          field.remove();
          if (previousFocus instanceof HTMLElement) previousFocus.focus();
        }
      }
      toast.success("Mensagem de cobrança copiada!");
    } catch {
      toast.error("Não foi possível copiar. Abra o app em uma nova aba e tente novamente.");
    }
  }
  return (
    <div className="inline-flex shrink-0 items-center gap-1">
      {href ? (
        <Button asChild size="sm" variant={needsAttention ? "default" : "outline"}>
          <a href={href} target="_blank" rel="noopener noreferrer"
            title="Abrir cobrança pronta no WhatsApp"
            aria-label={`Cobrar via WhatsApp: ${props.name || "cliente"}`}>
            <MessageCircle className="size-4 shrink-0" /> Cobrar via WhatsApp
          </a>
        </Button>
      ) : (
        <Button type="button" size="sm" variant="outline" disabled title="Cliente sem telefone válido cadastrado">
          <MessageCircle className="size-4 shrink-0" /> Cobrar via WhatsApp
        </Button>
      )}
      <Button type="button" size="icon" variant="ghost" title="Copiar mensagem"
        aria-label={`Copiar mensagem de cobrança: ${props.name || "cliente"}`}
        onClick={() => void copyMessage()}>
        <Copy className="size-4" />
      </Button>
    </div>
  );
}