import type { ReactNode } from 'react'
import { Suspense } from 'react'

import { MeetingAccessGuard } from '../_components/MeetingAccessGuard/MeetingAccessGuard'

export default function MeetingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <MeetingAccessGuard />
      </Suspense>
      {children}
    </>
  )
}
