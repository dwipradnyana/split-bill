import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BillToucan } from "./BillToucan";
import { Critter } from "./Critter";
import { CritterStack } from "./CritterStack";

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) =>
  renderToStaticMarkup(el);

describe("Bill the toucan", () => {
  it("celebrates with confetti and happy eyes", () => {
    const out = html(createElement(BillToucan, { pose: "party", size: 120 }));
    expect(out).toContain('data-part="confetti"');
    expect(out).toContain('data-part="eyes-happy"');
    expect(out).not.toContain('data-part="eyes-open"');
  });

  it("snores when asleep", () => {
    const out = html(createElement(BillToucan, { pose: "sleep", size: 64 }));
    expect(out).toContain('data-part="zzz"');
    expect(out).toContain('data-part="eyes-sleep"');
  });

  it("holds a receipt only in the receipt pose", () => {
    expect(
      html(createElement(BillToucan, { pose: "receipt", size: 64 })),
    ).toContain('data-part="receipt"');
    expect(
      html(createElement(BillToucan, { pose: "wave", size: 64 })),
    ).not.toContain('data-part="receipt"');
  });

  it("is hidden from screen readers unless labelled", () => {
    expect(
      html(createElement(BillToucan, { pose: "wave", size: 64 })),
    ).toContain('aria-hidden="true"');
    const labelled = html(
      createElement(BillToucan, {
        pose: "wave",
        size: 64,
        label: "Bill the toucan waving",
      }),
    );
    expect(labelled).toContain('role="img"');
    expect(labelled).toContain('aria-label="Bill the toucan waving"');
    expect(labelled).not.toContain("aria-hidden");
  });

  it("draws at the size asked for", () => {
    expect(
      html(createElement(BillToucan, { pose: "calm", size: 44 })),
    ).toContain('width="44"');
  });
});

describe("Critter", () => {
  it("uses the animal's tint by default", () => {
    const out = html(createElement(Critter, { kind: "owl", size: 40 }));
    expect(out).toContain("#DDE8FA");
    expect(out).toContain('data-animal="owl"');
  });

  it("takes a background and a label", () => {
    const out = html(
      createElement(Critter, {
        kind: "fox",
        size: 40,
        bg: "#FFF6E9",
        label: "Ayu",
      }),
    );
    expect(out).toContain("#FFF6E9");
    expect(out).toContain('aria-label="Ayu"');
  });
});

describe("CritterStack", () => {
  it("shows up to max faces, then +N", () => {
    const out = html(
      createElement(CritterStack, {
        kinds: ["fox", "bear", "cat", "frog", "owl"],
        max: 3,
      }),
    );
    expect(out.match(/data-animal=/g)).toHaveLength(3);
    expect(out).toContain("+2");
  });
});
