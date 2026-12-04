import { useEffect, useRef, useState } from 'react'
import { Image, Input, ScrollView, Text, View } from '@tarojs/components'
import Taro, { useDidShow, useRouter, useShareAppMessage } from '@tarojs/taro'
import Empty from '@/components/Empty'
import { api } from '@/services/api'
import { hasLogin, useUserStore } from '@/store/user'
import type { Category, Dish } from '@/types'
import { avatarText } from '@/utils/format'
import styles from './index.module.scss'

const PENDING_INVITE_KEY = 'fm_pending_invite'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请稍后再试'
}

export default function IndexPage() {
  const router = useRouter()
  const user = useUserStore((state) => state.user)
  const families = useUserStore((state) => state.families)
  const setLogin = useUserStore((state) => state.setLogin)
  const switchFamily = useUserStore((state) => state.switchFamily)

  const [ready, setReady] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [activeId, setActiveId] = useState('0')
  const [keyword, setKeyword] = useState('')
  const [dishes, setDishes] = useState<Dish[]>([])
  const [loading, setLoading] = useState(true)
  const [todayCount, setTodayCount] = useState(0)
  const [familyName, setFamilyName] = useState('')
  const [familyAvatar, setFamilyAvatar] = useState('家')
  const [inviteCode, setInviteCode] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)
  const inviteRef = useRef('')
  const isH5 = process.env.TARO_ENV === 'h5'
  const statusBarHeight = isH5 ? 0 : Taro.getWindowInfo().statusBarHeight || 20

  const readInvite = () => {
    let code = String((router.params && router.params.inviteCode) || '')
    let name = String((router.params && router.params.familyName) || '')
    if (!code) {
      const saved = Taro.getStorageSync(PENDING_INVITE_KEY)
      if (saved && saved.code) {
        code = saved.code
        name = saved.name || ''
      }
    }
    let familyNameText = ''
    try {
      familyNameText = name ? decodeURIComponent(name) : ''
    } catch (e) {
      familyNameText = name
    }
    return { code: code.trim().toUpperCase(), name: familyNameText }
  }

  useDidShow(() => {
    if (!hasLogin()) {
      const pending = readInvite()
      if (pending.code) Taro.setStorageSync(PENDING_INVITE_KEY, pending)
      Taro.reLaunch({ url: '/pages/login/index' })
      return
    }
    setReady(true)
    void loadHeader()
    void handleInvite()
  })

  useShareAppMessage(() => ({
    title: `${familyName || '我的家'} 邀请你一起点菜`,
    path: `/pages/index/index?inviteCode=${inviteCode}&familyName=${encodeURIComponent(familyName)}`
  }))

  useEffect(() => {
    if (!ready) return
    let alive = true
    setLoading(true)
    api
      .listDishes({ categoryId: activeId, keyword })
      .then((res) => {
        if (alive) setDishes(res.records)
      })
      .catch((error: unknown) => {
        if (alive) Taro.showToast({ title: errorMessage(error), icon: 'none' })
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [ready, activeId, keyword, refreshTick])

  const loadHeader = async () => {
    try {
      const [family, cats, menu] = await Promise.all([
        api.getFamily(),
        api.listCategories(),
        api.getTodayMenu()
      ])
      setFamilyName(family.family.name)
      setFamilyAvatar(family.family.avatar)
      setInviteCode(family.family.inviteCode)
      setCategories(cats)
      setTodayCount(menu.items.length)
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    }
  }

  const handleInvite = async () => {
    const invite = readInvite()
    if (!invite.code || inviteRef.current === invite.code) return
    inviteRef.current = invite.code
    Taro.removeStorageSync(PENDING_INVITE_KEY)
    const modal = await Taro.showModal({
      title: '家庭邀请',
      content: invite.name
        ? `「${invite.name}」邀请你加入家庭，加入后就能一起点菜了。`
        : '有家人邀请你加入家庭，加入后就能一起点菜了。',
      confirmText: '加入家庭',
      cancelText: '暂不加入'
    }).catch(() => null)
    if (!modal || !modal.confirm) return
    try {
      const joined = await api.joinFamily(invite.code)
      const current = useUserStore.getState().user
      if (current) setLogin(current, joined.families, joined.family.id)
      setFamilyName(joined.family.name)
      Taro.showToast({ title: `已加入「${joined.family.name}」`, icon: 'none' })
      setRefreshTick((tick) => tick + 1)
      await loadHeader()
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    }
  }


  const handleAdd = async (dish: Dish) => {
    try {
      await api.createOrder(dish.id)
      setTodayCount((count) => count + 1)
      Taro.showToast({ title: '已加入点菜单', icon: 'success' })
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    }
  }

  const handleSwitch = () => {
    if (families.length <= 1) {
      Taro.showToast({ title: '当前只有一个家庭', icon: 'none' })
      return
    }
    Taro.showActionSheet({
      itemList: families.map((item) => item.name)
    })
      .then(async (res) => {
        const target = families[res.tapIndex]
        if (!target) return
        await api.switchFamily(target.id)
        switchFamily(target.id)
        await loadHeader()
        Taro.showToast({ title: `已切换到${target.name}`, icon: 'none' })
      })
      .catch(() => undefined)
  }

  const openDish = (id: string) => {
    Taro.navigateTo({ url: `/pages/dish/detail/index?id=${id}` })
  }

  return (
    <View className={styles.page}>
      <View className={styles.header} style={{ paddingTop: `${statusBarHeight}px` }}>
        <View className={styles.familyRow}>
          <View className={styles.familyBadge}>
            <Text className={styles.familyBadgeText}>{avatarText(familyAvatar || familyName)}</Text>
          </View>
          <View className={styles.familyInfo}>
            <Text className={styles.familyName}>{familyName || '我的家'}</Text>
            <Text className={styles.familySub}>{user ? user.nickname : ''} · 今晚吃什么</Text>
          </View>
        </View>

        <View className={styles.headingRow}>
          <Text className={styles.heading}>今晚想吃什么？</Text>
          <Text className={styles.switchText} onClick={handleSwitch}>
            切换家庭
          </Text>
        </View>

        <View className={styles.search}>
          <Text className={styles.searchIcon}>⌕</Text>
          <Input
            className={styles.searchInput}
            value={keyword}
            placeholder="搜菜名，问问锅里的味道"
            placeholderClass={styles.placeholder}
            confirmType="search"
            onInput={(event) => setKeyword(event.detail.value)}
          />
          {keyword ? (
            <Text className={styles.clear} onClick={() => setKeyword('')}>
              ×
            </Text>
          ) : null}
        </View>
      </View>

      <View className={styles.body}>
        <ScrollView scrollY className={styles.rail} showScrollbar={false}>
          <View
            className={`${styles.railItem} ${activeId === '0' ? styles.railActive : ''}`}
            onClick={() => setActiveId('0')}
          >
            <Text className={styles.railIcon}>🍽</Text>
            <Text className={styles.railText}>全部</Text>
          </View>
          {categories.map((category) => (
            <View
              key={category.id}
              className={`${styles.railItem} ${activeId === category.id ? styles.railActive : ''}`}
              onClick={() => setActiveId(category.id)}
            >
              <Text className={styles.railIcon}>{category.icon || category.name.slice(0, 1)}</Text>
              <Text className={styles.railText}>{category.name}</Text>
            </View>
          ))}
          <View className={styles.railBottom} />
        </ScrollView>

        <ScrollView scrollY className={styles.list} showScrollbar={false}>
          <View className={styles.listHead}>
            <Text className={styles.listCount}>{dishes.length} 道菜</Text>
            <Text className={styles.listTip}>点 ＋ 加入今晚的菜单</Text>
          </View>

          {dishes.map((dish) => (
            <View key={dish.id} className={styles.card} onClick={() => openDish(dish.id)}>
              <Image className={styles.cover} src={dish.cover} mode="aspectFill" lazyLoad />
              <View className={styles.info}>
                <Text className={styles.name}>{dish.name}</Text>
                <Text className={styles.meta}>
                  {dish.cookTime} 分钟 · {dish.categoryName}
                </Text>
                <View className={styles.tags}>
                  {dish.tags.slice(0, 2).map((tag) => (
                    <Text key={tag} className={styles.tag}>
                      {tag}
                    </Text>
                  ))}
                </View>
              </View>
              <View
                className={styles.add}
                hoverClass={styles.addPressed}
                onClick={(event) => {
                  event.stopPropagation()
                  void handleAdd(dish)
                }}
              >
                <Text className={styles.plus}>+</Text>
              </View>
            </View>
          ))}

          {loading && !dishes.length ? (
            <View className={styles.loading}>
              <Text className={styles.loadingText}>正在翻开菜谱…</Text>
            </View>
          ) : null}

          {!loading && !dishes.length ? (
            <Empty
              icon="🍳"
              title={keyword ? '没有找到这道菜' : '这个分类还空着'}
              desc={keyword ? '换个关键词试试，或去传一道新菜' : '把家里的拿手菜传上来，全家都能点'}
              actionText="上传菜品"
              onAction={() => Taro.navigateTo({ url: '/pages/dish/edit/index' })}
            />
          ) : null}

          <View className={styles.listBottom} />
        </ScrollView>
      </View>

      {todayCount > 0 ? (
        <View className={styles.floatBar} onClick={() => Taro.switchTab({ url: '/pages/cart/index' })}>
          <View className={styles.floatLeft}>
            <Text className={styles.floatTitle}>今晚想吃</Text>
            <Text className={styles.floatSub}>{todayCount} 道菜已加入点菜单</Text>
          </View>
          <View className={styles.floatBtn}>
            <Text className={styles.floatBtnText}>查看点菜单 →</Text>
          </View>
        </View>
      ) : null}

      <View
        className={styles.fab}
        hoverClass={styles.fabPressed}
        onClick={() => Taro.navigateTo({ url: '/pages/dish/edit/index' })}
      >
        <Text className={styles.fabText}>＋</Text>
      </View>
    </View>
  )
}
