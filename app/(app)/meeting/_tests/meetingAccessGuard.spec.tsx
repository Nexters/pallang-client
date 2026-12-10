import { QueryClient, QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { ApiError } from '@/app/_global/_data/api.model'
import { groupQueries } from '@/app/_global/_queries/group.queries'

import { MeetingAccessGuard } from '../_components/MeetingAccessGuard/MeetingAccessGuard'

const replace = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: '1' }),
  useRouter: () => ({ replace }),
}))

function QueryFailure({ code }: { code: string }) {
  useQuery({
    queryKey: ['group', 'books', 1],
    queryFn: () => Promise.reject(new ApiError(403, code, '오류')),
    retry: false,
  })
  return null
}

function MutationFailure() {
  const mutation = useMutation({
    mutationKey: ['group', 'members', 1, 'remove'],
    mutationFn: () => Promise.reject(new ApiError(403, 'GROUP_403_2', '오류')),
  })
  return (
    <button
      type="button"
      onClick={() => {
        mutation.mutate()
      }}
    >
      요청
    </button>
  )
}

afterEach(() => {
  replace.mockReset()
  sessionStorage.clear()
})

it('접근 권한을 잃으면 목록 캐시를 비우고 안내와 함께 이동한다', async () => {
  const client = new QueryClient()
  client.setQueryData(groupQueries.list().queryKey, { pages: [], pageParams: [] })
  render(
    <QueryClientProvider client={client}>
      <MeetingAccessGuard />
      <QueryFailure code="GROUP_403_2" />
    </QueryClientProvider>,
  )
  await waitFor(() => {
    expect(replace).toHaveBeenCalledWith('/meeting')
  })
  expect(sessionStorage.getItem('pallang.meetingNotice')).toBe('removed')
  expect(client.getQueryData(groupQueries.list().queryKey)).toBeUndefined()
})

it('다른 403 오류는 이동하지 않는다', async () => {
  const client = new QueryClient()
  render(
    <QueryClientProvider client={client}>
      <MeetingAccessGuard />
      <QueryFailure code="GROUP_403_1" />
    </QueryClientProvider>,
  )
  await waitFor(() => {
    expect(client.getQueryState(['group', 'books', 1])?.status).toBe('error')
  })
  expect(replace).not.toHaveBeenCalled()
})

it('변경 요청 중 접근 권한을 잃어도 목록으로 이동한다', async () => {
  const client = new QueryClient()
  render(
    <QueryClientProvider client={client}>
      <MeetingAccessGuard />
      <MutationFailure />
    </QueryClientProvider>,
  )
  fireEvent.click(screen.getByRole('button', { name: '요청' }))
  await waitFor(() => {
    expect(replace).toHaveBeenCalledWith('/meeting')
  })
})
