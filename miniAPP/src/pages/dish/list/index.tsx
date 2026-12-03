import { useState } from 'react'
import { Image, Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import Empty from '@/components/Empty'
import NavBar from '@/components/NavBar'
import { api } from '@/services/api'
import type { Dish } from '@/types'
import styles from './index.module.scss'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请稍后再试'
}

export default function DishListPage() {
  const [dishes, setDishes] = useState<Dish[]>([])
  const [loading, setLoading] = useState(true)

  useDidShow(() => {
    void load()
  })

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.listDishes({ mine: true })
      setDishes(res.records)
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  const openDish = (dish: Dish) => {
    if (dish.status === 0) {
      Taro.navigateTo({ url: `/pages/dish/edit/index?id=${dish.id}` })
    } else {
      Taro.navigateTo({ url: `/pages/dish/detail/index?id=${dish.id}` })
    }
  }

  const handleRemove = (dish: Dish) => {
    Taro.showModal({
      title: '删除菜品',
      content: `确定删除「${dish.name}」吗？删除后家里的菜单里将不再显示。`,
      confirmText: '删除',
      confirmColor: '#CF4629'
    })
      .then(async (res) => {
        if (!res.confirm) return
        await api.removeDish(dish.id)
        await load()
        Taro.showToast({ title: '已删除', icon: 'none' })
      })
      .catch(() => undefined)
  }

  return (
    <View className={styles.page}>
      <NavBar
        title="我的菜品"
        back
        actionText="＋ 上传"
        onAction={() => Taro.navigateTo({ url: '/pages/dish/edit/index' })}
      />

      <View className={styles.header}>
        <Text className={styles.heading}>我传的菜</Text>
        <Text className={styles.desc}>
          共 {dishes.length} 道 · 草稿只有自己看得见，上架后全家都能点
        </Text>
      </View>

      <View className={styles.list}>
        {dishes.map((dish) => (
          <View key={dish.id} className={styles.card} onClick={() => openDish(dish)}>
            {dish.cover ? (
              <Image className={styles.cover} src={dish.cover} mode="aspectFill" lazyLoad />
            ) : (
              <View className={styles.coverFallback}>
                <Text className={styles.coverChar}>{dish.name.slice(0, 1)}</Text>
              </View>
            )}
            <View className={styles.info}>
              <View className={styles.nameRow}>
                <Text className={styles.name}>{dish.name}</Text>
                <Text className={`${styles.badge} ${dish.status === 0 ? styles.badgeDraft : ''}`}>
                  {dish.status === 0 ? '草稿' : '已上架'}
                </Text>
              </View>
              <Text className={styles.meta}>
                {dish.categoryName || '未分类'} · {dish.cookTime} 分钟 · {dish.ingredients.length} 样食材
              </Text>
              <View className={styles.ops}>
                <Text
                  className={styles.op}
                  onClick={(event) => {
                    event.stopPropagation()
                    Taro.navigateTo({ url: `/pages/dish/edit/index?id=${dish.id}` })
                  }}
                >
                  编辑
                </Text>
                <Text
                  className={`${styles.op} ${styles.opDanger}`}
                  onClick={(event) => {
                    event.stopPropagation()
                    handleRemove(dish)
                  }}
                >
                  删除
                </Text>
              </View>
            </View>
          </View>
        ))}
      </View>

      {loading && !dishes.length ? (
        <View className={styles.loading}>
          <Text className={styles.loadingText}>正在整理菜谱…</Text>
        </View>
      ) : null}

      {!loading && !dishes.length ? (
        <Empty
          icon="🍳"
          title="还没有上传过菜品"
          desc="把家里的拿手菜传上来，全家都能点"
          actionText="上传第一道菜"
          onAction={() => Taro.navigateTo({ url: '/pages/dish/edit/index' })}
        />
      ) : null}
    </View>
  )
}
