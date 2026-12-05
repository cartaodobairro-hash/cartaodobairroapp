import { describe, expect, it } from "vitest";
import { validateStory } from "./homepage-stories";

describe("stories da página principal", () => {
  it("aceita vídeo de 10 segundos e rejeita duração superior", () => {
    expect(() => validateStory(20, 10, true)).not.toThrow();
    expect(() => validateStory(20, 10.01, true)).toThrow();
    expect(() => validateStory(20, null, true)).toThrow();
  });
  it("aceita descontos de 0 a 100 por cento", () => {
    expect(() => validateStory(0, null, false)).not.toThrow();
    expect(() => validateStory(100, null, false)).not.toThrow();
    expect(() => validateStory(101, null, false)).toThrow();
    expect(() => validateStory(-1, null, false)).toThrow();
  });
});