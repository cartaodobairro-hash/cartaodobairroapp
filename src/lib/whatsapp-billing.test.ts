import { describe, expect, it } from "vitest";
import { whatsappBillingLink, whatsappBillingMessage } from "./whatsapp-billing";

describe("WhatsApp billing destination", () => {
  it("opens the customer's Brazilian number, not the company support number", () => {
    const url = new URL(whatsappBillingLink({ phone: "(91) 99999-1234", name: "Ana" }));
    expect(url.origin + url.pathname).toBe("https://wa.me/5591999991234");
  });
  it("does not duplicate an existing country code", () => {
    const url = new URL(whatsappBillingLink({ phone: "+55 (91) 99999-1234" }));
    expect(url.pathname).toBe("/5591999991234");
  });
  it("provides the published account payment page without exposing an order or credential", () => {
    const url = new URL(whatsappBillingLink({ phone: "91999991234" }));
    const paymentUrl = url.searchParams.get("text")?.match(/https:\/\/\S+/)?.[0];
    expect(paymentUrl).toBe("https://cartaodobairro.online/app/pagamento");
  });
  it("disables billing without a valid customer phone", () => {
    expect(whatsappBillingLink({ phone: "123" })).toBe("");
    expect(whatsappBillingLink({ phone: null })).toBe("");
  });
  it("shares the full billing data between the link and clipboard, including without a phone", () => {
    const contact = { name: "Ana", phone: "91999991234", amount: 9.9, dueDate: "2026-12-02" };
    const linkedMessage = new URL(whatsappBillingLink(contact)).searchParams.get("text");
    expect(linkedMessage).toBe(whatsappBillingMessage(contact));
    expect(whatsappBillingMessage({ ...contact, phone: null })).toBe(linkedMessage);
  });
});