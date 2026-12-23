'use client';

import dynamic from 'next/dynamic';
import { LoadingState } from '@/components/shared/loading-state';

// ssr: false stays: the shell reads window/localStorage and the Supabase
// session during its first render. The neutral skeleton fallback is still
// rendered into the initial HTML, with no menu shapes before auth resolves.
const HabitsApp = dynamic(() => import('@/components/app/habits-app'), {
  ssr: false,
  loading: () => <LoadingState />,
});

export default function Home() {
  return <HabitsApp />;
}
