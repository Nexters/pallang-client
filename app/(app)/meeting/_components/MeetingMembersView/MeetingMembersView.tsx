'use client'

import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/app/_global/_components/Button/Button'
import { Checkbox } from '@/app/_global/_components/Checkbox/Checkbox'
import { ApiErrorFeedbackState } from '@/app/_global/_components/FeedbackState/FeedbackState'
import { ScreenLayout } from '@/app/_global/_components/ScreenLayout/ScreenLayout'
import { Skeleton } from '@/app/_global/_components/Skeleton/Skeleton'
import { Snackbar } from '@/app/_global/_components/Snackbar/Snackbar'
import { useLoadMoreOnVisible } from '@/app/_global/_hooks/useLoadMoreOnVisible'
import { useAuth } from '@/app/_global/_providers/AuthProvider/AuthProvider'
import { groupQueries } from '@/app/_global/_queries/group.queries'

import { useInviteShare } from '../../_hooks/useInviteShare'

export function MeetingMembersView({ groupId }: { groupId: number }) {
  const { isAuthenticated } = useAuth()
  const queryClient = useQueryClient()
  const invite = useInviteShare()
  const detail = useQuery({ ...groupQueries.detail(groupId), enabled: isAuthenticated })
  const members = useInfiniteQuery({
    ...groupQueries.memberList(groupId),
    enabled: isAuthenticated,
  })
  const [selected, setSelected] = useState<Set<number>>(() => new Set())
  const data = members.data?.pages[0]?.data
  const items = members.data?.pages.flatMap((page) => page.data?.members ?? []) ?? []
  const loadMoreRef = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (!isAuthenticated || !detail.data?.data?.isHost) return
    queryClient.removeQueries({ queryKey: groupQueries.inviteLink(groupId).queryKey })
    void queryClient.prefetchQuery(groupQueries.inviteLink(groupId))
  }, [detail.data?.data?.isHost, groupId, isAuthenticated, queryClient])
  useLoadMoreOnVisible({
    targetRef: loadMoreRef,
    enabled: members.hasNextPage && !members.isFetching && !members.isFetchNextPageError,
    onLoadMore: () => {
      void members.fetchNextPage()
    },
  })

  return (
    <>
      <ScreenLayout
        bodyClassName="pt-4"
        footer={
          <Button
            variant="activated"
            className="w-full"
            loading={invite.isSharing}
            disabled={!detail.data?.data}
            onClick={() => {
              const group = detail.data?.data
              if (group) void invite.share(group)
            }}
          >
            초대 링크 보내기
          </Button>
        }
        title={
          <>
            모임 멤버{' '}
            {data ? (
              `(${String(data.memberCount)}/${String(data.capacity)})`
            ) : members.isPending ? (
              <Skeleton className="inline-block h-4 w-12" />
            ) : null}
          </>
        }
      >
        {members.isError && !data && (
          <ApiErrorFeedbackState
            aria-label="모임 멤버 오류"
            title="모임 멤버 정보를 불러오지 못했어요."
            onRetry={() => {
              void members.refetch()
            }}
          />
        )}
        {members.isPending && (
          <div
            role="status"
            aria-label="모임 멤버를 불러오는 중"
            className="flex flex-col gap-4 px-4 py-4"
          >
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
          </div>
        )}
        <ul aria-label="모임 멤버 목록" className="px-4">
          {items.map((member) => (
            <li
              key={member.userId}
              className="flex items-center justify-between gap-2 border-b border-black/10 py-4"
            >
              <div className="flex min-w-0 items-center gap-2">
                <Checkbox
                  aria-label={`${member.nickname} 선택`}
                  checked={selected.has(member.userId)}
                  onClick={() => {
                    setSelected((previous) => {
                      const next = new Set(previous)
                      if (next.has(member.userId)) next.delete(member.userId)
                      else next.add(member.userId)
                      return next
                    })
                  }}
                />
                <span className="font-pretendard text-body-16bd leading-[1.2] text-text-primary">
                  {member.nickname}
                </span>
                <span className="flex items-center gap-0.5">
                  {member.isHost && (
                    <span className="flex h-6 items-center justify-center gap-0.5 rounded-2xl bg-bg-surface p-2 text-caption-12rg text-text-secondary">
                      모임장
                    </span>
                  )}
                  {member.isMe && (
                    <span className="flex h-6 items-center justify-center gap-0.5 rounded-2xl bg-bg-surface p-2 text-caption-12rg text-text-secondary">
                      나
                    </span>
                  )}
                </span>
              </div>
              <button
                type="button"
                aria-label={`${member.nickname} 내보내기`}
                aria-disabled="true"
                className="flex h-8 w-16 shrink-0 items-center justify-center gap-2 rounded-full border border-black/10 bg-white p-2 whitespace-nowrap text-caption-12rg text-text-primary backdrop-blur-[1px]"
              >
                내보내기
              </button>
            </li>
          ))}
          <li ref={loadMoreRef} aria-hidden="true" />
        </ul>
        {members.isFetchingNextPage && (
          <p role="status" className="self-center p-4 text-body-14md text-text-secondary">
            불러오는 중
          </p>
        )}
        {members.isFetchNextPageError && (
          <button
            type="button"
            className="press self-center p-4 text-body-14md text-text-secondary"
            onClick={() => {
              void members.fetchNextPage()
            }}
          >
            멤버를 더 불러오지 못했어요. 다시 시도하기
          </button>
        )}
      </ScreenLayout>
      <Snackbar tone="light" message={invite.message} onClose={invite.closeMessage} />
    </>
  )
}
