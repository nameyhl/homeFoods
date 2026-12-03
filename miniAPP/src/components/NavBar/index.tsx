import { Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import styles from './index.module.scss'

interface NavBarProps {
  title?: string
  back?: boolean
  actionText?: string
  onAction?: () => void
  dark?: boolean
}

export default function NavBar({ title = '', back = false, actionText, onAction, dark = false }: NavBarProps) {
  const isH5 = process.env.TARO_ENV === 'h5'
  const statusBarHeight = isH5 ? 0 : Taro.getWindowInfo().statusBarHeight || 20

  const handleBack = () => {
    const pages = Taro.getCurrentPages()
    if (pages.length > 1) {
      Taro.navigateBack()
    } else {
      Taro.switchTab({ url: '/pages/index/index' })
    }
  }

  return (
    <View
      className={`${styles.wrap} ${dark ? styles.dark : ''}`}
      style={{ paddingTop: `${statusBarHeight}px` }}
    >
      <View className={styles.bar}>
        <View className={styles.side}>
          {back ? (
            <View className={styles.back} onClick={handleBack} hoverClass={styles.pressed}>
              <Text className={styles.arrow}>‹</Text>
            </View>
          ) : null}
        </View>
        <Text className={styles.title}>{title}</Text>
        <View className={`${styles.side} ${styles.right}`}>
          {actionText ? (
            <Text className={styles.action} onClick={onAction}>
              {actionText}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  )
}
