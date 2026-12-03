import { useState } from 'react'
import { Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { api } from '@/services/api'
import { saveLogin } from '@/store/user'
import styles from './index.module.scss'

export default function LoginPage() {
  const [loading, setLoading] = useState(false)

  const handleLogin = async () => {
    if (loading) return
    setLoading(true)
    try {
      const res = await api.login()
      saveLogin(res.user, res.families, res.familyId)
      if (!res.families.length) {
        Taro.reLaunch({ url: '/pages/family/create/index' })
      } else {
        Taro.switchTab({ url: '/pages/index/index' })
      }
    } catch (error) {
      Taro.showToast({
        title: error instanceof Error ? error.message : '登录失败，请稍后再试',
        icon: 'none'
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <View className={styles.page}>
      <View className={styles.top}>
        <Text className={styles.eyebrow}>家 · 味 · 日 · 常</Text>

        <View className={styles.hero}>
          <View className={styles.steam}>
            <View className={`${styles.steamBar} ${styles.steamOne}`} />
            <View className={`${styles.steamBar} ${styles.steamTwo}`} />
            <View className={`${styles.steamBar} ${styles.steamThree}`} />
          </View>
          <View className={styles.plate}>
            <View className={styles.plateRing}>
              <View className={styles.plateCore}>
                <Text className={styles.plateChar}>家</Text>
              </View>
            </View>
          </View>
          <View className={styles.plateShadow} />
        </View>

        <Text className={styles.title}>一桌家常，{'\n'}等你点菜</Text>
        <Text className={styles.desc}>
          和家人共用一本菜单{'\n'}今晚想吃什么，交给锅里的烟火气
        </Text>
      </View>

      <View className={styles.bottom}>
        <View
          className={`${styles.button} ${loading ? styles.buttonLoading : ''}`}
          hoverClass={styles.buttonPressed}
          onClick={handleLogin}
        >
          <Text className={styles.buttonText}>{loading ? '正在进门…' : '微信一键登录'}</Text>
        </View>
        <Text className={styles.agreement}>登录即表示同意《用户协议》和《隐私政策》</Text>
      </View>
    </View>
  )
}
