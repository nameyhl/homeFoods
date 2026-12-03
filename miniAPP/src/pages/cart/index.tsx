import { useState } from 'react'
import { Image, Text, Textarea, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import Empty from '@/components/Empty'
import NavBar from '@/components/NavBar'
import { api } from '@/services/api'
import type { TodayMenu } from '@/types'
import { dateLabel, unique } from '@/utils/format'
import styles from './index.module.scss'

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请稍后再试'
}

export default function CartPage() {
  const [menu, setMenu] = useState<TodayMenu | null>(null)
  const [loading, setLoading] = useState(true)
  const [note, setNote] = useState('')
  const [generating, setGenerating] = useState(false)

  useDidShow(() => {
    void load()
  })

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.getTodayMenu()
      setMenu(res)
      const stored = Taro.getStorageSync(`fm_note_${res.date}`) as string
      setNote(stored || '')
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  const eaterTotal = menu
    ? unique(menu.items.reduce<string[]>((acc, item) => [...acc, ...item.eaterNames], [])).length
    : 0

  const handleRemove = (dishId: string, dishName: string) => {
    Taro.showModal({
      title: '移除菜品',
      content: `把「${dishName}」从今晚的菜单里移除？`,
      confirmText: '移除',
      confirmColor: '#CF4629'
    })
      .then(async (res) => {
        if (!res.confirm) return
        await api.cancelDish(dishId)
        await load()
        Taro.showToast({ title: '已移除', icon: 'none' })
      })
      .catch(() => undefined)
  }

  const handleGenerate = async () => {
    if (!menu || generating) return
    if (menu.shoppingListId) {
      Taro.navigateTo({ url: `/pages/shopping/list/index?id=${menu.shoppingListId}` })
      return
    }
    setGenerating(true)
    try {
      const res = await api.generateShoppingList(menu.orderIds)
      Taro.showToast({ title: res.created ? '清单已生成' : '已更新清单', icon: 'success' })
      Taro.navigateTo({ url: `/pages/shopping/list/index?id=${res.id}` })
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setGenerating(false)
    }
  }

  const saveNote = (value: string) => {
    if (!menu) return
    Taro.setStorageSync(`fm_note_${menu.date}`, value)
    Taro.showToast({ title: '已记下', icon: 'none' })
  }

  const today = new Date()
  const dateText = menu
    ? `${dateLabel(menu.date)} · ${WEEKDAYS[today.getDay()]}`
    : '今天'

  return (
    <View className={styles.page}>
      <NavBar
        title="点菜单"
        actionText="点菜记录"
        onAction={() => Taro.navigateTo({ url: '/pages/order/list/index' })}
      />

      <View className={styles.header}>
        <Text className={styles.eyebrow}>{dateText.toUpperCase()}</Text>
        <View className={styles.headlineRow}>
          <Text className={styles.headline}>今晚吃什么</Text>
          {menu && menu.items.length ? (
            <Text className={styles.generateMini} onClick={handleGenerate}>
              {menu.shoppingListId ? '看清单 →' : '生成清单 →'}
            </Text>
          ) : null}
        </View>
        {menu && menu.items.length ? (
          <Text className={styles.subline}>
            {menu.items.length} 道菜 · {eaterTotal} 人想吃
          </Text>
        ) : null}
      </View>

      {loading && !menu ? (
        <View className={styles.loading}>
          <Text className={styles.loadingText}>正在摆桌上菜…</Text>
        </View>
      ) : null}

      {menu && menu.items.length ? (
        <View className={styles.content}>
          <View className={styles.list}>
            {menu.items.map((item, index) => (
              <View key={item.dishId} className={styles.item}>
                <Text className={styles.index}>{String(index + 1).padStart(2, '0')}</Text>
                <Image className={styles.cover} src={item.cover} mode="aspectFill" lazyLoad />
                <View className={styles.itemInfo}>
                  <Text className={styles.itemName}>{item.dishName}</Text>
                  <Text className={styles.itemMeta}>
                    想吃 {item.eaters} 人 · {item.eaterNames.join('、')}
                  </Text>
                </View>
                <Text
                  className={styles.remove}
                  onClick={() => handleRemove(item.dishId, item.dishName)}
                >
                  移除
                </Text>
              </View>
            ))}
          </View>

          <View className={styles.noteCard}>
            <Text className={styles.noteLabel}>给做饭人留句话</Text>
            <Textarea
              className={styles.noteInput}
              value={note}
              maxlength={80}
              placeholder="少放辣，弟弟不吃香菜…"
              placeholderClass={styles.notePlaceholder}
              onInput={(event) => setNote(event.detail.value)}
              onBlur={(event) => saveNote(event.detail.value)}
            />
            <Text className={styles.noteCount}>{note.length}/80</Text>
          </View>

          <View className={styles.summary}>
            <View className={styles.summaryLeft}>
              <Text className={styles.summaryLabel}>菜品合计</Text>
              <Text className={styles.summaryValue}>
                共 {menu.items.length} 道 · {eaterTotal} 人
              </Text>
            </View>
            <View
              className={`${styles.primaryBtn} ${generating ? styles.btnLoading : ''}`}
              hoverClass={styles.btnPressed}
              onClick={handleGenerate}
            >
              <Text className={styles.primaryBtnText}>
                {generating ? '正在生成…' : menu.shoppingListId ? '查看采购清单' : '生成采购清单'}
              </Text>
            </View>
          </View>
        </View>
      ) : null}

      {!loading && menu && !menu.items.length ? (
        <Empty
          icon="🥢"
          title="今晚还没点菜"
          desc="翻翻家里的菜单，点几道想吃的，做饭人就知道啦"
          actionText="去点菜"
          onAction={() => Taro.switchTab({ url: '/pages/index/index' })}
        />
      ) : null}
    </View>
  )
}
