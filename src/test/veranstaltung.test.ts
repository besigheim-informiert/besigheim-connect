import { describe, it, expect } from "vitest";
import { istNetzwerktreffen, kategorien, veranstaltungen } from "@/data/veranstaltungen";
import {
  datumLabel,
  entfernungLabel,
  isoTag,
  istKommend,
  laeuftAm,
  passtZumOrt,
  tagLabel,
  terminTage,
  uhrzeitLabel,
} from "@/lib/veranstaltung";
import { vereine } from "@/data/vereine";
import { entfernungKm, isGemeinde } from "@/shared/gemeinden";
import type { Veranstaltung } from "@/shared/content-schema";

const basis: Veranstaltung = {
  id: "test",
  titel: "Testtermin",
  beschreibung: "Beschreibung",
  datum: "2026-10-22",
  uhrzeit: "18:00",
  ort: "Alte Kelter, Besigheim",
  vereinId: "quartier-besigheim",
  vereinName: "Netzwerk Quartier Besigheim",
  kategorie: "Soziales",
};

const heute = new Date(2026, 9, 22); // 22.10.2026, lokal

describe("istKommend", () => {
  it("zählt den laufenden Tag noch als kommend", () => {
    expect(istKommend({ datum: "2026-10-22" }, heute)).toBe(true);
  });

  it("schließt vergangene Tage aus", () => {
    expect(istKommend({ datum: "2026-10-21" }, heute)).toBe(false);
  });

  it("hält mehrtägige Veranstaltungen bis zum letzten Tag kommend", () => {
    const mehrtaegig = { datum: "2026-10-20", enddatum: "2026-10-25" };
    expect(istKommend(mehrtaegig, heute)).toBe(true);
    expect(istKommend({ datum: "2026-10-18", enddatum: "2026-10-21" }, heute)).toBe(false);
  });
});

describe("Datumsformatierung", () => {
  it("nutzt den lokalen Kalendertag, nicht UTC", () => {
    expect(tagLabel({ datum: "2026-10-22" })).toBe("22");
    expect(datumLabel({ datum: "2026-10-22" })).toBe("Donnerstag, 22. Oktober 2026");
  });

  it("zeigt bei mehrtägigen Veranstaltungen eine Spanne", () => {
    expect(tagLabel({ datum: "2026-09-18", enddatum: "2026-09-20" })).toBe("18–20");
    expect(datumLabel({ datum: "2026-09-18", enddatum: "2026-09-20" })).toBe(
      "Freitag, 18. September 2026 bis Sonntag, 20. September 2026"
    );
  });
});

describe("Tagesfilter des Kalenders", () => {
  it("trifft eintägige Veranstaltungen genau an ihrem Tag", () => {
    expect(laeuftAm({ datum: "2026-10-22" }, "2026-10-22")).toBe(true);
    expect(laeuftAm({ datum: "2026-10-22" }, "2026-10-21")).toBe(false);
    expect(laeuftAm({ datum: "2026-10-22" }, "2026-10-23")).toBe(false);
  });

  it("trifft mehrtägige Veranstaltungen an jedem Tag der Spanne", () => {
    const musiktage = { datum: "2026-09-18", enddatum: "2026-09-20" };
    expect(laeuftAm(musiktage, "2026-09-18")).toBe(true);
    expect(laeuftAm(musiktage, "2026-09-19")).toBe(true);
    expect(laeuftAm(musiktage, "2026-09-20")).toBe(true);
    expect(laeuftAm(musiktage, "2026-09-21")).toBe(false);
  });
});

describe("terminTage", () => {
  it("markiert jeden Tag einer mehrtägigen Veranstaltung", () => {
    const tage = terminTage([
      { datum: "2026-09-18", enddatum: "2026-09-20" },
      { datum: "2026-10-22" },
    ]);

    expect(tage.map(isoTag)).toEqual([
      "2026-09-18",
      "2026-09-19",
      "2026-09-20",
      "2026-10-22",
    ]);
  });

  it("kommt auch über Monatsgrenzen hinweg zurecht", () => {
    const tage = terminTage([{ datum: "2026-09-29", enddatum: "2026-10-02" }]);

    expect(tage.map(isoTag)).toEqual([
      "2026-09-29",
      "2026-09-30",
      "2026-10-01",
      "2026-10-02",
    ]);
  });
});

describe("istNetzwerktreffen", () => {
  it("erkennt Netzwerktreffen der Quartiersarbeit", () => {
    expect(istNetzwerktreffen({ ...basis, titel: "Großes Netzwerktreffen" })).toBe(true);
    expect(istNetzwerktreffen({ ...basis, titel: "netzwerktreffen im Herbst" })).toBe(true);
  });

  it("ignoriert andere Termine der Quartiersarbeit", () => {
    expect(istNetzwerktreffen({ ...basis, titel: "Stricken und Häkeln" })).toBe(false);
  });

  it("ignoriert Netzwerktreffen anderer Veranstalter", () => {
    expect(
      istNetzwerktreffen({
        ...basis,
        titel: "Großes Netzwerktreffen",
        vereinId: "spvgg-besigheim",
      })
    ).toBe(false);
  });
});

describe("kategorien", () => {
  it("enthält jede Kategorie der veröffentlichten Veranstaltungen genau einmal", () => {
    expect([...kategorien].sort()).toEqual(
      [...new Set(veranstaltungen.map((e) => e.kategorie))].sort()
    );
  });

  it("stellt die bevorzugte Reihenfolge voran", () => {
    expect(kategorien.indexOf("Begegnung")).toBeLessThan(kategorien.indexOf("Kultur"));
  });
});

describe("uhrzeitLabel", () => {
  it("zeigt die Uhrzeit mit \"Uhr\"", () => {
    expect(uhrzeitLabel({ uhrzeit: "18:00" })).toBe("18:00 Uhr");
  });

  it("zeigt \"Uhrzeit folgt\", solange keine Uhrzeit bekannt ist", () => {
    expect(uhrzeitLabel({})).toBe("Uhrzeit folgt");
  });
});

describe("Ortsfilter", () => {
  it("misst die Luftlinie ab Besigheim", () => {
    expect(entfernungKm("Besigheim")).toBe(0);
    expect(entfernungKm("Löchgau")).toBeGreaterThanOrEqual(2);
    expect(entfernungKm("Löchgau")).toBeLessThanOrEqual(5);
    expect(entfernungKm("Ludwigsburg")).toBeGreaterThan(10);
  });

  it("zeigt bei \"Alle Orte\" auch Termine ohne Gemeinde", () => {
    expect(passtZumOrt({}, null)).toBe(true);
    expect(passtZumOrt({}, "besigheim")).toBe(false);
    expect(passtZumOrt({}, 20)).toBe(false);
  });

  it("trennt Besigheim von der Umgebung", () => {
    expect(passtZumOrt({ gemeinde: "Besigheim" }, "besigheim")).toBe(true);
    expect(passtZumOrt({ gemeinde: "Löchgau" }, "besigheim")).toBe(false);
    expect(passtZumOrt({ gemeinde: "Löchgau" }, 5)).toBe(true);
    expect(passtZumOrt({ gemeinde: "Besigheim" }, 5)).toBe(true);
    expect(passtZumOrt({ gemeinde: "Ludwigsburg" }, 5)).toBe(false);
  });

  it("nennt die Entfernung nur außerhalb von Besigheim", () => {
    expect(entfernungLabel({ gemeinde: "Besigheim" })).toBeUndefined();
    expect(entfernungLabel({})).toBeUndefined();
    expect(entfernungLabel({ gemeinde: "Löchgau" })).toMatch(/^ca\. \d+ km von Besigheim$/);
  });
});

describe("Inhalte der Veranstaltungen", () => {
  const vereinsIds = new Set(vereine.map((v) => v.id));

  it.each(veranstaltungen.map((e) => [e.id, e] as const))("%s hat eine bekannte Gemeinde", (_id, e) => {
    if (e.gemeinde !== undefined) expect(isGemeinde(e.gemeinde)).toBe(true);
  });

  it.each(veranstaltungen.map((e) => [e.id, e] as const))("%s verlinkt nur auf vorhandene Vereine", (_id, e) => {
    if (e.vereinId !== undefined) expect(vereinsIds.has(e.vereinId)).toBe(true);
    expect(e.vereinName.trim()).not.toBe("");
  });
});
