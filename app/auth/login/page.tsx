import { LoginForm } from "@/components/login-form";
import { BrandLogo } from "@/components/brand-logo";
import { BgCircles } from "@/components/bg-circles";
import * as motion from "motion/react-client";

export default function Page() {
  return (
    // Mobile: stacked column (logo on top, card below)
    // md+: side-by-side row, same as before
    <div className="relative flex min-h-svh w-full flex-col items-center justify-center gap-6 overflow-hidden px-4 py-8 sm:gap-8 md:flex-row md:justify-evenly md:gap-0 md:p-10">
      {/* Light-blue background circles from the Figma design */}
      <BgCircles />

      {/* Foreground content, layered above the circles */}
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
        <LoginForm />
      </motion.div>
    </div>
  );
}
