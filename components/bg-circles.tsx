import * as motion from "motion/react-client";

// The four light-blue background circles from the Figma "BG Designs" layer
// (login and time station screens). Drawn with CSS so they stay sharp at any
// size. Positions are the Figma 1440 x 1024 frame, as percentages.
const CIRCLES = [
  // big one, bottom left
  {
    className:
      "left-[-13.6%] top-[67.4%] h-[25.5vw] w-[27.3vw] min-h-40 min-w-44",
    delay: 0.1,
  },
  // top left
  {
    className: "left-[-0.9%] top-[12.6%] size-[11vw] min-h-24 min-w-24",
    delay: 0.25,
  },
  // top middle
  {
    className: "left-[50.1%] top-[18.4%] hidden size-[11vw] md:block",
    delay: 0.4,
  },
  // bottom right
  {
    className: "left-[85%] top-[74.5%] size-[11vw] min-h-24 min-w-24",
    delay: 0.55,
  },
];

export function BgCircles() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {CIRCLES.map((c) => (
        <motion.div
          key={c.className}
          className={`absolute rounded-full bg-[#E6EFFD] ${c.className}`}
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: c.delay, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}
