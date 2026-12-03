import { useState } from 'react'
import { Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import Empty from '@/components/Empty'
import NavBar from '@/components/NavBar'
import { api } from '@/services/api'
import { useUserStore } from '@/store/user'
import type { OrderGroup, OrderStatus, OrderView } from '@/types'
import { STATUS_TEXT, timeText } from '@/utils/format'
import styles from './index.module.scss'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请稍后再试'
}

const STATUS_CLASS: Record<string, string> = {
  pending: 'pending',
  cooking: 'cooking',
  done: 'done',
  cancelled: 'cancelled'
}

export default function OrderListPage() {
  const user = useUserStore((state) => state.user)
  const [groups, setGroups] = useState<OrderGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [onlyMine, setOnlyMine] = useState(false)

  useDidShow(() => {
    void load()
  })

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.listOrders()
      setGroups(res)
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  const advance = (order: OrderView) => {
    const next: OrderStatus =
      order.status === 'pending' ? 'cooking' : order.status === 'cooking' ? 'done' : 'done'
    if (order.status === 'done') {
      const first = order.items[0]
      if (first) Taro.navigateTo({ url: `/pages/dish/detail/index?id=${first.dishId}` })
      return
    }
    api
      .updateOrderStatus(order.id, next)
      .then(() => {
        Taro.showToast({ title: next === 'cooking' ? '开始做饭啦' : '这单完成啦', icon: 'none' })
        void load()
      })
      .catch((error: unknown) => {
        Taro.showToast({ title: errorMessage(error), icon: 'none' })
      })
  }

  const buttonText = (order: OrderView) => {
    if (order.status === 'pending') return '开始做'
    if (order.status === 'cooking') return '做好了'
    return '看做法'
  }

  const toggleMine = () => {
    setOnlyMine((value) => !value)
  }

  const visibleGroups = groups
    .map((group) => ({
      ...group,
      orders: onlyMine
        ? group.orders.filter((order) => order.requesterId === (user ? user.id : ''))
        : group.orders
    }))
    .filter((group) => group.orders.length)

  const total = visibleGroups.reduce((sum, group) => sum + group.orders.length, 0)

  return (
    <View className={styles.page}>
      <NavBar
        title="点菜记录"
        back
        actionText={onlyMine ? '看全部' : '只看我的'}
        onAction={toggleMine}
      />

      <View className={styles.header}>
        <Text className={styles.heading}>吃过什么</Text>
        <Text className={styles.desc}>共 {total} 单 · 按日期从近到远</Text>
      </View>

      <View className={styles.list}>
        {visibleGroups.map((group) => (
          <View key={group.date}>
            <Text className={styles.date}>{group.label}</Text>
            {group.orders.map((order) => (
              <View key={order.id} className={styles.card}>
                <View className={styles.top}>
                  <Text className={styles.time}>{timeText(order.createdAt)}</Text>
                  <Text className={`${styles.status} ${styles[STATUS_CLASS[order.status]]}`}>
                    {STATUS_TEXT[order.status]}
                  </Text>
                </View>
                <View className={styles.dishes}>
                  {order.items.map((item) => (
                    <Text
                      key={item.dishId}
                      className={styles.dish}
                      onClick={() =>
                        Taro.navigateTo({ url: `/pages/dish/detail/index?id=${item.dishId}` })
                      }
                    >
                      {item.dishName}
                    </Text>
                  ))}
                </View>
                <View className={styles.foot}>
                  <Text className={styles.by}>
                    {order.requesterName} 点的 · {order.eaters} 人想吃
                  </Text>
                  <View
                    className={`${styles.btn} ${order.status === 'done' ? styles.btnGhost : ''}`}
                    hoverClass={styles.pressed}
                    onClick={() => advance(order)}
                  >
                    <Text
                      className={`${styles.btnText} ${order.status === 'done' ? styles.btnGhostText : ''}`}
                    >
                      {buttonText(order)}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        ))}
      </View>

      {loading && !groups.length ? (
        <View className={styles.loading}>
          <Text className={styles.loadingText}>正在翻点菜单…</Text>
        </View>
      ) : null}

      {!loading && !total ? (
        <Empty
          icon="🥢"
          title={onlyMine ? '你还没有点过菜' : '还没有点菜记录'}
          desc="点过的菜会按天记在这里，做饭人也能看到"
          actionText="去点菜"
          onAction={() => Taro.switchTab({ url: '/pages/index/index' })}
        />
      ) : null}
    </View>
  )
}
