import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { PageTransition } from "@/components/PageTransition";
import Landing from "./pages/Landing";
import SignIn from "./pages/SignIn";
import SignUp from "./pages/SignUp";
import Dashboard from "./pages/Dashboard";
import Generate from "./pages/Generate";
import IdeaDetail from "./pages/IdeaDetail";
import FounderProfilePage from "./pages/FounderProfile";
import History from "./pages/History";
import Profile from "./pages/Profile";
import AccountSettings from "./pages/AccountSettings";
import Privacy from "./pages/Privacy";
import Support from "./pages/Support";
import About from "./pages/About";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

// AnimatePresence + a location-keyed <Routes> is the standard React Router +
// framer-motion pattern for cross-fading between screens instead of hard
// navigation cuts (needs its own component since useLocation() must run
// inside <BrowserRouter>). ProtectedRoute already wraps every /app/* screen
// in PageTransition; the public routes below wrap it themselves.
function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<PageTransition><Landing /></PageTransition>} />
        <Route path="/signin" element={<PageTransition><SignIn /></PageTransition>} />
        <Route path="/signup" element={<PageTransition><SignUp /></PageTransition>} />
        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/new"
          element={
            <ProtectedRoute>
              <Generate />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/history"
          element={
            <ProtectedRoute>
              <History />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/idea/:id"
          element={
            <ProtectedRoute>
              <IdeaDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/founder-profile"
          element={
            <ProtectedRoute>
              <FounderProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/account"
          element={
            <ProtectedRoute>
              <AccountSettings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/privacy"
          element={
            <ProtectedRoute>
              <Privacy />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/support"
          element={
            <ProtectedRoute>
              <Support />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/about"
          element={
            <ProtectedRoute>
              <About />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
      </Routes>
    </AnimatePresence>
  );
}

// This IS the real Romiia app now — was split across two disconnected
// projects (this root src/, hitting an old separate Supabase backend with a
// dead `generate-idea` function, and a `website/` subfolder nobody was
// actually viewing). Merged website/'s pages/lib/components in here so the
// URL people actually open is the one connected to the real, shared
// Supabase project (tlimxxzfirkmxwnbwxrm) the iOS app uses.
const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <AnimatedRoutes />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
