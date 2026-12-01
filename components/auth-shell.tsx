import { BrandLogo } from "@/components/brand-logo";
import { BgCircles } from "@/components/bg-circles";
import * as motion from "motion/react-client";

// Shared frame for the sign-in, password and auth error pages: logo on the
// left (on top on phones), the page's card on the right.
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-svh w-full flex-col items-center justify-center gap-6 overflow-hidden px-4 py-8 sm:gap-8 md:flex-row md:justify-evenly md:gap-0 md:p-10">
      <BgCircles />

      <motion.div
        className="relative z-10 flex w-full justify-center md:w-auto"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      >
        <BrandLogo className="w-44 sm:w-64 md:w-80 lg:w-[442px]" />
      </motion.div>

      <motion.div
        className="relative z-10 w-full max-w-sm shrink-0"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.2, ease: "easeOut" }}
      >
        {children}
      </motion.div>
    </div>
  );
}
