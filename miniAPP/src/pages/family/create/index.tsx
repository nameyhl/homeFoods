import { useState } from 'react'
import { Input, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import NavBar from '@/components/NavBar'
import { api } from '@/services/api'
import { useUserStore } from '@/store/user'
import styles from './index.module.scss'

const AVATARS = ['家', '灶', '厨', '🏠', '🥘', '🍚']

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请稍后再试'
}

export default function FamilyCreatePage() {
  const user = useUserStore((state) => state.user)
  const setLogin = useUserStore((state) => state.setLogin)
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState('家')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (busy) return
    const value = name.trim()
    if (!value) {
      Taro.showToast({ title: '给家里起个名字吧', icon: 'none' })
      return
    }
    if (!user) {
      Taro.reLaunch({ url: '/pages/login/index' })
      return
    }
    setBusy(true)
    try {
      const res = await api.createFamily({ name: value, avatar })
      setLogin(user, res.families, res.family.id)
      Taro.showToast({ title: '家庭建好啦', icon: 'success' })
      setTimeout(() => Taro.switchTab({ url: '/pages/index/index' }), 600)
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <View className={styles.page}>
      <NavBar
        title="创建家庭"
        back={false}
        actionText="加入家庭"
        onAction={() => Taro.navigateTo({ url: '/pages/family/join/index' })}
      />

      <View className={styles.hero}>
        <Text className={styles.eyebrow}>NEW · HOME</Text>
        <Text className={styles.title}>先给家起个名</Text>
        <Text className={styles.desc}>
          家人用邀请码加入后，就能一起点菜、一起看采购清单
        </Text>
      </View>

      <View className={styles.preview}>
        <View className={styles.previewAvatar}>
          <Text className={styles.previewAvatarText}>{avatar}</Text>
        </View>
        <Text className={styles.previewName}>{name || '我们家的餐桌'}</Text>
        <Text className={styles.previewSub}>1 位成员 · 管理员：你</Text>
      </View>

      <View className={styles.form}>
        <View className={styles.field}>
          <Text className={styles.label}>家庭名称</Text>
          <Input
            className={styles.input}
            value={name}
            maxlength={12}
            placeholder="比如：林家厨房、外婆家"
            placeholderClass={styles.placeholder}
            onInput={(event) => setName(event.detail.value)}
          />
        </View>

        <View className={styles.field}>
          <Text className={styles.label}>家庭头像</Text>
          <View className={styles.avatarRow}>
            {AVATARS.map((item) => (
              <View
                key={item}
                className={`${styles.avatarOpt} ${avatar === item ? styles.avatarOn : ''}`}
                onClick={() => setAvatar(item)}
              >
                <Text className={styles.avatarOptText}>{item}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      <View className={styles.footer}>
        <View
          className={`${styles.primaryBtn} ${busy ? styles.busy : ''}`}
          hoverClass={styles.pressed}
          onClick={submit}
        >
          <Text className={styles.primaryText}>{busy ? '正在创建…' : '创建家庭，开始点菜'}</Text>
        </View>
        <Text className={styles.hint}>创建后你就是这个家的管理员，可以管理分类和成员</Text>
      </View>
    </View>
  )
}
