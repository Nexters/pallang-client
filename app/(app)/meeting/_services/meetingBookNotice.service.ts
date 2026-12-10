import {
  getSessionStorageItem,
  removeSessionStorageItem,
  setSessionStorageItem,
} from '@/app/_global/_utils/sessionStorage'

const KEY = 'pallang.meetingBookUpdated'

export function markMeetingBookUpdated(groupId: number): void {
  setSessionStorageItem(KEY, String(groupId))
}

export function consumeMeetingBookUpdated(groupId: number): boolean {
  if (getSessionStorageItem(KEY) !== String(groupId)) return false
  removeSessionStorageItem(KEY)
  return true
}
