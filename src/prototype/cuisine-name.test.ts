import { describe, expect, it } from "vitest";
import { cuisineFromName } from "./cuisine-name";

describe("cuisineFromName", () => {
  it.each([
    ["Sushi Bar Ilha", "japanese"],
    ["Temakeria do Centro", "japanese"],
    ["Pizzaria Bella", "pizza"],
    ["Churrascaria Gaúcha", "steak_house"],
    ["Hamburgueria Artesanal", "burger"],
    ["Monster Burger", "burger"],
    ["Peixaria do Zé", "seafood"],
    ["Restaurante Frutos do Mar", "seafood"],
    ["Bar do Camarão", "seafood"],
    ["Trattoria Nonna", "italian"],
  ])("%s → %s", (name, cuisine) => expect(cuisineFromName(name)).toBe(cuisine));

  it.each(["Bar do Japa", "Grill da Praia", "Cantina do Porto", "Restaurante Ostradamus", "Pizzolatto Café", "Burgerking"])("%s → nada", (name) =>
    expect(cuisineFromName(name)).toBeNull(),
  );
});
