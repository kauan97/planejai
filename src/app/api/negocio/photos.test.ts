import { describe, expect, it } from "vitest";
import { PHOTO_BYTES_MAX, PHOTO_KEY, photoFormat, photoKeys, photoProblem, readPhotoKeys, typeOfKey } from "./photos";

const jpeg = (size = 1000) => ({ size, bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]) });
const webp = () => {
  const b = new Uint8Array(16);
  b.set([..."RIFF"].map((c) => c.charCodeAt(0)), 0);
  b.set([..."WEBP"].map((c) => c.charCodeAt(0)), 8);
  return { size: 16, bytes: b };
};
const uuid = "0f8fad5b-d9cb-469f-a165-70867728950e";

describe("Cadastre seu negócio: photos", () => {
  it("up to 8 shrunk JPEGs pass", () => {
    expect(photoProblem([])).toBeNull();
    expect(photoProblem(Array.from({ length: 8 }, () => jpeg()))).toBeNull();
    expect(photoProblem([webp(), jpeg()])).toBeNull();
    expect(photoFormat(webp().bytes)).toBe("webp");
    expect(photoFormat(jpeg().bytes)).toBe("jpg");
  });
  it("too many, too big, empty or not a JPEG (by its bytes, not its name) are refused", () => {
    expect(photoProblem(Array.from({ length: 9 }, () => jpeg()))).toBe("demais");
    expect(photoProblem([jpeg(PHOTO_BYTES_MAX + 1)])).toBe("grande");
    expect(photoProblem([jpeg(0)])).toBe("grande");
    expect(photoProblem([{ size: 10, bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) }])).toBe("formato");
  });
  it("keys live in one random folder per submission, the only shape the admin serves", () => {
    const keys = photoKeys(uuid, ["webp", "jpg", "webp"]);
    expect(keys).toEqual([`negocios/${uuid}/1.webp`, `negocios/${uuid}/2.jpg`, `negocios/${uuid}/3.webp`]);
    expect(keys.map(typeOfKey)).toEqual(["image/webp", "image/jpeg", "image/webp"]);
    expect(keys.every((k) => PHOTO_KEY.test(k))).toBe(true);
    expect(PHOTO_KEY.test("negocios/../segredo/1.jpg")).toBe(false);
    expect(PHOTO_KEY.test(`negocios/${uuid}/9.jpg`)).toBe(false);
  });
  it("the column is read defensively", () => {
    expect(readPhotoKeys(JSON.stringify([`negocios/${uuid}/1.jpg`, "../x", 3]))).toEqual([`negocios/${uuid}/1.jpg`]);
    expect(readPhotoKeys("not json")).toEqual([]);
    expect(readPhotoKeys(null)).toEqual([]);
  });
});
