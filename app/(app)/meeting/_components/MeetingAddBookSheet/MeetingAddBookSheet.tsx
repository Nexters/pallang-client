'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { BottomSheet } from '@/app/_global/_components/BottomSheet/BottomSheet'
import { Button } from '@/app/_global/_components/Button/Button'
import { Snackbar } from '@/app/_global/_components/Snackbar/Snackbar'
import { ApiError } from '@/app/_global/_data/api.model'
import { useHardwareBackRegistry } from '@/app/_global/_hooks/useHardwareBackRegistry'
import { bookQueries } from '@/app/_global/_queries/book.queries'
import { groupMutations, groupQueries } from '@/app/_global/_queries/group.queries'
import { SelectedBookCard } from '@/app/_shared/book/_components/SelectedBookCard/SelectedBookCard'
import type { SelectedBook } from '@/app/_shared/book/_data/selectedBook.model'

import { MeetingField } from '../MeetingField/MeetingField'
import { MeetingPeriodField } from '../MeetingPeriodField/MeetingPeriodField'

export function MeetingAddBookSheet({
  book,
  groupId,
  open,
  onClose,
  onEdit,
  onSuccess,
}: {
  book: SelectedBook | null
  groupId: number
  open: boolean
  onClose: () => void
  onEdit: () => void
  onSuccess: () => void
}) {
  const [period, setPeriod] = useState({ startDate: '', endDate: '' })
  const [message, setMessage] = useState('')
  const queryClient = useQueryClient()
  const add = useMutation(groupMutations.addBook(groupId))
  const { register } = useHardwareBackRegistry()
  useEffect(() => {
    if (!open) return
    return register(() => {
      if (!add.isPending) onClose()
    })
  }, [open, onClose, register, add.isPending])

  return (
    <BottomSheet
      open={open}
      title="책 추가하기"
      onClose={() => {
        if (!add.isPending) onClose()
      }}
      onBack={add.isPending ? undefined : onEdit}
      popupClassName="h-[calc(100%-40px)]"
      contentClassName="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4"
      footer={
        <Button
          variant="activated"
          className="w-full"
          disabled={!book}
          loading={add.isPending}
          onClick={() => {
            if (!book || add.isPending) return
            add.mutate(
              { bookId: book.bookId, ...(period.startDate && period.endDate ? period : {}) },
              {
                onSuccess: () => {
                  void queryClient.invalidateQueries({
                    queryKey: [...groupQueries.all(), 'books', groupId],
                  })
                  void queryClient.invalidateQueries({
                    queryKey: groupQueries.detail(groupId).queryKey,
                  })
                  void queryClient.invalidateQueries({ queryKey: groupQueries.list().queryKey })
                  void queryClient.invalidateQueries({ queryKey: bookQueries.myLibraryAll() })
                  void queryClient.invalidateQueries({
                    queryKey: bookQueries.detail(book.bookId).queryKey,
                  })
                  onSuccess()
                },
                onError: (error) => {
                  if (error instanceof ApiError && error.code === 'GROUP_409_4')
                    setMessage('이미 등록된 책이에요.')
                  else if (error instanceof ApiError && error.code === 'GROUP_400_5')
                    setMessage('오늘부터 날짜를 선택해주세요.')
                  else if (error instanceof ApiError && error.status === 403)
                    setMessage('모임장만 책을 추가할 수 있어요.')
                  else setMessage('책을 추가하지 못했어요. 다시 시도해주세요.')
                },
              },
            )
          }}
        >
          책 추가하기
        </Button>
      }
    >
      <MeetingField label="선택한 책" required>
        <SelectedBookCard book={book} onEdit={onEdit} />
      </MeetingField>
      <MeetingPeriodField
        startDate={period.startDate}
        endDate={period.endDate}
        onChange={setPeriod}
        optional
        helperText="해당 책을 읽을 기간을 선택해주세요"
      />
      <Snackbar
        tone="light"
        message={message}
        onClose={() => {
          setMessage('')
        }}
      />
    </BottomSheet>
  )
}
