import { AnimatePresence } from "framer-motion";
import { ReactNode } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { ToastProvider } from "./components/shared/ui";
import { CallSimProvider } from "./lib/callSim";
import { LiveCallProvider, getMode } from "./lib/liveCall";
import Overview from "./pages/Overview";
import LiveOperations from "./pages/LiveOperations";
import HumanAssist, { WhisperVoiceProvider } from "./pages/HumanAssist";
import Claims from "./pages/Claims";
import CallHistory from "./pages/CallHistory";
import Intelligence from "./pages/Intelligence";
import KnowledgeBase from "./pages/KnowledgeBase";
import SettingsPage from "./pages/Settings";
import PayerLine from "./pages/PayerLine";

function CallProvider({ children }: { children: ReactNode }) {
  return getMode() === "live" ? <LiveCallProvider>{children}</LiveCallProvider> : <CallSimProvider>{children}</CallSimProvider>;
}

export default function App() {
  const loc = useLocation();
  if (loc.pathname === "/payer") {
    // The simulated payer line runs on its own, outside the specialist console.
    return (
      <ToastProvider>
        <PayerLine />
      </ToastProvider>
    );
  }
  return (
    <ToastProvider>
      <CallProvider>
        <WhisperVoiceProvider>
        <AppShell>
          <AnimatePresence mode="wait">
            <Routes location={loc} key={loc.pathname}>
              <Route path="/" element={<Overview />} />
              <Route path="/live" element={<LiveOperations />} />
              <Route path="/assist" element={<HumanAssist />} />
              <Route path="/claims" element={<Claims />} />
              <Route path="/calls" element={<CallHistory />} />
              <Route path="/intelligence" element={<Intelligence />} />
              <Route path="/knowledge" element={<KnowledgeBase />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Overview />} />
            </Routes>
          </AnimatePresence>
        </AppShell>
        </WhisperVoiceProvider>
      </CallProvider>
    </ToastProvider>
  );
}
