import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import { MeetingMembersView } from '../_components/MeetingMembersView/MeetingMembersView'

const back = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ back }) }))
vi.mock('@/app/_global/_providers/AuthProvider/AuthProvider', () => ({
  useAuth: () => ({ isAuthenticated: true }),
}))
vi.mock('@/app/_global/_apis/_generated/group/group', () => ({
  getGroupDetail: () => Promise.resolve({ data: { groupId: 1, name: '모임', isHost: true } }),
  getInviteLink: () => Promise.resolve({ data: {} }),
}))
vi.mock('@/app/_global/_apis/_generated/group-member/group-member', () => ({
  getGroupMembers: () =>
    Promise.resolve({
      data: {
        memberCount: 5,
        capacity: 10,
        members: [
          { userId: 1, nickname: '모임장 이름', isHost: true, isMe: true },
          { userId: 2, nickname: '멤버 이름', isHost: false },
        ],
        pageInfo: { page: 0, hasNext: false },
      },
    }),
}))

it('전체 인원과 정원을 표시하고 뒤로 이동한다', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MeetingMembersView groupId={1} />
    </QueryClientProvider>,
  )
  expect(await screen.findByRole('heading', { name: '모임 멤버 (5/10)' })).toBeInTheDocument()
  expect(screen.getByText('모임장')).toBeInTheDocument()
  expect(screen.getByText('나')).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: '멤버 이름 내보내기' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  expect(screen.getByRole('button', { name: '모임장 이름 내보내기' })).toBeInTheDocument()
  expect(screen.getByText('멤버 이름')).toBeInTheDocument()
  const checkbox = screen.getByRole('button', { name: '멤버 이름 선택' })
  expect(checkbox).toHaveAttribute('aria-pressed', 'false')
  fireEvent.click(checkbox)
  expect(checkbox).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(screen.getByRole('button', { name: '뒤로 가기' }))
  expect(back).toHaveBeenCalled()
})
