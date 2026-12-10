'use client'

import { useEffect, useState } from 'react'

import { consumeMeetingBookUpdated } from '../_services/meetingBookNotice.service'

export function useMeetingBookNotice(groupId: number) {
  const [message, setMessage] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => {
      if (consumeMeetingBookUpdated(groupId)) setMessage('책 상태가 변경되었습니다.')
    }, 0)
    return () => {
      clearTimeout(timer)
    }
  }, [groupId])
  return {
    message,
    clearMessage: () => {
      setMessage('')
    },
  }
}
