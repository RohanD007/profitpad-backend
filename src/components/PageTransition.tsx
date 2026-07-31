import { motion } from "framer-motion";
import type { ReactNode } from "react";

/** Wraps a page's content so navigating between routes fades instead of
 *  hard-cutting — paired with AnimatePresence around <Routes> in App.tsx.
 *  Used by ProtectedRoute (covers every /app/* screen) and individually by
 *  the public pages (Landing/SignIn/SignUp/NotFound).
 *
 *  Opacity ONLY, deliberately no transform (y/scale/etc): most pages here
 *  render AppShell, whose LiveBackground and TabBar rely on `position:
 *  fixed` to stay pinned to the viewport. Any transform on an ancestor
 *  creates a new containing block, which would silently turn those fixed
 *  elements into ones positioned relative to this wrapper instead of the
 *  viewport — the tab bar scrolling away instead of staying put. Opacity
 *  doesn't have that side effect. */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
