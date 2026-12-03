import { Text, View } from '@tarojs/components'
import styles from './index.module.scss'

interface EmptyProps {
  icon?: string
  title: string
  desc?: string
  actionText?: string
  onAction?: () => void
}

export default function Empty({ icon = '🍽', title, desc, actionText, onAction }: EmptyProps) {
  return (
    <View className={styles.wrap}>
      <View className={styles.plate}>
        <Text className={styles.icon}>{icon}</Text>
      </View>
      <Text className={styles.title}>{title}</Text>
      {desc ? <Text className={styles.desc}>{desc}</Text> : null}
      {actionText ? (
        <View className={styles.action} onClick={onAction} hoverClass={styles.pressed}>
          <Text className={styles.actionText}>{actionText}</Text>
        </View>
      ) : null}
    </View>
  )
}
