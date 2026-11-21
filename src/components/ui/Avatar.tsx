import { initial } from "@/lib/bill";

/** Round initial for a person. `highlight` uses the accent fill. */
export function Avatar({
  name,
  size = 58,
  highlight = false,
}: {
  name: string;
  size?: number;
  highlight?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.35) }}
      className={`font-display grid shrink-0 place-items-center rounded-full font-extrabold ${
        highlight ? "bg-accent text-on-accent" : "bg-card2 text-fg"
      }`}
    >
      {initial(name)}
    </span>
  );
}
