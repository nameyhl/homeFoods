import { create } from 'zustand'
import Taro from '@tarojs/taro'
import type { FamilyBrief, User } from '@/types'

export const USER_KEY = 'fm_user'
export const FAMILY_KEY = 'fm_family_id'
export const FAMILIES_KEY = 'fm_families'

function read<T>(key: string, fallback: T): T {
  try {
    const value = Taro.getStorageSync(key)
    return (value || fallback) as T
  } catch (e) {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    Taro.setStorageSync(key, value)
  } catch (e) {
    // ignore storage failure
  }
}

interface UserState {
  user: User | null
  familyId: string
  families: FamilyBrief[]
  setLogin: (user: User, families: FamilyBrief[], familyId: string) => void
  setProfile: (user: User) => void
  switchFamily: (familyId: string) => void
}

export const useUserStore = create<UserState>((set) => ({
  user: read<User | null>(USER_KEY, null),
  familyId: read<string>(FAMILY_KEY, ''),
  families: read<FamilyBrief[]>(FAMILIES_KEY, []),
  setLogin: (user, families, familyId) => {
    write(USER_KEY, user)
    write(FAMILIES_KEY, families)
    write(FAMILY_KEY, familyId)
    set({ user, families, familyId })
  },
  setProfile: (user) => {
    write(USER_KEY, user)
    set({ user })
  },
  switchFamily: (familyId) => {
    write(FAMILY_KEY, familyId)
    set({ familyId })
  }
}))

export function getStoredUser(): User | null {
  return read<User | null>(USER_KEY, null)
}

export function getStoredFamilyId(): string {
  return read<string>(FAMILY_KEY, '')
}

export function getStoredFamilies(): FamilyBrief[] {
  return read<FamilyBrief[]>(FAMILIES_KEY, [])
}

export function hasLogin(): boolean {
  return Boolean(getStoredUser())
}

export function saveLogin(user: User, families: FamilyBrief[], familyId: string) {
  useUserStore.getState().setLogin(user, families, familyId)
}

export function clearLogin() {
  write(USER_KEY, null)
  write(FAMILY_KEY, '')
  write(FAMILIES_KEY, [])
  useUserStore.setState({ user: null, familyId: '', families: [] })
}
