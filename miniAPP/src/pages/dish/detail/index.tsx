import { useState } from 'react'
import { Image, Text, View } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { api } from '@/services/api'
import type { Dish } from '@/types'
import styles from './index.module.scss'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请稍后再试'
}

export default function DishDetailPage() {
  const router = useRouter()
  const id = router.params.id || ''
  const [dish, setDish] = useState<Dish | null>(null)
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const isH5 = process.env.TARO_ENV === 'h5'
  const statusBarHeight = isH5 ? 0 : Taro.getWindowInfo().statusBarHeight || 20

  useDidShow(() => {
    if (id) void load()
  })

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.getDish(id)
      setDish(res)
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  const handleBack = () => {
    const pages = Taro.getCurrentPages()
    if (pages.length > 1) {
      Taro.navigateBack()
    } else {
      Taro.switchTab({ url: '/pages/index/index' })
    }
  }

  const handleAdd = async () => {
    if (!dish || adding) return
    setAdding(true)
    try {
      await api.createOrder(dish.id)
      Taro.showToast({ title: '已加入点菜单', icon: 'success' })
      setTimeout(() => {
        Taro.switchTab({ url: '/pages/cart/index' })
      }, 600)
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setAdding(false)
    }
  }

  const favorite = () => {
    Taro.showToast({ title: '已收藏，常做的菜都在这里', icon: 'none' })
  }

  if (loading && !dish) {
    return (
      <View className={styles.page}>
        <View className={styles.loading}>
          <Text className={styles.loadingText}>正在翻开这道菜…</Text>
        </View>
      </View>
    )
  }

  if (!dish) {
    return (
      <View className={styles.page}>
        <View className={styles.loading}>
          <Text className={styles.loadingText}>这道菜不在了</Text>
          <Text className={styles.backLink} onClick={handleBack}>
            返回点菜
          </Text>
        </View>
      </View>
    )
  }

  const ingredients = dish.ingredients || []
  const steps = dish.steps || []

  return (
    <View className={styles.page}>
      <View className={styles.hero}>
        {dish.cover ? (
          <Image className={styles.heroImage} src={dish.cover} mode="aspectFill" />
        ) : (
          <View className={styles.heroFallback} />
        )}
        <View className={styles.heroMask} />
        <View
          className={styles.back}
          style={{ top: `${statusBarHeight + 10}px` }}
          hoverClass={styles.pressed}
          onClick={handleBack}
        >
          <Text className={styles.backArrow}>‹</Text>
        </View>
      </View>

      <View className={styles.sheet}>
        <Text className={styles.title}>{dish.name}</Text>
        <View className={styles.meta}>
          <Text className={styles.metaItem}>{dish.cookTime} 分钟</Text>
          <Text className={styles.metaDot} />
          <Text className={styles.metaItem}>{dish.categoryName || '未分类'}</Text>
          <Text className={styles.metaDot} />
          <Text className={styles.metaItem}>{dish.creatorName} 上传</Text>
        </View>

        {dish.tags.length ? (
          <View className={styles.tags}>
            {dish.tags.map((tag, index) => (
              <Text
                key={tag}
                className={`${styles.chip} ${index === 0 ? styles.chipTomato : ''}`}
              >
                {tag}
              </Text>
            ))}
          </View>
        ) : null}

        {dish.intro ? <Text className={styles.intro}>{dish.intro}</Text> : null}

        <View className={styles.sec}>
          <View className={styles.secHead}>
            <Text className={styles.secTitle}>食材</Text>
            <Text className={styles.secCount}>{ingredients.length} 样</Text>
          </View>
          {ingredients.map((item, index) => (
            <View key={`${item.name}-${index}`} className={styles.ing}>
              <View className={styles.ingLeft}>
                <View className={styles.dot} />
                <Text className={styles.ingName}>{item.name}</Text>
                {item.isSeasoning ? <Text className={styles.season}>调料</Text> : null}
                {item.optional ? <Text className={styles.season}>选填</Text> : null}
              </View>
              <Text className={styles.ingQty}>{item.amount}</Text>
            </View>
          ))}
          {!ingredients.length ? <Text className={styles.emptyText}>还没有登记食材</Text> : null}
        </View>

        <View className={styles.sec}>
          <View className={styles.secHead}>
            <Text className={styles.secTitle}>做法</Text>
            <Text className={styles.secCount}>{steps.length} 步</Text>
          </View>
          {steps.map((item, index) => (
            <View key={index} className={styles.step}>
              <Text className={styles.stepNo}>{String(index + 1).padStart(2, '0')}</Text>
              <Text className={styles.stepText}>{item.text}</Text>
            </View>
          ))}
          {!steps.length ? <Text className={styles.emptyText}>还没有写做法</Text> : null}
        </View>
      </View>

      <View className={styles.actionbar}>
        <View className={styles.favBtn} hoverClass={styles.pressed} onClick={favorite}>
          <Text className={styles.favIcon}>☆</Text>
        </View>
        <View
          className={`${styles.addBtn} ${adding ? styles.addBtnBusy : ''}`}
          hoverClass={styles.addBtnPressed}
          onClick={handleAdd}
        >
          <Text className={styles.addText}>{adding ? '正在加入…' : '加入点菜单'}</Text>
        </View>
      </View>
    </View>
  )
}
