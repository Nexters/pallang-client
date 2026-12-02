import type { ReactNode } from 'react'

import { MeetingAccessGuard } from '../_components/MeetingAccessGuard/MeetingAccessGuard'

export default function MeetingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <MeetingAccessGuard />
      {children}
    </>
  )
}
