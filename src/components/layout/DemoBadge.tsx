import React from 'react';
import { CheckCircle2, Info } from 'lucide-react';
import { DEMO_DATA_META } from '../../data/demoMeta';
import { useCampus } from '../../context/CampusContext';

interface DemoBadgeProps {
  compact?: boolean;
}

export const DemoBadge: React.FC<DemoBadgeProps> = ({ compact = false }) => {
  const { dataMode } = useCampus();

  if (dataMode === 'real') {
    return (
      <div
        title="Building footprints & roads sourced from OpenStreetMap (2026-12-29). Indoor floor plans and unmapped facilities await physical survey."
        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-800 backdrop-blur-md dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-200"
      >
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-300" />
        <span>{compact ? 'OSM GIS' : 'OSM Campus GIS · Survey Pending'}</span>
      </div>
    );
  }

  return (
    <div
      title={DEMO_DATA_META.disclaimer}
      className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-800 backdrop-blur-md dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-200"
    >
      <Info className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
      <span>{compact ? 'Demo Mode' : 'Demo Spatial Data · Simulation'}</span>
    </div>
  );
};
