import { useState } from 'react'
import { Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { api } from '@/services/api'
import { useUserStore } from '@/store/user'
import type { Family, Member, Stats } from '@/types'
import { avatarText } from '@/utils/format'
import styles from './index.module.scss'

interface RowProps {
  icon: string
  label: string
  value?: string
  onClick?: () => void
}

function Row({ icon, label, value, onClick }: RowProps) {
  return (
    <View className={styles.row} hoverClass={styles.rowPressed} onClick={onClick}>
      <View className={styles.rowIcon}>
        <Text className={styles.rowIconText}>{icon}</Text>
      </View>
      <Text className={styles.rowLabel}>{label}</Text>
      <Text className={styles.rowValue}>{value || ''}</Text>
      <Text className={styles.chevron}>›</Text>
    </View>
  )
}

export default function MinePage() {
  const user = useUserStore((state) => state.user)
  const families = useUserStore((state) => state.families)
  const switchFamily = useUserStore((state) => state.switchFamily)
  const [family, setFamily] = useState<Family | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [role, setRole] = useState('member')
  const [stats, setStats] = useState<Stats | null>(null)
  const isH5 = process.env.TARO_ENV === 'h5'
  const statusBarHeight = isH5 ? 0 : Taro.getWindowInfo().statusBarHeight || 20

  useDidShow(() => {
    void load()
  })

  const load = async () => {
    try {
      const [familyRes, statsRes] = await Promise.all([api.getFamily(), api.getStats()])
      setFamily(familyRes.family)
      setMembers(familyRes.members)
      setRole(familyRes.myRole)
      setStats(statsRes)
    } catch (error) {
      Taro.showToast({
        title: error instanceof Error ? error.message : '加载失败',
        icon: 'none'
      })
    }
  }

  const copyInvite = async () => {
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

  const handleSwitch = () => {
    if (families.length <= 1) {
      Taro.showToast({ title: '当前只有一个家庭', icon: 'none' })
      return
    }
    Taro.showActionSheet({ itemList: families.map((item) => item.name) })
      .then(async (res) => {
        const target = families[res.tapIndex]
        if (!target) return
        await api.switchFamily(target.id)
        switchFamily(target.id)
        await load()
        Taro.showToast({ title: `已切换到${target.name}`, icon: 'none' })
      })
      .catch(() => undefined)
  }

  const showAbout = () => {
    Taro.showModal({
      title: '关于一桌家宴',
      content: '一个给家人共用的点菜本：传菜、点菜、生成采购清单，把日子过成饭香。',
      showCancel: false,
      confirmText: '知道了'
    })
  }

  return (
    <View className={styles.page}>
      <View className={styles.header} style={{ paddingTop: `${statusBarHeight}px` }}>
        <View className={styles.profile}>
          <View className={styles.avatar}>
            <Text className={styles.avatarText}>{avatarText(user ? user.nickname : '我')}</Text>
          </View>
          <View className={styles.profileInfo}>
            <Text className={styles.nickname}>{user ? user.nickname : '我'}</Text>
            <Text className={styles.profileSub}>
              {role === 'admin' ? '家庭管理员' : '家庭成员'} · 已入驻 {stats ? stats.familyDays : 1} 天
            </Text>
          </View>
        </View>

        <View className={styles.familyCard}>
          <View className={styles.familyGlow} />
          <View className={styles.familyTop}>
            <View>
              <Text className={styles.familyEyebrow}>MY FAMILY</Text>
              <Text className={styles.familyName}>{family ? family.name : '我的家'}</Text>
            </View>
            <View className={styles.memberStack}>
              {members.slice(0, 3).map((member) => (
                <View key={member.id} className={styles.memberChip}>
                  <Text className={styles.memberChipText}>{avatarText(member.nickname)}</Text>
                </View>
              ))}
              <Text className={styles.memberCount}>{members.length} 人</Text>
            </View>
          </View>
          <View className={styles.familyBottom} onClick={copyInvite}>
            <Text className={styles.inviteLabel}>邀请码</Text>
            <Text className={styles.inviteCode}>{family ? family.inviteCode : '------'}</Text>
            <Text className={styles.copyText}>点击复制</Text>
          </View>
        </View>

        <View className={styles.stats}>
          <View className={styles.statItem}>
            <Text className={styles.statValue}>{stats ? stats.dishCount : 0}</Text>
            <Text className={styles.statLabel}>菜品</Text>
          </View>
          <View className={styles.statDivider} />
          <View className={styles.statItem}>
            <Text className={styles.statValue}>{stats ? stats.categoryCount : 0}</Text>
            <Text className={styles.statLabel}>分类</Text>
          </View>
          <View className={styles.statDivider} />
          <View className={styles.statItem}>
            <Text className={styles.statValue}>{stats ? stats.pantryCount : 0}</Text>
            <Text className={styles.statLabel}>食材</Text>
          </View>
          <View className={styles.statDivider} />
          <View className={styles.statItem}>
            <Text className={styles.statValue}>{stats ? stats.todayOrderCount : 0}</Text>
            <Text className={styles.statLabel}>今日点菜</Text>
          </View>
        </View>
      </View>

      <View className={styles.group}>
        <Text className={styles.groupTitle}>我的厨房</Text>
        <View className={styles.groupCard}>
          <Row
            icon="🍳"
            label="我上传的菜品"
            value={`${stats ? stats.myDishCount : 0} 道`}
            onClick={() => Taro.navigateTo({ url: '/pages/dish/list/index' })}
          />
          <Row
            icon="🗂"
            label="菜品分类管理"
            value={`${stats ? stats.categoryCount : 0} 个`}
            onClick={() => Taro.navigateTo({ url: '/pages/category/manage/index' })}
          />
          <Row
            icon="🧾"
            label="点菜记录"
            value={`今日 ${stats ? stats.todayOrderCount : 0} 单`}
            onClick={() => Taro.navigateTo({ url: '/pages/order/list/index' })}
          />
          <Row
            icon="🛒"
            label="采购历史"
            value={`${stats ? stats.shoppingListCount : 0} 份`}
            onClick={() => Taro.showToast({ title: '采购历史将在下个版本开放', icon: 'none' })}
          />
        </View>
      </View>

      <View className={styles.group}>
        <Text className={styles.groupTitle}>家庭</Text>
        <View className={styles.groupCard}>
          <Row
            icon="👨‍👩‍👧"
            label="家庭成员"
            value={`${members.length} 人`}
            onClick={() => Taro.navigateTo({ url: '/pages/family/manage/index' })}
          />
          <Row
            icon="🤝"
            label="用邀请码加入家庭"
            value="输入邀请码"
            onClick={() => Taro.navigateTo({ url: '/pages/family/join/index' })}
          />
          <Row
            icon="💌"
            label="邀请家人"
            value={family ? family.inviteCode : ''}
            onClick={copyInvite}
          />
          <Row
            icon="🔁"
            label="切换家庭"
            value={families.length > 1 ? `${families.length} 个` : '1 个'}
            onClick={handleSwitch}
          />
          <Row
            icon="🔔"
            label="消息与通知"
            value="已开启"
            onClick={() => Taro.showToast({ title: '新点菜和状态变化会在这里提醒', icon: 'none' })}
          />
        </View>
      </View>

      <View className={styles.group}>
        <View className={styles.groupCard}>
          <Row icon="📖" label="关于一桌家宴" value="V1.0" onClick={showAbout} />
        </View>
      </View>

      <Text className={styles.footer}>一桌家宴 V1.0 · 把日子过成饭香</Text>

      <View
        className={styles.fab}
        hoverClass={styles.fabPressed}
        onClick={() => Taro.navigateTo({ url: '/pages/family/manage/index' })}
      >
        <Text className={styles.fabText}>家庭管理</Text>
      </View>
    </View>
  )
}
