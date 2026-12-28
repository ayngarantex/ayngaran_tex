import BeamDashboard from '@/app/ui/beem/beam-dashboard';
import { fetchBeamDashboard } from '@/app/api/node/beam';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const data = await fetchBeamDashboard();
  return <BeamDashboard data={data} />;
}
