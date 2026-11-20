'use client';

import dynamic from 'next/dynamic';
import { LoadingState } from '@/components/shared/loading-state';

const HabitsApp = dynamic(() => import('@/components/app/habits-app'), {
  ssr: false,
  loading: LoadingState,
});

export default function Home() {
  return <HabitsApp />;
}
