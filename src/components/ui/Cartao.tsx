import type { HTMLAttributes } from "react";

export function Cartao({
  className = "",
  ...resto
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-xl border border-linha bg-branco p-5 shadow-sm sm:p-6 ${className}`}
      {...resto}
    />
  );
}
