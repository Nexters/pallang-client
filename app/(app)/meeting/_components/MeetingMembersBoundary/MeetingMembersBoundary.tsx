import { notFound } from 'next/navigation'

import { MeetingMembersView } from '../MeetingMembersView/MeetingMembersView'

export async function MeetingMembersBoundary({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^\d+$/.test(id) || Number(id) <= 0) notFound()
  return <MeetingMembersView groupId={Number(id)} />
}
