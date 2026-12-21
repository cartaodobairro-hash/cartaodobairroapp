import { afterEach, describe, expect, it, vi } from "vitest";
import { fitImageDimensions, IMAGE_PRESETS, optimizedImageName, optimizeImageFile } from "./image-optimization";

afterEach(() => vi.unstubAllGlobals());

describe("otimização de imagens", () => {
  it("limita banners a 1600 × 900 sem alterar a proporção", () => {
    expect(fitImageDimensions(4000, 3000, IMAGE_PRESETS.banner.maxWidth, IMAGE_PRESETS.banner.maxHeight))
      .toEqual({ width: 1200, height: 900 });
  });

  it("limita fotos de produtos a 1280 × 960", () => {
    expect(fitImageDimensions(3000, 4000, IMAGE_PRESETS.benefit.maxWidth, IMAGE_PRESETS.benefit.maxHeight))
      .toEqual({ width: 720, height: 960 });
  });

  it("não aumenta imagens que já são pequenas", () => {
    expect(fitImageDimensions(320, 240, 1600, 900)).toEqual({ width: 320, height: 240 });
  });

  it("usa a extensão compatível com o arquivo comprimido", () => {
    expect(optimizedImageName("foto do celular.heic", "image/webp")).toBe("foto do celular.webp");
    expect(optimizedImageName("logo.png", "image/jpeg")).toBe("logo.jpg");
  });

  it("mantém a meta de 250 KB para banners e produtos", () => {
    expect(IMAGE_PRESETS.banner.targetBytes).toBe(250 * 1024);
    expect(IMAGE_PRESETS.benefit.targetBytes).toBe(250 * 1024);
  });

  it.each(["image/png", "image/jpeg"])("comprime %s mesmo quando createImageBitmap falha", async (type) => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new Error("decode failed")));
    class TestImage {
      naturalWidth = 2000;
      naturalHeight = 1000;
      onload: (() => void) | null = null;
      set src(value: string) { if (value) this.onload?.(); }
    }
    class TestReader {
      result = "data:image/png;base64,test";
      onload: (() => void) | null = null;
      readAsDataURL() { this.onload?.(); }
    }
    const drawImage = vi.fn();
    vi.stubGlobal("Image", TestImage);
    vi.stubGlobal("FileReader", TestReader);
    vi.stubGlobal("document", { createElement: () => ({
      width: 0, height: 0,
      getContext: () => ({ drawImage }),
      toBlob: (callback: (blob: Blob) => void) => callback(new Blob(["compressed"], { type: "image/webp" })),
    }) });
    const result = await optimizeImageFile(new File(["original"], "logo.png", { type }), "logo");
    expect(result.type).toBe("image/webp");
    expect(drawImage).toHaveBeenCalledWith(expect.any(TestImage), 0, 0, 512, 256);
  });
});
