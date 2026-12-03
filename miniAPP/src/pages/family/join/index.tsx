import { useState } from 'react'
import { Input, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import NavBar from '@/components/NavBar'
import { api } from '@/services/api'
import { useUserStore } from '@/store/user'
import styles from './index.module.scss'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请稍后再试'
}

export default function FamilyJoinPage() {
  const user = useUserStore((state) => state.user)
  const setLogin = useUserStore((state) => state.setLogin)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (busy) return
    const value = code.trim().toUpperCase()
    if (value.length < 4) {
      Taro.showToast({ title: '请输入完整邀请码', icon: 'none' })
      return
    }
    if (!user) {
      Taro.reLaunch({ url: '/pages/login/index' })
      return
    }
    setBusy(true)
    try {
      const res = await api.joinFamily(value)
      setLogin(user, res.families, res.family.id)
      Taro.showToast({ title: '加入成功', icon: 'success' })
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
        title="加入家庭"
        actionText="创建家庭"
        onAction={() => Taro.navigateTo({ url: '/pages/family/create/index' })}
      />

      <View className={styles.hero}>
        <Text className={styles.eyebrow}>JOIN · TABLE</Text>
        <Text className={styles.title}>输入家人的邀请码</Text>
        <Text className={styles.desc}>
          邀请码在「我的 → 家庭」里，让家人复制给你就行，六位字母数字
        </Text>
      </View>

      <View className={styles.card}>
        <Text className={styles.label}>邀请码</Text>
        <Input
          className={styles.codeInput}
          value={code}
          maxlength={8}
          placeholder="例如 LK7M2P"
          placeholderClass={styles.placeholder}
          onInput={(event) => setCode(event.detail.value.toUpperCase())}
        />
        <Text className={styles.tip}>邀请码由家庭成员生成，不区分大小写</Text>
      </View>

      <View className={styles.footer}>
        <View
          className={`${styles.primaryBtn} ${busy ? styles.busy : ''}`}
          hoverClass={styles.pressed}
          onClick={submit}
        >
          <Text className={styles.primaryText}>{busy ? '正在加入…' : '加入这个家'}</Text>
        </View>
        <Text className={styles.hint}>加入后可以一起点菜，但不能管理分类和成员</Text>
      </View>
    </View>
  )
}
