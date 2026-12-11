import { test, expect } from "../support/fixtures";

/**
 * Recipe costing is the core of the daily production page.
 * calcRecipe(recipe, flourKg, ingredients) is a plain function, so we load the website's own
 * js/recipes.js in the browser and check its results with known numbers.
 */
const INGREDIENTS = [
  { id: "flour", name: "Wheat flour", unit: "kg", price: 200 },
  { id: "sugar", name: "Sugar", unit: "kg", price: 300 },
  { id: "yeast", name: "Yeast", unit: "kg", price: 1500 },
  { id: "egg", name: "Egg", unit: "nos", price: 40 },
];

async function calc(page: import("@playwright/test").Page, recipe: object, flourKg: number | string) {
  await page.goto("/admin.html");
  return page.evaluate(async ([r, kg, ing]) => {
    const { calcRecipe } = await import("/js/recipes.js");
    return calcRecipe(r, kg, ing);
  }, [recipe, flourKg, INGREDIENTS] as const);
}

test.describe("Daily production – recipe costing", () => {
  test("dough recipe: flour plus ingredients that scale with the flour", async ({ page }) => {
    const recipe = {
      type: "dough", flourId: "flour",
      items: [
        { ingredientId: "sugar", mode: "ratio", value: 0.1 },  // 100 g sugar per kg of flour
        { ingredientId: "yeast", mode: "ratio", value: 0.02 }, // 20 g yeast per kg of flour
      ],
    };
    const r = await calc(page, recipe, 25);

    expect(r.lines.map((l: any) => [l.name, l.qty, l.cost])).toEqual([
      ["Wheat flour", 25, 5000],
      ["Sugar", 2.5, 750],
      ["Yeast", 0.5, 750],
    ]);
    expect(r.total).toBe(6500);
  });

  test("fixed amounts do not change with the flour", async ({ page }) => {
    const recipe = { type: "dough", flourId: "flour", items: [{ ingredientId: "egg", mode: "fixed", value: 12 }] };
    const small = await calc(page, recipe, 10);
    const big = await calc(page, recipe, 20);
    expect(small.lines[1].cost).toBe(480);
    expect(big.lines[1].cost).toBe(480);
    expect(big.total - small.total).toBe(2000); // only the extra 10 kg of flour
  });

  test("a filling (not a dough) ignores the flour amount", async ({ page }) => {
    const recipe = { type: "filling", items: [{ ingredientId: "sugar", mode: "ratio", value: 2 }, { ingredientId: "egg", mode: "fixed", value: 6 }] };
    const r = await calc(page, recipe, 50);
    expect(r.lines.map((l: any) => l.qty)).toEqual([2, 6]);
    expect(r.total).toBe(2 * 300 + 6 * 40);
  });

  test("an empty or invalid flour amount counts as zero", async ({ page }) => {
    const recipe = { type: "dough", flourId: "flour", items: [{ ingredientId: "sugar", mode: "ratio", value: 0.1 }] };
    expect((await calc(page, recipe, "")).total).toBe(0);
  });

  test("a deleted ingredient costs zero instead of breaking the page", async ({ page }) => {
    const recipe = { type: "filling", items: [{ ingredientId: "removed-item", mode: "fixed", value: 3 }] };
    const r = await calc(page, recipe, 0);
    expect(r.lines[0]).toMatchObject({ name: "?", cost: 0 });
    expect(r.total).toBe(0);
  });
});
