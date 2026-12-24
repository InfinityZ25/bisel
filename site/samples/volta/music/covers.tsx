/* Their covers: each one flat shape in a flat colour, and one thing wrong with it. */
import type { ReactNode } from "react";

const art: Record<string, ReactNode> = {
  lorry: (
    <>
      <path fill="#e3d6bd" d="M0 0h100v100H0z" />
      <path fill="#b9472f" d="M22 38h43v27H22z" />
      <path fill="#2a2a2c" d="M67 47h8l6 9v9H67z" />
      <path fill="#e3d6bd" d="M70 50h4l3.5 5.5H70z" />
      <circle cx="33" cy="67" r="6.5" fill="#2a2a2c" /><circle cx="56" cy="67" r="6.5" fill="#2a2a2c" /><circle cx="74" cy="67" r="6.5" fill="#2a2a2c" />
      <path fill="#2a2a2c" d="M0 73h100v1.5H0z" />
      <circle cx="80" cy="20" r="7" fill="#d99b3d" />
    </>
  ),
  salt: (
    <>
      <path fill="#1f4a52" d="M0 0h100v100H0z" />
      <path fill="#e9e2d2" d="M0 62c14-7 22 5 36 0s22-7 34-1 20 3 30-2v41H0z" />
      <path fill="#f0a88c" d="M50 14a24 24 0 0 1 24 24H26a24 24 0 0 1 24-24z" />
      <path stroke="#1f4a52" strokeWidth="2.5" d="M20 74h16M44 80h22M72 72h12M30 90h26" />
    </>
  ),
  contraflow: (
    <>
      <path fill="#141416" d="M0 0h100v100H0z" />
      {[0, 1, 2, 3, 4].map((row) => <path key={row} fill={row === 2 ? "#141416" : "#eceae4"} stroke="#eceae4" strokeWidth={row === 2 ? 1.5 : 0} d={row === 2 ? `M78 ${12 + row * 17}l-14 5.5 14 5.5H36L22 ${17.5 + row * 17}l14-5.5z` : `M22 ${12 + row * 17}l14 5.5-14 5.5h42l14-5.5-14-5.5z`} />)}
    </>
  ),
  goats: (
    <>
      <path fill="#d9c25a" d="M0 0h100v100H0z" />
      <path fill="#57643a" d="M0 78 30 40l16 20 14-26 40 44v22H0z" />
      <path fill="#f6f1e2" d="M52 31h13l5 5h5l-1 5h-6l-2 7v7h-2.5v-7H56v7h-2.5V44c-3-2-3.5-8-1.5-13zM70 36l1.5-7 1.5 7z" />
    </>
  ),
  layby: (
    <>
      <path fill="#2c3340" d="M0 0h100v100H0z" />
      <path fill="#3c4556" d="M0 58h100v42H0z" />
      <path fill="#f3e6b8" d="M70 57V26h1.5v31zM60 25h12v2.5H60z" />
      <path fill="#f3e6b8" opacity=".24" d="m60 28-12 48h32L72 28z" />
      <path fill="#cfd6e2" d="M53 70h22v3.5H53zM56 73.5h2V79h-2zM70 73.5h2V79h-2z" />
    </>
  ),
  kettle: (
    <>
      <path fill="#c8d5cf" d="M0 0h100v100H0z" />
      <path fill="#d9573b" d="M30 40h36l5 36H25z" />
      <path fill="none" stroke="#24302c" strokeWidth="4" d="M34 40c0-18 28-18 28 0" />
      <path fill="#24302c" d="m70 50 15-9v6l-13 13zM45 34h6v6h-6z" />
      <circle cx="48" cy="60" r="5" fill="#c8d5cf" /><path stroke="#d9573b" strokeWidth="2" d="M48 60v-4" />
    </>
  ),
};
export const Cover = ({ id }: { id: string }) => <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden className="block size-full!">{art[id]}</svg>;
