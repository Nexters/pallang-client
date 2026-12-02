'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useParams, useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { ApiError } from '@/app/_global/_data/api.model'
import { groupQueries } from '@/app/_global/_queries/group.queries'

import { markMeetingNotice } from '../../_services/meetingNotice.service'

export function MeetingAccessGuard() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const client = useQueryClient()

  useEffect(() => {
    const groupId = Number(id)
    if (!Number.isInteger(groupId) || groupId <= 0) return
    let redirected = false
    const handleError = (key: unknown, error: unknown) => {
      if (!Array.isArray(key)) return
      const queryKey: unknown[] = key
      if (redirected || queryKey[0] !== 'group' || queryKey[2] !== groupId) return
      if (!(error instanceof ApiError) || error.code !== 'GROUP_403_2') return
      redirected = true
      markMeetingNotice('removed')
      client.removeQueries({ queryKey: groupQueries.list().queryKey })
      router.replace('/meeting')
    }
    const queries = client.getQueryCache()
    const unsubscribeQueries = queries.subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') {
        handleError(event.query.queryKey, event.query.state.error)
      }
    })
    const unsubscribeMutations = client.getMutationCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') {
        handleError(event.mutation.options.mutationKey, event.mutation.state.error)
      }
    })
    for (const query of queries.getAll()) {
      if (query.isActive()) handleError(query.queryKey, query.state.error)
    }
    return () => {
      unsubscribeQueries()
      unsubscribeMutations()
    }
  }, [client, id, router])

  return null
}
