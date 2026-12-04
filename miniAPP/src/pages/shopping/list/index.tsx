import { useState } from 'react'
import { Text, View } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import Empty from '@/components/Empty'
import NavBar from '@/components/NavBar'
import { api } from '@/services/api'
import type { ShoppingItem, ShoppingList, ShoppingProgress } from '@/types'
import { GROUPS, groupRank, percent } from '@/utils/format'
import styles from './index.module.scss'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请稍后再试'
}

const GROUP_LABEL: Record<string, string> = {
  蔬菜: 'VEG',
  肉禽: 'MEAT',
  蛋奶: 'EGG',
  粮油: 'GRAIN',
  调味: 'SAUCE',
  主食: 'STAPLE',
  其他: 'OTHER'
}

export default function ShoppingListPage() {
  const router = useRouter()
  const id = router.params.id || ''
  const [list, setList] = useState<ShoppingList | null>(null)
  const [progress, setProgress] = useState<ShoppingProgress>({ total: 0, checked: 0 })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')

  useDidShow(() => {
    void load()
  })

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.getShoppingList(id ? { id } : {})
      setList(res.list)
      setProgress(res.progress)
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  const toggle = async (item: ShoppingItem) => {
    if (!list || busy) return
    setBusy(item.id)
    try {
      const res = await api.toggleShoppingItem(list.id, item.id, !item.checked)
      setList((prev) =>
        prev
          ? { ...prev, items: prev.items.map((row) => (row.id === item.id ? res.item : row)) }
          : prev
      )
      setProgress(res.progress)
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setBusy('')
    }
  }

  const checkAll = async () => {
    if (!list || busy) return
    setBusy('all')
    try {
      const res = await api.checkAllShopping(list.id)
      setProgress(res.progress)
      setList((prev) =>
        prev ? { ...prev, items: prev.items.map((row) => ({ ...row, checked: true })) } : prev
      )
      Taro.showToast({ title: '已全部买齐，存进食材库', icon: 'success' })
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setBusy('')
    }
  }

  const share = () => {
    if (!list) return
    const lines = list.items.map((item) => `${item.checked ? '✓' : '○'} ${item.name}`)
    const text = `【今日采购清单】\n${lines.join('\n')}\n— 来自一桌家宴`
    Taro.setClipboardData({ data: text })
      .then(() => Taro.showToast({ title: '清单已复制，去粘贴给家人', icon: 'none' }))
      .catch(() => undefined)
  }

  const groups = GROUPS.map((group) => ({
    name: group,
    items: list ? list.items.filter((item) => item.groupName === group) : []
  })).filter((group) => group.items.length)
  const ungrouped = list
    ? list.items.filter((item) => !GROUPS.includes(item.groupName))
    : []
  if (ungrouped.length) {
    groups.push({ name: '其他', items: ungrouped })
  }
  groups.sort((a, b) => groupRank(a.name) - groupRank(b.name))

  const hasInPantryCount = list ? list.items.filter((item) => item.hasInPantry).length : 0
  const dishCount = list ? list.orderIds.length : 0
  const done = progress.checked
  const barWidth = percent(progress.checked, progress.total)

  return (
    <View className={styles.page}>
      <NavBar title="采购清单" back actionText="分享" onAction={share} />

      {loading && !list ? (
        <View className={styles.loading}>
          <Text className={styles.loadingText}>正在算要买什么…</Text>
        </View>
      ) : null}

      {!loading && !list ? (
        <Empty
          icon="🛒"
          title="还没有采购清单"
          desc="去点几道菜，点菜单里就能生成采购清单"
          actionText="去点菜"
          onAction={() => Taro.switchTab({ url: '/pages/index/index' })}
        />
      ) : null}

      {list ? (
        <View className={styles.content}>
          <View className={styles.head}>
            <Text className={styles.heading}>要买的东西</Text>
            <Text className={styles.headSub}>
              由 {dishCount} 道菜算出 · 已排除家中 {hasInPantryCount} 样 · 调料不计
            </Text>
          </View>

          <View className={styles.progress}>
            <View className={styles.progressTop}>
              <Text className={styles.progressEyebrow}>ALREADY BOUGHT</Text>
              <Text className={styles.progressTotal}>共 {progress.total} 样</Text>
            </View>
            <View className={styles.progressNumRow}>
              <Text className={styles.progressNum}>{done}</Text>
              <Text className={styles.progressNumSub}> / {progress.total} 已买</Text>
            </View>
            <View className={styles.bar}>
              <View className={styles.barFill} style={{ width: `${barWidth}%` }} />
            </View>
            <View className={styles.progressTip}>
              <Text className={styles.progressLeft}>
                {progress.total - done > 0 ? `还差 ${progress.total - done} 样没买` : '都买齐啦'}
              </Text>
              <Text className={styles.progressRight}>勾选后自动进食材库</Text>
            </View>
          </View>

          <View className={styles.list}>
            {groups.map((group) => (
              <View key={group.name}>
                <View className={styles.groupHead}>
                  <Text className={styles.groupName}>{group.name}</Text>
                  <Text className={styles.groupEn}>{GROUP_LABEL[group.name] || ''}</Text>
                </View>
                {group.items.map((item) => (
                  <View
                    key={item.id}
                    className={`${styles.item} ${item.checked ? styles.itemDone : ''}`}
                    onClick={() => toggle(item)}
                  >
                    <View className={`${styles.box} ${item.checked ? styles.boxOn : ''}`}>
                      {item.checked ? <Text className={styles.tick}>✓</Text> : null}
                    </View>
                    <Text className={styles.itemName}>{item.name}</Text>
                    {item.hasInPantry ? <Text className={styles.pantryTag}>家里有</Text> : null}
                    <Text className={styles.itemHint}>
                      {item.fromDishes.length ? item.fromDishes.join('、') : '手动添加'}
                    </Text>
                  </View>
                ))}
              </View>
            ))}
            <Text className={styles.footTip}>
              清单只列食材名称，不做数量换算。漏了什么可以直接在食材库里补。
            </Text>
          </View>

          <View className={styles.actionbar}>
            <View className={styles.shareBtn} hoverClass={styles.pressed} onClick={share}>
              <Text className={styles.shareIcon}>↗</Text>
            </View>
            <View
              className={`${styles.primaryBtn} ${busy === 'all' ? styles.busy : ''}`}
              hoverClass={styles.primaryPressed}
              onClick={checkAll}
            >
              <Text className={styles.primaryText}>全部买齐，存进食材库</Text>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  )
}
