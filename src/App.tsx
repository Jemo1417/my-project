import React from 'react';
import { AuditReportModal } from './components/AuditReportModal.tsx';
import { InstallIosModal } from './components/InstallIosModal.tsx';
import { Layout } from './components/Layout.tsx';
import { PinLockModal } from './components/PinLockModal.tsx';
import { SmartSearchModal } from './components/SmartSearchModal.tsx';
import { MadarProvider, useMadar } from './context/MadarContext.tsx';
import { DataUsagePage } from './pages/DataUsagePage.tsx';
import { DevicesPage } from './pages/DevicesPage.tsx';
import { LockdownPage } from './pages/LockdownPage.tsx';
import { OverviewPage } from './pages/OverviewPage.tsx';
import { SecurityFortressPage } from './pages/SecurityFortressPage.tsx';
import { SleepSchedulePage } from './pages/SleepSchedulePage.tsx';
import { SpeedTestPage } from './pages/SpeedTestPage.tsx';
import { WifiSettingsPage } from './pages/WifiSettingsPage.tsx';

const MadarContent: React.FC = () => {
  const { activeTab } = useMadar();

  const renderPage = () => {
    switch (activeTab) {
      case 'overview':
        return <OverviewPage />;
      case 'lockdown':
        return <LockdownPage />;
      case 'wifi':
        return <WifiSettingsPage />;
      case 'sleep':
        return <SleepSchedulePage />;
      case 'devices':
        return <DevicesPage />;
      case 'usage':
        return <DataUsagePage />;
      case 'speedtest':
        return <SpeedTestPage />;
      case 'security':
        return <SecurityFortressPage />;
      default:
        return <OverviewPage />;
    }
  };

  return (
    <>
      <Layout>{renderPage()}</Layout>
      <PinLockModal />
      <InstallIosModal />
      <AuditReportModal />
      <SmartSearchModal />
    </>
  );
};

export function App() {
  return (
    <MadarProvider>
      <MadarContent />
    </MadarProvider>
  );
}

export default App;
