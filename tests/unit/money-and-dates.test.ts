import { describe, expect, it } from "vitest";
import { addMonths, isValidDate, monthRange, parseMonth, shiftMonth, todayInBrazil } from "@/lib/dates";
import { buildInstallments, splitAmount } from "@/lib/installments";
import { formatCents, parseMoneyInput } from "@/lib/money";

describe("valores", () => {
  it("lê e formata reais", () => {
    expect(parseMoneyInput("R$ 1.234,56")).toBe(123456);
    expect(parseMoneyInput("")).toBe(0);
    expect(parseMoneyInput("9".repeat(30))).toBe(1_000_000_000);
    expect(formatCents(123456).replace(/\s/g, " ")).toBe("R$ 1.234,56");
  });
});

describe("parcelas", () => {
  it("põe os centavos restantes nas primeiras", () => {
    expect(splitAmount(10000, 3)).toEqual([3334, 3333, 3333]);
    expect(splitAmount(20000, 3)).toEqual([6667, 6667, 6666]);
  });

  it("nunca perde centavos", () => {
    for (let count = 2; count <= 120; count++) {
      expect(splitAmount(98765, count).reduce((a, b) => a + b, 0)).toBe(98765);
    }
  });

  it("calcula o fim de mês a partir da data original", () => {
    expect(buildInstallments(9000, 4, "2027-01-31").map((p) => p.date)).toEqual([
      "2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30",
    ]);
  });
});

describe("datas", () => {
  it("trata ano bissexto e virada de ano", () => {
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-11-15", 2)).toBe("2027-01-15");
    expect(addMonths("2026-12-10", 0)).toBe("2026-12-10");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(monthRange("2026-12")).toEqual({ start: "2026-12-01", end: "2027-01-01" });
  });

  it("usa o dia do Brasil, não o UTC", () => {
    expect(todayInBrazil(new Date("2026-12-24T01:00:00Z"))).toBe("2026-12-23");
  });

  it("recusa datas inexistentes", () => {
    expect(isValidDate("2027-02-29")).toBe(false);
    expect(isValidDate("2028-02-29")).toBe(true);
    expect(isValidDate("abc")).toBe(false);
    expect(parseMonth("2026-13", "2026-12-23")).toBe("2026-12");
    expect(parseMonth(["2026-01"], "2026-12-23")).toBe("2026-12");
  });
});
