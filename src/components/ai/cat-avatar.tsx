/** Original chubby-cat avatars in costumes (hand-drawn SVG, MyAI's own art). */
import type { ReactNode } from "react";
import { CATS, type CatId } from "@/lib/avatars";

export { CATS, type CatId };

const INK = "#3A302A";
const BLUSH = "#F5AFAF";
const sw = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };



const HEAD = "M50 30 C74 30 88 44 88 62 C88 78 72 86 50 86 C28 86 12 78 12 62 C12 44 26 30 50 30 Z";
const OPENING = "M50 40 C69 40 81 50 81 64 C81 77 68 84 50 84 C32 84 19 77 19 64 C19 50 31 40 50 40 Z";
const HOOD = "M50 12 C80 12 96 34 96 60 C96 84 76 95 50 95 C24 95 4 84 4 60 C4 34 20 12 50 12 Z";

function Ears({ fill = "#fff", inner = "#F7C6C6", right }: { fill?: string; inner?: string; right?: string }) {
  return (
    <g>
      <path d="M20 52 C17 36 21 23 27 17 C34 21 41 29 45 36 Z" fill={fill} {...sw} />
      <path d="M80 52 C83 36 79 23 73 17 C66 21 59 29 55 36 Z" fill={right ?? fill} {...sw} />
      <path d="M25 36 C25 30 27 26 28.5 24.5 C32 27.5 34.5 30.5 36.5 33.5 Z" fill={inner} />
      <path d="M75 36 C75 30 73 26 71.5 24.5 C68 27.5 65.5 30.5 63.5 33.5 Z" fill={inner} />
    </g>
  );
}

function Face({ y = 0, dark = false }: { y?: number; dark?: boolean }) {
  const eye = dark ? "#F4D35E" : INK;
  const line = dark ? "#F3EEE6" : INK;
  return (
    <g transform={`translate(0 ${y})`}>
      <circle cx="37" cy="60" r="3.4" fill={eye} />
      <circle cx="63" cy="60" r="3.4" fill={eye} />
      {!dark && <><circle cx="38.2" cy="58.8" r="1" fill="#fff" /><circle cx="64.2" cy="58.8" r="1" fill="#fff" /></>}
      <path d="M45.5 66 Q47.75 69.5 50 66.8 Q52.25 69.5 54.5 66" fill="none" stroke={line} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="27" cy="68" rx="6" ry="3.5" fill={BLUSH} opacity={dark ? 0.45 : 0.6} />
      <ellipse cx="73" cy="68" rx="6" ry="3.5" fill={BLUSH} opacity={dark ? 0.45 : 0.6} />
    </g>
  );
}

const Head = ({ fill = "#fff" }: { fill?: string }) => <path d={HEAD} fill={fill} {...sw} />;
const Hooded = ({ hood, children, top }: { hood: string; children?: ReactNode; top?: ReactNode }) => (
  <>
    {top}
    <path d={HOOD} fill={hood} {...sw} />
    {children}
    <path d={OPENING} fill="#fff" {...sw} />
    <Face y={3} />
  </>
);

const ART: Record<CatId, ReactNode> = {
  mochi: <><Ears /><Head /><Face /></>,
  tabby: (
    <>
      <Ears right="#F2B36F" />
      <Head />
      <path d="M58 31.5 C70 32 80 38 85 47 C78 46 70 42 64 37 Z" fill="#F2B36F" />
      <path d={HEAD} fill="none" {...sw} />
      <path d="M44 34 L45 41 M50 33 L50 41 M56 34 L55 41" stroke="#E19A50" strokeWidth="3" strokeLinecap="round" />
      <Face />
    </>
  ),
  kuro: <><Ears fill="#3A302A" inner="#7A5A55" /><Head fill="#3A302A" /><Face dark /></>,
  toast: (
    <>
      <path d="M50 22 C34 4 8 12 10 32 C3 42 4 54 5 63 C6 86 26 95 50 95 C74 95 94 86 95 63 C96 54 97 42 90 32 C92 12 66 4 50 22 Z" fill="#F3D29B" stroke="#B9783F" strokeWidth="4" strokeLinejoin="round" />
      <path d={OPENING} fill="#fff" {...sw} />
      <Face y={3} />
    </>
  ),
  berry: (
    <Hooded hood="#EF7676" top={
      <g fill="#7CB46B" {...sw} strokeWidth={2.5}>
        <path d="M50 16 C44 4 34 4 28 9 C36 12 42 15 50 16 Z" />
        <path d="M50 16 C56 4 66 4 72 9 C64 12 58 15 50 16 Z" />
        <path d="M50 16 C48 8 50 2 54 0" fill="none" />
      </g>
    }>
      {[[22, 34], [34, 24], [66, 24], [78, 34], [12, 58], [88, 58], [16, 80], [84, 80], [50, 22]].map(([x, y]) => (
        <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="1.8" ry="2.6" fill="#FFE59A" />
      ))}
    </Hooded>
  ),
  frog: (
    <Hooded hood="#8CC77A" top={
      <g>
        {[30, 70].map((x) => (
          <g key={x}><circle cx={x} cy="13" r="12" fill="#8CC77A" {...sw} /><circle cx={x} cy="11" r="7" fill="#fff" stroke={INK} strokeWidth="2" /><circle cx={x + 1} cy="12" r="3.6" fill={INK} /></g>
        ))}
      </g>
    } />
  ),
  bee: (
    <Hooded hood="#F7D35C" top={
      <g>
        <ellipse cx="14" cy="34" rx="12" ry="8" fill="#DDEFF7" {...sw} strokeWidth={2.5} transform="rotate(-30 14 34)" />
        <ellipse cx="86" cy="34" rx="12" ry="8" fill="#DDEFF7" {...sw} strokeWidth={2.5} transform="rotate(30 86 34)" />
        <path d="M40 16 C36 8 32 4 28 4 M60 16 C64 8 68 4 72 4" fill="none" {...sw} />
        <circle cx="27" cy="4" r="3.5" fill={INK} /><circle cx="73" cy="4" r="3.5" fill={INK} />
      </g>
    }>
      <path d="M14 34 C30 28 70 28 86 34 L91 44 C72 37 28 37 9 44 Z" fill="#5A4636" opacity="0.85" />
    </Hooded>
  ),
  shroom: (
    <>
      <Head />
      <path d="M6 50 C6 22 28 8 50 8 C72 8 94 22 94 50 C80 44 20 44 6 50 Z" fill="#E5604F" {...sw} />
      {[[30, 24, 5], [52, 17, 4], [70, 28, 5.5], [44, 34, 3], [16, 40, 3]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#fff" />)}
      <Face y={2} />
    </>
  ),
  chef: (
    <>
      <Ears />
      <Head />
      <g fill="#fff" {...sw}>
        <path d="M32 34 L32 24 L68 24 L68 34 C58 32 42 32 32 34 Z" />
        <path d="M32 25 C22 22 22 8 33 8 C36 0 48 -1 52 6 C58 0 72 2 70 12 C80 14 78 26 68 25 Z" />
      </g>
      <Face />
    </>
  ),
  bunny: (
    <Hooded hood="#F6C9D4" top={
      <g>
        {[34, 66].map((x, i) => (
          <g key={x} transform={`rotate(${i ? 12 : -12} ${x} 30)`}>
            <ellipse cx={x} cy="2" rx="9.5" ry="24" fill="#F6C9D4" {...sw} />
            <ellipse cx={x} cy="4" rx="4.5" ry="16" fill="#FBE5EB" />
          </g>
        ))}
      </g>
    } />
  ),
  wizard: (
    <>
      <Ears />
      <Head />
      <path d="M26 36 C34 24 42 8 52 2 C54 10 64 22 74 36 Z" fill="#8C7BD1" {...sw} />
      <ellipse cx="50" cy="37" rx="30" ry="6" fill="#8C7BD1" {...sw} />
      <path d="M46 18 l1.6 3.4 3.6.4 -2.7 2.4 .8 3.6 -3.3-1.9 -3.2 1.9 .8-3.6 -2.7-2.4 3.6-.4 Z" fill="#F7D35C" />
      <circle cx="60" cy="27" r="1.8" fill="#F7D35C" /><circle cx="36" cy="30" r="1.4" fill="#F7D35C" />
      <Face />
    </>
  ),
  crown: (
    <>
      <Ears />
      <Head />
      <path d="M32 36 L30 16 L41 26 L50 10 L59 26 L70 16 L68 36 C58 33 42 33 32 36 Z" fill="#F2C14E" {...sw} />
      <circle cx="50" cy="28" r="3" fill="#EF7676" /><circle cx="39" cy="31" r="2" fill="#7FB3E0" /><circle cx="61" cy="31" r="2" fill="#7FB3E0" />
      <Face />
    </>
  ),
};

/** Tall costumes get a taller frame so nothing is clipped. */
const VIEWBOX: Partial<Record<CatId, string>> = { bunny: "-10 -24 120 122" };

export function CatAvatar({ id, className }: { id: CatId; className?: string }) {
  return (
    <svg viewBox={VIEWBOX[id] ?? "-4 -4 108 104"} className={className} role="img" aria-label={`${CATS[id].label} cat`}>
      {ART[id]}
    </svg>
  );
}
