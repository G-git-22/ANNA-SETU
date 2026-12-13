import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoadingSpinner } from './components/Feedback';
import { PreferencesProvider } from './components/PreferencesProvider';
import { ToastProvider } from './components/ToastProvider';
import { WalkthroughProvider } from './components/walkthrough/WalkthroughProvider';
import { CommandLayout } from './layouts/CommandLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { LandingPage } from './pages/LandingPage';
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const HowItWorksPage = lazy(() =>
  import('./pages/HowItWorksPage').then((m) => ({ default: m.HowItWorksPage }))
);
const MathFoundationPage = lazy(() =>
  import('./pages/MathFoundationPage').then((m) => ({ default: m.MathFoundationPage }))
);
const ImpactUseCasesPage = lazy(() =>
  import('./pages/ImpactUseCasesPage').then((m) => ({ default: m.ImpactUseCasesPage }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const CommandCentrePage = lazy(() =>
  import('./pages/CommandCentrePage').then((m) => ({ default: m.CommandCentrePage }))
);
const ReliefCentresPage = lazy(() =>
  import('./pages/ReliefCentresPage').then((m) => ({ default: m.ReliefCentresPage }))
);
const ReliefPulsePage = lazy(() =>
  import('./pages/ReliefPulsePage').then((m) => ({ default: m.ReliefPulsePage }))
);
const FamilyDemandsPage = lazy(() =>
  import('./pages/FamilyDemandsPage').then((m) => ({ default: m.FamilyDemandsPage }))
);
const ResourceInventoryPage = lazy(() =>
  import('./pages/ResourceInventoryPage').then((m) => ({ default: m.ResourceInventoryPage }))
);
const MathLabPage = lazy(() =>
  import('./pages/MathLabPage').then((m) => ({ default: m.MathLabPage }))
);
const AllocationEnginePage = lazy(() =>
  import('./pages/AllocationEnginePage').then((m) => ({ default: m.AllocationEnginePage }))
);
const EmergencySimulatorPage = lazy(() =>
  import('./pages/EmergencySimulatorPage').then((m) => ({ default: m.EmergencySimulatorPage }))
);
const ImpactAnalyticsPage = lazy(() =>
  import('./pages/ImpactAnalyticsPage').then((m) => ({ default: m.ImpactAnalyticsPage }))
);
const AiAssistantPage = lazy(() =>
  import('./pages/AiAssistantPage').then((m) => ({ default: m.AiAssistantPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

export const App: React.FC = () => {
  return (
    <PreferencesProvider>
      <ToastProvider>
        <BrowserRouter>
        <WalkthroughProvider>
          <Suspense fallback={<LoadingSpinner label="Loading page..." />}>
            <Routes>
              {/* Public Website (6 pages) */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/how-it-works" element={<HowItWorksPage />} />
                <Route path="/mathematics" element={<MathFoundationPage />} />
                <Route path="/impact" element={<ImpactUseCasesPage />} />
                <Route path="/login" element={<LoginPage />} />
              </Route>

              {/* Authenticated Operations Workspace (11 pages) */}
              <Route element={<CommandLayout />}>
                <Route path="/command-centre" element={<CommandCentrePage />} />
                <Route path="/relief-centres" element={<ReliefCentresPage />} />
                <Route path="/relief-pulse" element={<ReliefPulsePage />} />
                <Route path="/family-demands" element={<FamilyDemandsPage />} />
                <Route path="/resource-inventory" element={<ResourceInventoryPage />} />
                <Route path="/math-lab" element={<MathLabPage />} />
                <Route path="/allocation-engine" element={<AllocationEnginePage />} />
                <Route path="/emergency-simulator" element={<EmergencySimulatorPage />} />
                <Route path="/impact-analytics" element={<ImpactAnalyticsPage />} />
                <Route path="/ai-assistant" element={<AiAssistantPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </WalkthroughProvider>
      </BrowserRouter>
    </ToastProvider>
    </PreferencesProvider>
  );
};

export default App;
