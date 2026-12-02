import { Suspense } from 'react'

import { ScreenLayout } from '@/app/_global/_components/ScreenLayout/ScreenLayout'
import { Skeleton } from '@/app/_global/_components/Skeleton/Skeleton'

import { MeetingMembersBoundary } from '../../_components/MeetingMembersBoundary/MeetingMembersBoundary'

export default function MeetingMembersPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <ScreenLayout
          title={
            <>
              모임 멤버 <Skeleton className="inline-block h-4 w-12" />
            </>
          }
        />
      }
    >
      <MeetingMembersBoundary params={params} />
    </Suspense>
  )
}
