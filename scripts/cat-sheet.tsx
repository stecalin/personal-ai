// Renders every cat avatar into one SVG preview sheet: npx tsx scripts/cat-sheet.tsx out.svg
import { renderToStaticMarkup } from "react-dom/server";
import { writeFileSync } from "node:fs";
import { CATS, CatAvatar, type CatId } from "../src/components/ai/cat-avatar";
const ids = Object.keys(CATS) as CatId[];
const cells = ids.map((id, i) => {
  const x = (i % 4) * 170, y = Math.floor(i / 4) * 190;
  return `<g transform="translate(${x + 15} ${y + 15})"><circle cx="70" cy="70" r="70" fill="#F3E9DC"/>${renderToStaticMarkup(<CatAvatar id={id} />).replace("<svg", '<svg x="10" y="10" width="120" height="120"')}<text x="70" y="170" text-anchor="middle" font-family="Helvetica" font-size="16" fill="#3A302A">${CATS[id].label} · Lv ${CATS[id].level}</text></g>`;
}).join("");
writeFileSync(process.argv[2], `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="600" viewBox="0 0 700 600"><rect width="700" height="600" fill="#F9F6EE"/>${cells}</svg>`);
