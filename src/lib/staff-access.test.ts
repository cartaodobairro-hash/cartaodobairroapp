import { describe, expect, it } from "vitest";
import { assertStaffPermissionsWithin, moduleFromPath } from "./staff-access";

describe("acesso à divulgação administrativa", () => {
  it("mantém Stories na permissão existente de Banners sem acesso irrestrito", () => {
    expect(moduleFromPath("/admin/stories")).toBe("banners");
    expect(moduleFromPath("/admin/banners")).toBe("banners");
  });
});

describe("limites das permissões de colaboradores", () => {
  it("permite somente módulos e níveis que o responsável já possui", () => {
    const allowed = { clientes: "edit", banners: "view" };
    expect(() => assertStaffPermissionsWithin({ clientes: "view", banners: "view" }, allowed)).not.toThrow();
    expect(() => assertStaffPermissionsWithin({ financeiro: "view" }, allowed)).toThrow("Você só pode atribuir permissões que já possui.");
    expect(() => assertStaffPermissionsWithin({ banners: "edit" }, allowed)).toThrow("Você só pode atribuir permissões que já possui.");
  });
});