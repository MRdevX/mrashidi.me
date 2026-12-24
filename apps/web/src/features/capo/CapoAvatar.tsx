import type { ReactNode } from "react";
import { cn } from "@/lib/classNames";
import type { CapoAgentName } from "./capo.content";

export type CapoAvatarName = CapoAgentName | "gabagool";

const INK = "#1C1C1E";
const CREAM = "#F4EBDD";
const GOLD = "#D4A84B";

interface Skin {
  skin: string;
  shade: string;
}

function Shoulders({ fill }: { fill: string }) {
  return <path d="M6 66 C6 51 17 45 32 45 C47 45 58 51 58 66 Z" fill={fill} />;
}

function Head({ skin, shade, wide = false }: Skin & { wide?: boolean }) {
  return (
    <>
      <rect x="27" y="36" width="10" height="10" rx="3" fill={shade} />
      <circle cx={wide ? 19 : 20} cy="30" r="3.2" fill={shade} />
      <circle cx={wide ? 45 : 44} cy="30" r="3.2" fill={shade} />
      <ellipse cx="32" cy="28" rx={wide ? 13 : 12} ry="14" fill={skin} />
      <path d="M32 29 q2.6 4.2 -0.8 5.2" fill="none" stroke={shade} strokeWidth="1.4" strokeLinecap="round" />
    </>
  );
}

function Eyes({ left = 1.7, right = 1.7 }: { left?: number; right?: number }) {
  return (
    <>
      <circle cx="27" cy="28.5" r={left} fill={INK} />
      <circle cx="37" cy="28.5" r={right} fill={INK} />
    </>
  );
}

function Line({ d, color = INK, width = 1.6 }: { d: string; color?: string; width?: number }) {
  return <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
}

function ShirtAndTie({ shirt, tie }: { shirt: string; tie?: string }) {
  return (
    <>
      <path d="M26 45 L32 56 L38 45 Z" fill={shirt} />
      {tie && <path d="M30.5 47 L33.5 47 L34.5 58 L32 61 L29.5 58 Z" fill={tie} />}
    </>
  );
}

function Silvio() {
  const hair = "#2B2018";
  return (
    <>
      <Shoulders fill="#26262A" />
      <ShirtAndTie shirt={CREAM} tie="#7A1F1F" />
      <Head skin="#E2AE86" shade="#C98F67" />
      <path
        d="M19.5 25 C17 11 23 2 34 1.5 C44 1 49 8 46 18 C45.5 21 45 23 44.5 26 C43 19 38 16.5 31 17 C25 17.5 21 20 19.5 25 Z"
        fill={hair}
      />
      <Line d="M23 10 C29 3.5 40 3.5 44.5 10" color="#5A4636" />
      <Line d="M23.5 25 L30 26.2" color={hair} width={2.4} />
      <Line d="M34 26.2 L40.5 25" color={hair} width={2.4} />
      <Line d="M24.5 28.8 h5" width={1.9} />
      <Line d="M34.5 28.8 h5" width={1.9} />
      <Line d="M27 36.6 C29.5 35.6 33 35.9 35 36.2 C36 35.6 37 35 37.6 34.3" width={1.5} />
    </>
  );
}

function Melfi() {
  const hair = "#8C4A2B";
  return (
    <>
      <path
        d="M18 30 C16 15 24 10.5 32 10.5 C41 10.5 48 15 46 30 C46.5 37 47 42 48.5 47 L15.5 47 C17 42 17.5 37 18 30 Z"
        fill={hair}
      />
      <Shoulders fill="#E6D9C6" />
      <path d="M25 45 L32 57 L39 45 Z" fill="#9C3D3D" />
      <Head skin="#F0C4A0" shade="#D9A27C" />
      <path
        d="M20 25 C20.5 14 29 10.5 34 11.5 C41 12.5 45 18 44.5 25 C41 19 34 16.5 27 19 C24 20 22 22.5 20 25 Z"
        fill={hair}
      />
      <Eyes left={1.4} right={1.4} />
      <circle cx="27" cy="28.5" r="4" fill="none" stroke="#3A2A20" strokeWidth="1.3" />
      <circle cx="37" cy="28.5" r="4" fill="none" stroke="#3A2A20" strokeWidth="1.3" />
      <Line d="M31 28.5 h2" color="#3A2A20" width={1.3} />
      <Line d="M24 22.6 q3 -1.4 6 0" color={hair} width={1.4} />
      <Line d="M34 22.6 q3 -1.4 6 0" color={hair} width={1.4} />
      <Line d="M28.5 36 q3.5 2.4 7 0" color="#9C3D3D" width={1.5} />
      <circle cx="20" cy="34" r="1.3" fill={GOLD} />
      <circle cx="44" cy="34" r="1.3" fill={GOLD} />
    </>
  );
}

function Furio() {
  const hair = "#1E1612";
  return (
    <>
      <path
        d="M18 28 C17 14 25 9 32 9 C40 9 47 14 46 28 C47 36 48 44 46 51 L40 51 C42 42 43 34 42 28 L22 28 C21 34 22 42 24 51 L18 51 C16 44 17 36 18 28 Z"
        fill={hair}
      />
      <Shoulders fill="#141416" />
      <path d="M27.5 45 L32 53 L36.5 45 Z" fill="#BF865F" />
      <Head skin="#D9A27A" shade="#BF865F" />
      <path d="M20 24 C21 13 30 10 32 12 C34 10 43 13 44 24 C40 17 35 15 32 15.5 C29 15 24 17 20 24 Z" fill={hair} />
      <path
        d="M21 31 C22 40 27 43 32 43 C37 43 42 40 43 31 C41 37 37 39.5 32 39.5 C27 39.5 23 37 21 31 Z"
        fill={hair}
        opacity="0.35"
      />
      <Line d="M23.5 25 L30 25.4" color={hair} width={2.4} />
      <Line d="M34 25.4 L40.5 25" color={hair} width={2.4} />
      <Eyes />
      <Line d="M28.5 36.6 h7" width={1.5} />
      <circle cx="20" cy="33" r="1.3" fill={GOLD} />
    </>
  );
}

function Paulie() {
  const hair = "#151515";
  const wings = "#DCDCDC";
  return (
    <>
      <Shoulders fill="#7A2C3C" />
      <Line d="M14 52 L19 66" color={CREAM} />
      <Line d="M50 52 L45 66" color={CREAM} />
      <path d="M26 45 L32 50 L38 45 Z" fill="#62212F" />
      <Line d="M32 50 V66" color="#C9C2B8" width={1.2} />
      <Head skin="#E8B48F" shade="#CC9670" />
      <path
        d="M19.5 26 C18.5 13 25 8.5 32 8.5 C40 8.5 46 13 44.5 26 C44 21 42 18 40 17 C36 15.5 28 15.5 24 17 C22 18 20 21 19.5 26 Z"
        fill={hair}
      />
      <path d="M19.6 27 C19 22.5 19.8 19 22 17 C21.4 20.5 21.4 23.5 22 27 Z" fill={wings} />
      <path d="M44.4 27 C45 22.5 44.2 19 42 17 C42.6 20.5 42.6 23.5 42 27 Z" fill={wings} />
      <Line d="M23.5 25.4 L29.5 25.4" width={1.9} />
      <Line d="M34.5 24.6 Q37.5 21 40.5 23.4" width={1.9} />
      <Eyes left={1.5} right={1.9} />
      <Line d="M27.5 36.6 Q31 37.6 36.5 34.8" width={1.5} />
    </>
  );
}

function Harris() {
  const hair = "#5A3E2B";
  return (
    <>
      <Shoulders fill="#1F2A3A" />
      <ShirtAndTie shirt={CREAM} tie="#3D6FA3" />
      <circle cx="45" cy="54" r="2.3" fill={GOLD} />
      <Head skin="#F0C39E" shade="#D6A47E" />
      <path
        d="M20 25 C19.5 14 26 10 32 10 C39 10 45 14 44 25 C43 20 41 17.5 38 16.5 C34 18.5 26 18.5 22 19 C21 21 20.5 23 20 25 Z"
        fill={hair}
      />
      <Line d="M27 11.5 C26 14 26 16 27 18.5" color="#3D2A1D" width={1.2} />
      <Line d="M23.5 25 L30 25" color={hair} width={1.8} />
      <Line d="M34 25 L40.5 25" color={hair} width={1.8} />
      <Eyes />
      <Line d="M28.5 36.5 q3.5 1 7 0" width={1.5} />
      <Line d="M44.5 31 C47 34 46.5 40 43 45" color="#C9C2B8" width={1} />
      <circle cx="44.5" cy="31" r="1.3" fill={INK} />
    </>
  );
}

function Meadow() {
  const hair = "#2A1C16";
  return (
    <>
      <path
        d="M18 30 C16 15 24 10.5 32 10.5 C41 10.5 48 15 46 30 C46.5 38 47.5 45 49.5 52 L14.5 52 C16.5 45 17.5 38 18 30 Z"
        fill={hair}
      />
      <Shoulders fill="#8FA7C4" />
      <path d="M25 45 L32 55 L39 45 Z" fill={CREAM} />
      <Head skin="#F0C4A0" shade="#D9A27C" />
      <path
        d="M19.5 28 C19 15 27 11 32 11 C38 11 45 15 44.5 28 C43 21 39 17.5 32 15.5 C27 17.5 21.5 21 19.5 28 Z"
        fill={hair}
      />
      <Eyes left={1.5} right={1.5} />
      <Line d="M24 24 q3 -1.4 6 0" color={hair} width={1.4} />
      <Line d="M34 24 q3 -1.4 6 0" color={hair} width={1.4} />
      <Line d="M28.5 36 q3.5 2.4 7 0" color="#9C3D3D" width={1.5} />
      <rect x="21" y="52" width="22" height="10" rx="1.5" fill={CREAM} />
      <Line d="M32 52 v10" color="#B9A88C" width={1} />
    </>
  );
}

function Hesh() {
  const grey = "#D8D4CF";
  const shade = "#CF9F7E";
  return (
    <>
      <Shoulders fill="#7B5B3A" />
      <ShirtAndTie shirt={CREAM} />
      <Head skin="#EBC0A0" shade={shade} />
      <path d="M19 31 C18 23 20 19 22.5 17.5 C21.8 22 22 26 23 31 Z" fill={grey} />
      <path d="M45 31 C46 23 44 19 41.5 17.5 C42.2 22 42 26 41 31 Z" fill={grey} />
      <Line d="M27 16.5 q5 -1.5 10 0" color={shade} width={1} />
      <Line d="M26 19.5 q6 -1.5 12 0" color={shade} width={1} />
      <path
        d="M21 32 C22 42 27 45.5 32 45.5 C37 45.5 42 42 43 32 C41 37 38 38.5 36 38 C34 37 30 37 28 38 C26 38.5 23 37 21 32 Z"
        fill={grey}
      />
      <Eyes left={1.5} right={1.5} />
      <rect x="22.5" y="24.8" width="9" height="7.4" rx="2" fill="none" stroke="#2A2A2A" strokeWidth="1.4" />
      <rect x="32.5" y="24.8" width="9" height="7.4" rx="2" fill="none" stroke="#2A2A2A" strokeWidth="1.4" />
      <Line d="M23 22.5 q3.5 -1.2 7 0" color={grey} width={1.8} />
      <Line d="M34 22.5 q3.5 -1.2 7 0" color={grey} width={1.8} />
      <Line d="M29.5 40.5 q2.5 1.2 5 0" width={1.4} />
    </>
  );
}

function Artie() {
  return (
    <>
      <Shoulders fill={CREAM} />
      <path d="M25 45 Q32 50 39 45 L36 51 Q32 53 28 51 Z" fill="#B23A3A" />
      {[
        [26, 55],
        [26, 61],
        [38, 55],
        [38, 61],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.2" fill="#B9AE9E" />
      ))}
      <Head skin="#E8B48F" shade="#CC9670" wide />
      <path
        d="M20 21 C15.5 18 16 9.5 22.5 8.5 C23.5 3 31 1 34 5 C38 1.5 45.5 3.5 45.5 10 C50 12 49 20 44 21 Z"
        fill="#FFFFFF"
      />
      <rect x="20" y="17.5" width="24" height="5" rx="1.2" fill="#EDE6DA" />
      <Line d="M25 29 q2 -2.2 4 0" width={1.7} />
      <Line d="M35 29 q2 -2.2 4 0" width={1.7} />
      <path
        d="M25 34.6 C27 32 30 32.5 32 34 C34 32.5 37 32 39 34.6 C36.5 36 34 35.6 32 35.1 C30 35.6 27.5 36 25 34.6 Z"
        fill="#2B2018"
      />
      <Line d="M27.5 37.6 q4.5 3.6 9 0" width={1.5} />
    </>
  );
}

function Christopher() {
  const hair = "#1A1410";
  return (
    <>
      <Shoulders fill="#1A1A1C" />
      <path d="M26 45 L32 55 L38 45 Z" fill="#3A5A7A" />
      <Line d="M27 46.5 Q32 53 37 46.5" color={GOLD} width={1.4} />
      <path d="M24 45.5 L30.5 58 L27 66 L20 66 Z" fill="#2C2C30" />
      <path d="M40 45.5 L33.5 58 L37 66 L44 66 Z" fill="#2C2C30" />
      <Head skin="#EBBF9A" shade="#D0A07B" />
      <path
        d="M20 24 L19 15 L23 17 L24 9 L28 13 L31 5.5 L34 12 L38 7 L39 13 L44.5 10.5 L43 18 L45 24 C41 19 36 17.5 32 17.5 C27 17.5 23 19.5 20 24 Z"
        fill={hair}
      />
      <Line d="M23.5 24.4 L30 25.8" color={hair} width={2} />
      <Line d="M34 25.8 L40.5 24.4" color={hair} width={2} />
      <Eyes />
      <Line d="M28.5 35.2 q3.5 -1.2 7 0" color={hair} width={1.2} />
      <Line d="M28.5 37.2 Q32 38.2 35.5 36.4" width={1.5} />
      <path d="M29 38.8 C29.5 42.8 34.5 42.8 35 38.8 C33.5 39.8 30.5 39.8 29 38.8 Z" fill={hair} />
    </>
  );
}

function Bobby() {
  const hair = "#2B211B";
  const skin = "#EBC0A0";
  const shade = "#CF9F7E";
  const blush = "#E3A48C";
  return (
    <>
      <path d="M3 66 C3 51 15 45 32 45 C49 45 61 51 61 66 Z" fill="#6B3A2A" />
      <path d="M25 45 L32 56 L39 45 Z" fill="#E9DFC9" />
      <path d="M23 45.5 L30.5 59 L27 66 L18 66 Z" fill="#7C4632" />
      <path d="M41 45.5 L33.5 59 L37 66 L46 66 Z" fill="#7C4632" />
      <rect x="26" y="36" width="12" height="10" rx="3" fill={shade} />
      <circle cx="18.5" cy="30" r="3.2" fill={shade} />
      <circle cx="45.5" cy="30" r="3.2" fill={shade} />
      <ellipse cx="32" cy="28.5" rx="13.5" ry="14.5" fill={skin} />
      <path d="M32 29 q2.6 4.2 -0.8 5.2" fill="none" stroke={shade} strokeWidth="1.4" strokeLinecap="round" />
      <path
        d="M18.5 26 C17.5 15 25 11 32 11 C39 11 46.5 15 45.5 26 C43.5 20 39 17 32 17 C25 17 20.5 20 18.5 26 Z"
        fill={hair}
      />
      <Eyes left={1.5} right={1.5} />
      <Line d="M23.5 24.2 q3.2 -1.3 6.4 0" color={hair} />
      <Line d="M34.1 24.2 q3.2 -1.3 6.4 0" color={hair} />
      <circle cx="23" cy="33" r="2.2" fill={blush} opacity="0.6" />
      <circle cx="41" cy="33" r="2.2" fill={blush} opacity="0.6" />
      <Line d="M28 36.5 q4 2.6 8 0" width={1.5} />
      <Line d="M27.5 41.5 q4.5 2 9 0" color={shade} width={1.2} />
    </>
  );
}

function Gabagool() {
  const fat = "#F2D6CF";
  return (
    <>
      <circle cx="32" cy="34" r="22" fill={CREAM} />
      <circle cx="32" cy="34" r="16.5" fill="none" stroke="#E0D4C0" strokeWidth="1.2" />
      <circle cx="31" cy="33" r="12" fill="#B84A4A" />
      <path d="M24 30 C27 28 29 31 32 29.5" fill="none" stroke={fat} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M26 37.5 C29 35.5 32 38.5 35 36" fill="none" stroke={fat} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="33" cy="40" r="1.4" fill={fat} />
      <circle cx="40.5" cy="25.5" r="4.6" fill={CREAM} />
      <circle cx="43.5" cy="31" r="3.8" fill={CREAM} />
      <circle cx="41" cy="36" r="2.6" fill={CREAM} />
      <circle cx="47" cy="25" r="0.9" fill="#B84A4A" />
      <circle cx="45" cy="21" r="0.7" fill="#B84A4A" />
      <circle cx="49" cy="29" r="0.6" fill="#B84A4A" />
    </>
  );
}

const avatars: Record<CapoAvatarName, { background: string; art: () => ReactNode }> = {
  silvio: { background: "#2E4A3B", art: Silvio },
  melfi: { background: "#2C3E57", art: Melfi },
  furio: { background: "#5A1E1E", art: Furio },
  paulie: { background: "#3B2D52", art: Paulie },
  harris: { background: "#33424F", art: Harris },
  meadow: { background: "#3F3557", art: Meadow },
  hesh: { background: "#4D3B22", art: Hesh },
  artie: { background: "#6B3A1F", art: Artie },
  christopher: { background: "#1F3B3B", art: Christopher },
  bobby: { background: "#2F4A36", art: Bobby },
  gabagool: { background: "#2A2A2C", art: Gabagool },
};

export function CapoAvatar({ name, className }: { name: CapoAvatarName; className?: string }) {
  const { background, art: Art } = avatars[name];
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={cn("shrink-0 overflow-hidden rounded-full", className)}>
      <rect width="64" height="64" fill={background} />
      <Art />
    </svg>
  );
}
