import React from 'react';
import { Accessibility, Calendar, Compass, QrCode, RotateCcw, Sparkles } from 'lucide-react';
import { useCampus } from '../../context/CampusContext';

export const DemoScenariosBar: React.FC = () => {
  const {
    dataMode,
    setDataMode,
    setUserPositionFromNode,
    setDestinationNodeId,
    setAccessibleOnly,
    activateQRCode,
    navigateToRoom,
    events,
    clearRoute,
    setActiveSection,
    setMapMode,
    showToast,
  } = useCampus();

  const ensureDemoMode = () => {
    if (dataMode !== 'demo') setDataMode('demo');
  };

  const runScenarioA = () => {
    ensureDemoMode();
    setAccessibleOnly(false);
    setUserPositionFromNode('node-main-gate', 'simulated');
    setDestinationNodeId('node-lib-entry');
    setMapMode('outdoor');
    setActiveSection('navigate');
    showToast('Demo A: Main Gate → Central Library');
  };

  const runScenarioB = () => {
    ensureDemoMode();
    setAccessibleOnly(false);
    setUserPositionFromNode('node-main-gate', 'simulated');
    setDestinationNodeId('node-cse-201');
    setMapMode('outdoor');
    setActiveSection('navigate');
    showToast('Demo B: Main Gate → CSE-201 (Upper Floor)');
  };

  const runScenarioC = () => {
    ensureDemoMode();
    setAccessibleOnly(true);
    setUserPositionFromNode('node-main-gate', 'simulated');
    setDestinationNodeId('node-cse-201');
    setMapMode('outdoor');
    setActiveSection('navigate');
    showToast('Demo C: Wheelchair-Accessible Route via Elevator');
  };

  const runScenarioD = () => {
    ensureDemoMode();
    setAccessibleOnly(false);
    activateQRCode('AIET-QR-IOS-01', 'simulated');
    setDestinationNodeId('node-aud-entry');
    setActiveSection('navigate');
    showToast('Demo D: QR Anchor (iOS Lab) → Main Auditorium');
  };

  const runScenarioE = () => {
    ensureDemoMode();
    setAccessibleOnly(false);
    setUserPositionFromNode('node-main-gate', 'simulated');
    const featured = events.find((e) => e.roomId) ?? events[0];
    if (featured?.roomId) {
      navigateToRoom(featured.roomId);
      showToast(`Demo E: Navigating to "${featured.title}"`);
    }
  };

  const resetDemo = () => {
    clearRoute();
    setAccessibleOnly(false);
    setUserPositionFromNode('node-main-gate', 'default');
    setMapMode('outdoor');
    setActiveSection('map');
    showToast('Demonstration state reset to Main Gate');
  };

  return (
    <div className="space-y-2 rounded-2xl border border-purple-500/25 bg-purple-500/5 p-3 dark:bg-purple-500/10">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300">
          <Sparkles className="h-3.5 w-3.5" /> Judge Demo Scenarios
        </p>
        <button
          type="button"
          onClick={resetDemo}
          className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-zinc-700 shadow-xs hover:bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-200"
        >
          <RotateCcw className="h-3 w-3" /> Reset
        </button>
      </div>

      <div className="grid grid-cols-1 gap-1.5">
        <button
          type="button"
          onClick={runScenarioA}
          className="flex min-h-[40px] items-center gap-2 rounded-xl bg-white px-3 py-2 text-left text-xs font-medium text-zinc-800 shadow-xs transition hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <Compass className="h-3.5 w-3.5 shrink-0 text-blue-600" />
          <span>A. Main Gate → Central Library</span>
        </button>
        <button
          type="button"
          onClick={runScenarioB}
          className="flex min-h-[40px] items-center gap-2 rounded-xl bg-white px-3 py-2 text-left text-xs font-medium text-zinc-800 shadow-xs transition hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <Compass className="h-3.5 w-3.5 shrink-0 text-blue-600" />
          <span>B. Main Gate → CSE-201 (Upper Floor)</span>
        </button>
        <button
          type="button"
          onClick={runScenarioC}
          className="flex min-h-[40px] items-center gap-2 rounded-xl bg-white px-3 py-2 text-left text-xs font-medium text-zinc-800 shadow-xs transition hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <Accessibility className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>C. Wheelchair Route (CSE Elevator)</span>
        </button>
        <button
          type="button"
          onClick={runScenarioD}
          className="flex min-h-[40px] items-center gap-2 rounded-xl bg-white px-3 py-2 text-left text-xs font-medium text-zinc-800 shadow-xs transition hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <QrCode className="h-3.5 w-3.5 shrink-0 text-purple-600" />
          <span>D. QR (iOS Lab) → Main Auditorium</span>
        </button>
        <button
          type="button"
          onClick={runScenarioE}
          className="flex min-h-[40px] items-center gap-2 rounded-xl bg-white px-3 py-2 text-left text-xs font-medium text-zinc-800 shadow-xs transition hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <Calendar className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>E. Navigate to Event Venue</span>
        </button>
      </div>
    </div>
  );
};
