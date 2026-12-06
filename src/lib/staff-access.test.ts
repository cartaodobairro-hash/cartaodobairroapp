import { describe, expect, it } from "vitest";
import { moduleFromPath } from "./staff-access";

describe("acesso à divulgação administrativa", () => {
  it("mantém Stories na permissão existente de Banners sem acesso irrestrito", () => {
    expect(moduleFromPath("/admin/stories")).toBe("banners");
    expect(moduleFromPath("/admin/banners")).toBe("banners");
  });
});