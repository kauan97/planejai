import { describe, expect, it } from "vitest";
import commonsFixture from "./__fixtures__/commons.json";
import sparqlFixture from "./__fixtures__/wikidata-sparql.json";
import { buildSparql, cleanAuthor, parseCommons, parseSparql, stripHtml, stripQuery, type CommonsResponse, type SparqlResponse } from "./wikidata";

describe("parseSparql (real response)", () => {
  it("extracts description, Wikipedia article and image file", () => {
    const item = parseSparql(sparqlFixture as SparqlResponse).get("Q2457088");
    expect(item).toEqual({
      id: "Q2457088",
      description: null,
      wikipediaUrl: "https://pt.wikipedia.org/wiki/Praia_da_Joaquina",
      imageFile: "Joaquina centro.JPG",
    });
  });

  it("picks the alphabetically first image when an item has several", () => {
    const img = (file: string) => ({ value: `http://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}` });
    const item = { value: "http://www.wikidata.org/entity/Q1" };
    const parsed = parseSparql({ results: { bindings: [{ item, image: img("Zeta.jpg") }, { item, image: img("Alfa.jpg") }] } });
    expect(parsed.get("Q1")?.imageFile).toBe("Alfa.jpg");
  });

  it("builds a VALUES query", () => {
    expect(buildSparql(["Q1", "Q2"])).toContain("VALUES ?item { wd:Q1 wd:Q2 }");
  });
});

describe("parseCommons (real response)", () => {
  it("returns a credited image with fixed dimensions and a clean URL", () => {
    const image = parseCommons(commonsFixture as CommonsResponse).get("Joaquina centro.JPG");
    expect(image).toBeDefined();
    expect(image!.width).toBeGreaterThan(0);
    expect(image!.height).toBeGreaterThan(0);
    expect(image!.url).not.toContain("?");
    expect(image!.author.length).toBeGreaterThan(0);
    expect(image!.license.length).toBeGreaterThan(0);
    expect(image!.page_url).toBe("https://commons.wikimedia.org/wiki/File:Joaquina_centro.JPG");
  });

  it("drops images without author or license", () => {
    const response: CommonsResponse = {
      query: {
        pages: [
          {
            title: "File:Sem credito.jpg",
            imageinfo: [{ url: "https://upload.wikimedia.org/x.jpg", width: 10, height: 10, descriptionurl: "https://commons.wikimedia.org/wiki/File:x", extmetadata: { LicenseShortName: { value: "CC BY 4.0" } } }],
          },
        ],
      },
    };
    expect(parseCommons(response).size).toBe(0);
  });
});

describe("helpers", () => {
  it("strips HTML from Commons credits", () => {
    expect(stripHtml('<a href="//x">Fulano &amp; Ciclano</a>\n')).toBe("Fulano & Ciclano");
  });

  it("cleans Commons authorship boilerplate", () => {
    expect(cleanAuthor("No machine-readable author provided. Herbert VAlterE assumed (based on copyright claims).")).toBe("Herbert VAlterE");
    expect(cleanAuthor("Fulano")).toBe("Fulano");
  });

  it("removes tracking params", () => {
    expect(stripQuery("https://x/a.jpg?utm_source=y")).toBe("https://x/a.jpg");
  });
});
