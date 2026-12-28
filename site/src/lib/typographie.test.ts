import { expect, it } from "vitest";
import { espaces } from "./typographie";

it("colle les signes doubles au mot qui précède, dans le texte seulement", () => {
  expect(espaces(`<h1 title="a ?">Votre club ?</h1>`)).toBe(
    `<h1 title="a ?">Votre club\u00a0?</h1>`,
  );
  const code = `<script>a ? b : c</script><style>a { b : c }</style>`;
  expect(espaces(code)).toBe(code);
});
