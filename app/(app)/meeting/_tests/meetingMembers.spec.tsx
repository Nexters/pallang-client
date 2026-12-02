import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import { MeetingMembersView } from '../_components/MeetingMembersView/MeetingMembersView'

const back = vi.hoisted(() => vi.fn())
const removeMember = vi.hoisted(() => vi.fn())
const hostState = vi.hoisted(() => ({ isHost: true }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ back }) }))
vi.mock('@/app/_global/_providers/AuthProvider/AuthProvider', () => ({
  useAuth: () => ({ isAuthenticated: true }),
}))
vi.mock('@/app/_global/_apis/_generated/group/group', () => ({
  getGroupDetail: () =>
    Promise.resolve({ data: { groupId: 1, name: '모임', isHost: hostState.isHost } }),
  getInviteLink: () => Promise.resolve({ data: {} }),
}))
vi.mock('@/app/_global/_apis/_generated/group-member/group-member', () => ({
  removeMember,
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
  fireEvent.click(await screen.findByRole('button', { name: '멤버 이름 내보내기' }))
  expect(
    await screen.findByRole('dialog', { name: /멤버 이름님을\s+해당 모임에서 내보내시겠습니까/ }),
  ).toBeInTheDocument()
  expect(screen.getByText('내보내는 이유를 선택해주세요.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '내보내기' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: '기타 (직접입력)' }))
  expect(screen.getByRole('button', { name: '내보내기' })).toBeEnabled()
  fireEvent.click(screen.getByRole('button', { name: '내보내기' }))
  expect(await screen.findByText('내보내는 사유를 입력해주세요.')).toBeInTheDocument()
  const reasonInput = screen.getByPlaceholderText('사유를 직접 입력해주세요')
  fireEvent.change(reasonInput, { target: { value: '직접 입력한 사유' } })
  expect(reasonInput).toHaveValue('직접 입력한 사유')
  fireEvent.click(
    screen.getByRole('button', { name: '욕설·비방 등 다른 멤버에게 불편을 주는 행동' }),
  )
  expect(screen.getByPlaceholderText('사유를 직접 입력해주세요')).toBeInTheDocument()
  fireEvent.click(screen.getByText('닫기'))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.queryByRole('button', { name: '모임장 이름 내보내기' })).not.toBeInTheDocument()
  expect(screen.getByText('멤버 이름')).toBeInTheDocument()
  const checkbox = screen.getByRole('button', { name: '멤버 이름 선택' })
  expect(checkbox).toHaveAttribute('aria-pressed', 'false')
  fireEvent.click(checkbox)
  expect(checkbox).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(screen.getByRole('button', { name: '뒤로 가기' }))
  expect(back).toHaveBeenCalled()
})

it('선택한 사유로 멤버를 내보내고 응답으로 목록을 갱신한다', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  removeMember.mockResolvedValueOnce({
    data: {
      memberCount: 4,
      capacity: 10,
      members: [{ userId: 1, nickname: '모임장 이름', isHost: true, isMe: true }],
      pageInfo: { page: 0, hasNext: false },
    },
  })
  render(
    <QueryClientProvider client={client}>
      <MeetingMembersView groupId={1} />
    </QueryClientProvider>,
  )
  fireEvent.click(await screen.findByRole('button', { name: '멤버 이름 내보내기' }))
  fireEvent.click(screen.getByRole('button', { name: '기타 (직접입력)' }))
  fireEvent.change(screen.getByPlaceholderText('사유를 직접 입력해주세요'), {
    target: { value: '  요청한 사유  ' },
  })
  fireEvent.click(screen.getByRole('button', { name: '내보내기' }))
  await waitFor(() => {
    expect(removeMember).toHaveBeenCalledWith(1, 2, {
      reasonCode: 'OTHER',
      otherText: '요청한 사유',
    })
  })
  expect(await screen.findByText('멤버를 내보냈어요.')).toBeInTheDocument()
})

it('일반 멤버에게는 내보내기와 초대 버튼을 표시하지 않는다', async () => {
  hostState.isHost = false
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MeetingMembersView groupId={1} />
    </QueryClientProvider>,
  )
  expect(await screen.findByText('멤버 이름')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /내보내기/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '초대 링크 보내기' })).not.toBeInTheDocument()
  hostState.isHost = true
})
