import type { DashboardSummary } from '../types';

interface DashboardPageProps {
  summary: DashboardSummary | null;
}

export function DashboardPage(_props: DashboardPageProps) {
  return <div className="min-h-[60vh]" />;
}
