import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { HardwareBackProvider } from '@/app/_global/_providers/HardwareBackProvider/HardwareBackProvider'
import { bookQueries } from '@/app/_global/_queries/book.queries'

import { MeetingDetailView } from '../_components/MeetingDetailView/MeetingDetailView'

const push = vi.hoisted(() => vi.fn())
const hostState = vi.hoisted(() => ({ isHost: true }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ back: vi.fn(), replace: vi.fn(), push }) }))
vi.mock('@/app/_global/_providers/AuthProvider/AuthProvider', () => ({
  useAuth: () => ({ isAuthenticated: true, status: 'authenticated' }),
}))
vi.mock('@/app/_shared/book/_components/BookSearchSheet/BookSearchSheet', () => ({
  BookSearchSheet: ({
    open,
    onSelect,
  }: {
    open: boolean
    onSelect: (book: {
      bookId: number
      title: string
      author: string
      coverImageUrl: null
      pageCount: null
    }) => void
  }) =>
    open ? (
      <button
        type="button"
        onClick={() => {
          onSelect({
            bookId: 3,
            title: '선택한 책',
            author: '작가',
            coverImageUrl: null,
            pageCount: null,
          })
        }}
      >
        책 추가하기 시트
      </button>
    ) : null,
}))
vi.mock('@/app/_global/_apis/_generated/group/group', () => ({
  getGroupDetail: () =>
    Promise.resolve({
      data: { name: '고전 모임', memberCount: 5, capacity: 10, isHost: hostState.isHost },
    }),
}))
const getGroupBooks = vi.hoisted(() => vi.fn())
const addGroupBook = vi.hoisted(() => vi.fn().mockResolvedValue({}))
vi.mock('@/app/_global/_apis/_generated/group-book/group-book', () => ({
  getGroupBooks,
  addGroupBook,
}))

describe('모임 상세', () => {
  it('일반 멤버는 책을 볼 수 있지만 추가하거나 수정할 수 없다', async () => {
    hostState.isHost = false
    getGroupBooks.mockResolvedValue({
      data: {
        status: 'READING',
        readingCount: 1,
        finishedCount: 0,
        books: [
          {
            entryId: 1,
            bookId: 1,
            title: '읽는 책',
            author: '작가',
            passageCount: 0,
            opinionCount: 0,
          },
        ],
        pageInfo: { page: 0, hasNext: false },
      },
    })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <HardwareBackProvider>
          <MeetingDetailView groupId={1} />
        </HardwareBackProvider>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('읽는 책')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '읽는 책 모임 흔적 보기' })).toHaveAttribute(
      'href',
      '/trace/1?groupId=1',
    )
    expect(screen.queryByRole('button', { name: '읽는 책 편집' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '+ 함께 읽을 책 추가' })).not.toBeInTheDocument()
    hostState.isHost = true
  })
  it('모임 정보를 불러와 이름과 인원을 표시한다', async () => {
    sessionStorage.setItem('pallang.meetingBookUpdated', '1')
    getGroupBooks.mockImplementation((_id: number, params: { status?: string }) =>
      Promise.resolve({
        data: {
          status: params.status ?? 'FINISHED',
          readingCount: 1,
          finishedCount: 1,
          books: [
            {
              entryId: params.status === 'READING' ? 2 : 1,
              bookId: 1,
              title: params.status === 'READING' ? '읽는 책' : '완독 책',
              author: '작가',
              passageCount: 1,
              opinionCount: 2,
            },
          ],
          pageInfo: { page: 0, hasNext: false },
        },
      }),
    )
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    client.setQueryData(bookQueries.myLibrary({ opinionCountScope: 'MINE' }).queryKey, {
      pages: [],
      pageParams: [],
    })
    client.setQueryData(bookQueries.detail(3).queryKey, {
      data: {
        bookId: 3,
        title: '책',
        author: '',
        publisher: '',
        pageCount: 1,
        passageCount: 0,
        opinionCount: 0,
        myStatus: null,
      },
    })
    render(
      <QueryClientProvider client={client}>
        <HardwareBackProvider>
          <MeetingDetailView groupId={1} />
        </HardwareBackProvider>
      </QueryClientProvider>,
    )
    expect(screen.getByRole('heading', { name: '모임' })).toBeInTheDocument()
    expect(await screen.findByText('책 상태가 변경되었습니다.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '뒤로 가기' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: '고전 모임' })).toBeInTheDocument()
    expect(screen.getByText('멤버 5 / 10명')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '멤버 보기' }))
    expect(push).toHaveBeenCalledWith('/meeting/1/members')
    const finished = await screen.findByRole('radio', { name: '완독한 책 1' })
    expect(finished).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText('완독 책')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '완독 책 모임 흔적 보기' })).toHaveAttribute(
      'href',
      '/trace/1?groupId=1',
    )
    fireEvent.click(screen.getByRole('button', { name: '완독 책 편집' }))
    fireEvent.click(await screen.findByRole('button', { name: '책 설정 변경하기' }))
    expect(push).toHaveBeenCalledWith('/meeting/1/books/1/edit')
    expect(getGroupBooks).toHaveBeenCalledWith(1, { page: 0, size: 20 })
    fireEvent.click(screen.getByRole('radio', { name: '함께 읽는 책 1' }))
    await waitFor(() => {
      expect(getGroupBooks).toHaveBeenCalledWith(1, { status: 'READING', page: 0, size: 20 })
    })
    expect(await screen.findByText('읽는 책')).toBeInTheDocument()
    expect(screen.queryByText('완독 책')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '+ 함께 읽을 책 추가' }))
    fireEvent.click(screen.getByText('책 추가하기 시트'))
    expect(await screen.findByText('선택한 책', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '편집하기' })).toBeInTheDocument()
    expect(screen.getByText('시작일과 종료일을 선택해주세요.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '책 추가하기' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: '편집하기' }))
    expect(screen.getByText('책 추가하기 시트')).toBeInTheDocument()
    fireEvent.click(screen.getByText('책 추가하기 시트'))
    fireEvent.click(await screen.findByRole('button', { name: '책 추가하기' }))
    await waitFor(() => {
      expect(addGroupBook).toHaveBeenCalledWith(1, { bookId: 3 })
    })
    expect(await screen.findByText('책 추가가 완료되었습니다.')).toBeInTheDocument()
    expect(
      client.getQueryState(bookQueries.myLibrary({ opinionCountScope: 'MINE' }).queryKey)
        ?.isInvalidated,
    ).toBe(true)
    expect(client.getQueryState(bookQueries.detail(3).queryKey)?.isInvalidated).toBe(true)
  })
})
