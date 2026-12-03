import { useState } from 'react'
import { Input, ScrollView, Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import Empty from '@/components/Empty'
import { api } from '@/services/api'
import type { PantryItem } from '@/types'
import { groupRank } from '@/utils/format'
import styles from './index.module.scss'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请稍后再试'
}

export default function PantryPage() {
  const [items, setItems] = useState<PantryItem[]>([])
  const [suggestions, setSuggestions] = useState<{ name: string; groupName: string }[]>([])
  const [keyword, setKeyword] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const isH5 = process.env.TARO_ENV === 'h5'
  const statusBarHeight = isH5 ? 0 : Taro.getWindowInfo().statusBarHeight || 20

  useDidShow(() => {
    void load()
  })

  const load = async () => {
    try {
      const [list, suggest] = await Promise.all([api.listPantry(), api.suggestIngredients('')])
      setItems(list)
      setSuggestions(suggest)
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  const addByName = async (name: string) => {
    const value = name.trim()
    if (!value || busy) return
    setBusy(true)
    try {
      await api.addPantry(value)
      setKeyword('')
      await load()
      Taro.showToast({ title: `「${value}」已放进食材库`, icon: 'none' })
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setBusy(false)
    }
  }

  const handleRemove = (item: PantryItem) => {
    Taro.showModal({
      title: '食材耗尽',
      content: `确认把「${item.name}」从食材库删除？删除后需要重新添加。`,
      confirmText: '耗尽删除',
      confirmColor: '#CF4629'
    })
      .then(async (res) => {
        if (!res.confirm) return
        await api.removePantry(item.id)
        await load()
        Taro.showToast({ title: '已从食材库移除', icon: 'none' })
      })
      .catch(() => undefined)
  }

  const quickPicks = suggestions
    .filter((item) => !items.some((row) => row.name === item.name))
    .slice(0, 8)

  return (
    <View className={styles.page}>
      <View className={styles.header} style={{ paddingTop: `${statusBarHeight}px` }}>
        <View className={styles.eyebrowRow}>
          <Text className={styles.eyebrow}>PANTRY · {items.length} 项</Text>
          <Text className={styles.hint}>采购清单会跳过这里</Text>
        </View>
        <Text className={styles.heading}>家里有什么</Text>
        <Text className={styles.desc}>
          先记下家里的存货，点菜后生成的采购清单会自动跳过。
        </Text>

        <View className={styles.addRow}>
          <Input
            className={styles.input}
            value={keyword}
            placeholder="比如：鸡蛋、土豆、生抽"
            placeholderClass={styles.placeholder}
            confirmType="done"
            onInput={(event) => setKeyword(event.detail.value)}
            onConfirm={() => addByName(keyword)}
          />
          <View
            className={`${styles.addBtn} ${busy ? styles.addBtnBusy : ''}`}
            hoverClass={styles.pressed}
            onClick={() => addByName(keyword)}
          >
            <Text className={styles.addBtnText}>放入</Text>
          </View>
        </View>

        {quickPicks.length ? (
          <ScrollView scrollX className={styles.suggestRow} showScrollbar={false}>
            <Text className={styles.suggestLabel}>常备</Text>
            {quickPicks.map((item) => (
              <Text
                key={item.name}
                className={styles.suggestChip}
                onClick={() => addByName(item.name)}
              >
                {item.name}
              </Text>
            ))}
          </ScrollView>
        ) : null}
      </View>

      <View className={styles.listWrap}>
        {items
          .slice()
          .sort((a, b) => groupRank(a.groupName) - groupRank(b.groupName))
          .map((item) => (
            <View key={item.id} className={styles.item}>
              <View className={styles.dot} />
              <View className={styles.itemInfo}>
                <Text className={styles.itemName}>{item.name}</Text>
                <Text className={styles.itemMeta}>
                  {item.groupName} · {item.source === 'shopping' ? '采购清单加入' : '手动添加'}
                </Text>
              </View>
              <Text className={styles.removeBtn} onClick={() => handleRemove(item)}>
                耗尽
              </Text>
            </View>
          ))}

        {loading && !items.length ? (
          <View className={styles.loading}>
            <Text className={styles.loadingText}>正在清点橱柜…</Text>
          </View>
        ) : null}

        {!loading && !items.length ? (
          <Empty
            icon="🧺"
            title="食材库还空着"
            desc="把常备食材记下来，下次采购就不会买重"
            actionText="添加第一样"
            onAction={() => addByName('鸡蛋')}
          />
        ) : null}
      </View>
    </View>
  )
}
