import { useState } from 'react'
import { Input, Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import NavBar from '@/components/NavBar'
import { api } from '@/services/api'
import { useUserStore } from '@/store/user'
import type { Family, Member, Role } from '@/types'
import { daysSince, formatMonthDay } from '@/utils/format'
import styles from './index.module.scss'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请稍后再试'
}

export default function FamilyManagePage() {
  const user = useUserStore((state) => state.user)
  const setLogin = useUserStore((state) => state.setLogin)
  const [family, setFamily] = useState<Family | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [role, setRole] = useState<Role>('member')
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [nameDraft, setNameDraft] = useState('')

  useDidShow(() => {
    void load()
  })

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.getFamily()
      setFamily(res.family)
      setMembers(res.members)
      setRole(res.myRole)
      setNameDraft(res.family.name)
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  const copyCode = async () => {
    if (!family) return
    try {
      const info = await api.getInviteLink()
      const text =
        info.url ||
        `我在「一桌家宴」建了「${family.name}」，邀请码 ${family.inviteCode}，打开小程序后在「我的 → 用邀请码加入家庭」输入即可。`
      await Taro.setClipboardData({ data: text })
      Taro.showToast({ title: info.url ? '邀请链接已复制' : '邀请信息已复制', icon: 'none' })
    } catch (error) {
      Taro.showToast({ title: '复制失败，请稍后再试', icon: 'none' })
    }
  }

  const resetCode = () => {
    if (role !== 'admin') {
      Taro.showToast({ title: '仅管理员可以重置邀请码', icon: 'none' })
      return
    }
    Taro.showModal({
      title: '重置邀请码',
      content: '重置后旧邀请码立即失效，已加入的家人不受影响。',
      confirmText: '重置'
    })
      .then(async (res) => {
        if (!res.confirm) return
        const next = await api.resetInviteCode()
        setFamily(next)
        Taro.showToast({ title: '已重置', icon: 'none' })
      })
      .catch(() => undefined)
  }

  const saveName = async () => {
    if (!nameDraft.trim()) {
      Taro.showToast({ title: '家庭名称不能为空', icon: 'none' })
      return
    }
    try {
      const next = await api.updateFamily({ name: nameDraft.trim() })
      setFamily(next)
      setEditing(false)
      Taro.showToast({ title: '已修改', icon: 'none' })
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    }
  }

  const removeMember = (member: Member) => {
    if (role !== 'admin') {
      Taro.showToast({ title: '仅管理员可以移除成员', icon: 'none' })
      return
    }
    Taro.showModal({
      title: '移出成员',
      content: `确定把「${member.nickname}」移出这个家吗？`,
      confirmText: '移出',
      confirmColor: '#CF4629'
    })
      .then(async (res) => {
        if (!res.confirm) return
        await api.removeMember(member.id)
        await load()
        Taro.showToast({ title: '已移出', icon: 'none' })
      })
      .catch(() => undefined)
  }

  const leave = () => {
    if (!family || !user) return
    Taro.showModal({
      title: '退出家庭',
      content: '退出后你将看不到这个家的菜单和采购清单，可以再次用邀请码加入。',
      confirmText: '退出',
      confirmColor: '#CF4629'
    })
      .then(async (res) => {
        if (!res.confirm) return
        const next = await api.leaveFamily()
        if (next.families.length) {
          setLogin(user, next.families, next.families[0].id)
          Taro.switchTab({ url: '/pages/index/index' })
        } else {
          Taro.reLaunch({ url: '/pages/family/create/index' })
        }
      })
      .catch((error: unknown) => {
        Taro.showToast({ title: errorMessage(error), icon: 'none' })
      })
  }

  const isOwner = Boolean(family && user && family.ownerId === user.id)

  return (
    <View className={styles.page}>
      <NavBar title="家庭管理" back />

      {loading && !family ? (
        <View className={styles.loading}>
          <Text className={styles.loadingText}>正在加载家庭信息…</Text>
        </View>
      ) : null}

      {family ? (
        <View className={styles.content}>
          <View className={styles.familyCard}>
            <View className={styles.familyTop}>
              <View className={styles.badge}>
                <Text className={styles.badgeText}>{family.avatar}</Text>
              </View>
              <View className={styles.familyInfo}>
                {editing ? (
                  <Input
                    className={styles.nameInput}
                    value={nameDraft}
                    maxlength={12}
                    focus
                    onInput={(event) => setNameDraft(event.detail.value)}
                    onConfirm={saveName}
                    onBlur={saveName}
                  />
                ) : (
                  <Text
                    className={styles.familyName}
                    onClick={() => {
                      if (role === 'admin') setEditing(true)
                    }}
                  >
                    {family.name}
                  </Text>
                )}
                <Text className={styles.familyMeta}>
                  建立于 {daysSince(family.createTime)} 天前 · {members.length} 位成员
                </Text>
              </View>
              <Text className={styles.roleTag}>{role === 'admin' ? '管理员' : '成员'}</Text>
            </View>

            <View className={styles.inviteBox} onClick={copyCode}>
              <View>
                <Text className={styles.inviteLabel}>家庭邀请码 · 点击复制邀请链接</Text>
                <Text className={styles.inviteCode}>{family.inviteCode}</Text>
              </View>
              <View className={styles.inviteOps}>
                <Text className={styles.copyBtn}>复制链接</Text>
                {role === 'admin' ? (
                  <Text className={styles.resetBtn} onClick={(event) => {
                    event.stopPropagation()
                    resetCode()
                  }}>
                    重置
                  </Text>
                ) : null}
              </View>
            </View>
          </View>

          <View className={styles.sec}>
            <View className={styles.secHead}>
              <Text className={styles.secTitle}>家庭成员</Text>
              <Text className={styles.secHint}>管理员可移除成员</Text>
            </View>
            <View className={styles.memberCard}>
              {members.map((member) => (
                <View key={member.id} className={styles.memberRow}>
                  <View className={styles.memberAvatar}>
                    <Text className={styles.memberAvatarText}>{member.nickname.slice(0, 1)}</Text>
                  </View>
                  <View className={styles.memberInfo}>
                    <View className={styles.memberNameRow}>
                      <Text className={styles.memberName}>{member.nickname}</Text>
                      {member.role === 'admin' ? (
                        <Text className={styles.memberRole}>管理员</Text>
                      ) : null}
                      {user && member.userId === user.id ? (
                        <Text className={styles.memberSelf}>我</Text>
                      ) : null}
                    </View>
                    <Text className={styles.memberMeta}>
                      {formatMonthDay(member.joinedAt)} 加入
                    </Text>
                  </View>
                  {role === 'admin' && (!user || member.userId !== user.id) ? (
                    <Text className={styles.removeBtn} onClick={() => removeMember(member)}>
                      移出
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          </View>

          {!isOwner ? (
            <Text className={styles.leave} onClick={leave}>
              退出这个家庭
            </Text>
          ) : (
            <Text className={styles.ownerTip}>你是家庭创建者，暂不支持退出家庭</Text>
          )}
        </View>
      ) : null}
    </View>
  )
}
