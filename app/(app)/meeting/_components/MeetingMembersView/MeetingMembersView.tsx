'use client'

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/app/_global/_components/Button/Button'
import { Checkbox } from '@/app/_global/_components/Checkbox/Checkbox'
import { Dialog } from '@/app/_global/_components/Dialog/Dialog'
import { ApiErrorFeedbackState } from '@/app/_global/_components/FeedbackState/FeedbackState'
import { ScreenLayout } from '@/app/_global/_components/ScreenLayout/ScreenLayout'
import { Skeleton } from '@/app/_global/_components/Skeleton/Skeleton'
import { Snackbar } from '@/app/_global/_components/Snackbar/Snackbar'
import { ApiError } from '@/app/_global/_data/api.model'
import { useLastPresent } from '@/app/_global/_hooks/useLastPresent'
import { useLoadMoreOnVisible } from '@/app/_global/_hooks/useLoadMoreOnVisible'
import { useAuth } from '@/app/_global/_providers/AuthProvider/AuthProvider'
import {
  type GroupMember,
  groupMutations,
  groupQueries,
} from '@/app/_global/_queries/group.queries'

import { useInviteShare } from '../../_hooks/useInviteShare'

const REMOVAL_REASONS = [
  { code: 'ABUSIVE_BEHAVIOR', label: '욕설·비방 등 다른 멤버에게 불편을 주는 행동' },
  { code: 'SPAM_OR_OFF_TOPIC', label: '광고·홍보 또는 모임과 무관한 내용 반복 게시' },
  { code: 'MEMBER_REQUEST_OR_MISTAKE', label: '잘못 참여했거나 본인이 나가기를 요청함' },
  { code: 'OTHER', label: '기타 (직접입력)' },
] as const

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
  const [removalTarget, setRemovalTarget] = useState<GroupMember | null>(null)
  const shownRemovalTarget = useLastPresent(removalTarget)
  const [reason, setReason] = useState<(typeof REMOVAL_REASONS)[number]['code'] | null>(null)
  const [otherText, setOtherText] = useState('')
  const [reasonMessage, setReasonMessage] = useState('')
  const [reasonMessageKey, setReasonMessageKey] = useState(0)
  const [successMessage, setSuccessMessage] = useState('')
  const removal = useMutation(groupMutations.removeMember(groupId))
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
  const shareInvite = () => {
    const group = detail.data?.data
    if (group?.isHost) void invite.share(group)
  }

  return (
    <>
      <ScreenLayout
        bodyClassName="pt-4"
        footer={
          detail.data?.data?.isHost ? (
            <Button
              variant="activated"
              className="w-full"
              loading={invite.isSharing}
              onClick={shareInvite}
            >
              초대 링크 보내기
            </Button>
          ) : undefined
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
              {detail.data?.data?.isHost && !member.isMe && (
                <button
                  type="button"
                  aria-label={`${member.nickname} 내보내기`}
                  onClick={() => {
                    setReason(null)
                    setOtherText('')
                    setReasonMessage('')
                    setRemovalTarget(member)
                  }}
                  className="press flex h-8 w-16 shrink-0 items-center justify-center gap-2 rounded-full border border-black/10 bg-white p-2 whitespace-nowrap text-caption-12rg text-text-primary backdrop-blur-[1px]"
                >
                  내보내기
                </button>
              )}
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
      <Dialog.Root
        open={removalTarget !== null}
        onOpenChange={(open) => {
          if (!open && !removal.isPending) setRemovalTarget(null)
        }}
      >
        <Dialog.Content illustrated={false}>
          <Dialog.Header>
            <Dialog.Title>{`${shownRemovalTarget?.nickname ?? ''}님을\n해당 모임에서 내보내시겠습니까?`}</Dialog.Title>
            <Dialog.Description>내보내는 이유를 선택해주세요.</Dialog.Description>
          </Dialog.Header>
          <div
            aria-label="내보내는 이유 선택 영역"
            className="flex flex-col gap-3 rounded-2xl border border-border-default bg-bg-default p-4"
          >
            {REMOVAL_REASONS.map((item) => (
              <div key={item.code} className="flex flex-col gap-2">
                <div className="flex items-start gap-1.5">
                  <Checkbox
                    aria-label={item.label}
                    checked={reason === item.code}
                    onClick={() => {
                      setReason(item.code)
                    }}
                  />
                  <span className="pt-0.5 font-pretendard text-body-14rg leading-[1.4] text-text-primary">
                    {item.label}
                  </span>
                </div>
                {item.code === 'OTHER' && (
                  <input
                    aria-label="기타 사유"
                    value={otherText}
                    onChange={(event) => {
                      setOtherText(event.target.value)
                    }}
                    maxLength={200}
                    placeholder="사유를 직접 입력해주세요"
                    className="w-full rounded-2xl bg-bg-surface p-4 text-body-14rg text-text-primary outline-none placeholder:text-text-placeholder-a50"
                  />
                )}
              </div>
            ))}
          </div>
          <Dialog.Footer>
            <Button
              variant="back"
              className="h-[54px]"
              disabled={removal.isPending}
              onClick={() => {
                setRemovalTarget(null)
              }}
            >
              닫기
            </Button>
            <Button
              variant="activated"
              className="h-[54px]"
              disabled={reason === null}
              loading={removal.isPending}
              onClick={() => {
                if (!removalTarget || !reason || removal.isPending) return
                if (reason === 'OTHER' && !otherText.trim()) {
                  setReasonMessage('내보내는 사유를 입력해주세요.')
                  setReasonMessageKey((key) => key + 1)
                  return
                }
                removal.mutate(
                  {
                    userId: removalTarget.userId,
                    input: {
                      reasonCode: reason,
                      ...(reason === 'OTHER' ? { otherText: otherText.trim() } : {}),
                    },
                  },
                  {
                    onSuccess: (response) => {
                      if (response.data) {
                        queryClient.setQueryData(groupQueries.memberList(groupId).queryKey, {
                          pages: [response],
                          pageParams: [0],
                        })
                      }
                      void queryClient.invalidateQueries({
                        queryKey: [...groupQueries.all(), 'members', groupId],
                      })
                      void queryClient.invalidateQueries({
                        queryKey: groupQueries.detail(groupId).queryKey,
                      })
                      void queryClient.invalidateQueries({ queryKey: groupQueries.list().queryKey })
                      setSelected((previous) => {
                        const next = new Set(previous)
                        next.delete(removalTarget.userId)
                        return next
                      })
                      setRemovalTarget(null)
                      setSuccessMessage('멤버를 내보냈어요.')
                    },
                    onError: (error) => {
                      setReasonMessage(
                        error instanceof ApiError && error.code === 'GROUP_400_7'
                          ? '내보내는 사유를 확인해주세요.'
                          : '멤버를 내보내지 못했어요. 다시 시도해주세요.',
                      )
                      setReasonMessageKey((key) => key + 1)
                    },
                  },
                )
              }}
            >
              내보내기
            </Button>
          </Dialog.Footer>
          <Snackbar
            tone="light"
            message={reasonMessage}
            messageKey={reasonMessageKey}
            onClose={() => {
              setReasonMessage('')
            }}
          />
        </Dialog.Content>
      </Dialog.Root>
      <Snackbar
        tone="light"
        message={successMessage || invite.message}
        onClose={() => {
          setSuccessMessage('')
          invite.closeMessage()
        }}
      />
    </>
  )
}
