import { useState } from 'react'
import { Input, Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import NavBar from '@/components/NavBar'
import { api } from '@/services/api'
import type { Category, Role } from '@/types'
import styles from './index.module.scss'

const ICONS = ['🍖', '🥬', '🍲', '🍚', '🥗', '🥣', '🍜', '🍤', '🍰', '📦']

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请稍后再试'
}

export default function CategoryManagePage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [role, setRole] = useState<Role>('member')
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [icon, setIcon] = useState(ICONS[0])
  const [editingId, setEditingId] = useState('')
  const [editingName, setEditingName] = useState('')
  const [busy, setBusy] = useState(false)

  useDidShow(() => {
    void load()
  })

  const load = async () => {
    setLoading(true)
    try {
      const [list, familyRes] = await Promise.all([api.listCategories(), api.getFamily()])
      setCategories(list)
      setRole(familyRes.myRole)
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  const requireAdmin = () => {
    if (role !== 'admin') {
      Taro.showToast({ title: '仅家庭管理员可以管理分类', icon: 'none' })
      return false
    }
    return true
  }

  const create = async () => {
    if (!requireAdmin() || busy) return
    const value = name.trim()
    if (!value) {
      Taro.showToast({ title: '请输入分类名称', icon: 'none' })
      return
    }
    setBusy(true)
    try {
      await api.createCategory({ name: value, icon })
      setName('')
      await load()
      Taro.showToast({ title: '分类已添加', icon: 'success' })
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setBusy(false)
    }
  }

  const startEdit = (category: Category) => {
    if (!requireAdmin()) return
    setEditingId(category.id)
    setEditingName(category.name)
  }

  const commitEdit = async () => {
    if (!editingId) return
    const value = editingName.trim()
    if (!value) {
      setEditingId('')
      return
    }
    try {
      await api.updateCategory({ id: editingId, name: value })
      setEditingId('')
      await load()
      Taro.showToast({ title: '已改名', icon: 'none' })
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    }
  }

  const remove = (category: Category) => {
    if (!requireAdmin()) return
    Taro.showModal({
      title: '删除分类',
      content: `删除「${category.name}」后，里面的菜品会转到「未分类」，确定删除吗？`,
      confirmText: '删除',
      confirmColor: '#CF4629'
    })
      .then(async (res) => {
        if (!res.confirm) return
        await api.removeCategory(category.id)
        await load()
        Taro.showToast({ title: '已删除', icon: 'none' })
      })
      .catch(() => undefined)
  }

  const move = async (category: Category, direction: 'up' | 'down') => {
    if (!requireAdmin()) return
    try {
      await api.moveCategory(category.id, direction)
      await load()
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    }
  }

  return (
    <View className={styles.page}>
      <NavBar title="菜品分类" back />

      <View className={styles.header}>
        <Text className={styles.heading}>分类</Text>
        <Text className={styles.desc}>
          共 {categories.length} 个分类 · 排序会同步到点菜页左侧的分类栏
        </Text>
      </View>

      {role === 'admin' ? (
        <View className={styles.createCard}>
          <View className={styles.iconRow}>
            {ICONS.map((item) => (
              <Text
                key={item}
                className={`${styles.iconOpt} ${icon === item ? styles.iconOn : ''}`}
                onClick={() => setIcon(item)}
              >
                {item}
              </Text>
            ))}
          </View>
          <View className={styles.createRow}>
            <Input
              className={styles.input}
              value={name}
              maxlength={8}
              placeholder="新分类名称，比如「下饭菜」"
              placeholderClass={styles.placeholder}
              onInput={(event) => setName(event.detail.value)}
            />
            <View
              className={`${styles.addBtn} ${busy ? styles.busy : ''}`}
              hoverClass={styles.pressed}
              onClick={create}
            >
              <Text className={styles.addText}>添加</Text>
            </View>
          </View>
        </View>
      ) : (
        <View className={styles.notice}>
          <Text className={styles.noticeText}>只有家庭管理员可以新增、改名或删除分类</Text>
        </View>
      )}

      <View className={styles.list}>
        {categories.map((category, index) => (
          <View key={category.id} className={styles.item}>
            <Text className={styles.itemIcon}>{category.icon}</Text>
            {editingId === category.id ? (
              <Input
                className={styles.editInput}
                value={editingName}
                maxlength={8}
                focus
                onInput={(event) => setEditingName(event.detail.value)}
                onBlur={commitEdit}
                onConfirm={commitEdit}
              />
            ) : (
              <View className={styles.itemMain} onClick={() => startEdit(category)}>
                <Text className={styles.itemName}>{category.name}</Text>
                <Text className={styles.itemCount}>{category.dishCount || 0} 道菜</Text>
              </View>
            )}

            <View className={styles.ops}>
              <Text
                className={`${styles.op} ${index === 0 ? styles.opDisabled : ''}`}
                onClick={() => move(category, 'up')}
              >
                ↑
              </Text>
              <Text
                className={`${styles.op} ${index === categories.length - 1 ? styles.opDisabled : ''}`}
                onClick={() => move(category, 'down')}
              >
                ↓
              </Text>
              <Text
                className={`${styles.op} ${styles.opDanger}`}
                onClick={() => remove(category)}
              >
                删
              </Text>
            </View>
          </View>
        ))}
      </View>

      {loading && !categories.length ? (
        <View className={styles.loading}>
          <Text className={styles.loadingText}>正在加载分类…</Text>
        </View>
      ) : null}

      <Text className={styles.footTip}>改名、排序和删除会即时生效；「未分类」是兜底分类，不能删除。</Text>
    </View>
  )
}
