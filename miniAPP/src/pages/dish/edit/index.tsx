import { useState } from 'react'
import { Image, Input, Text, Textarea, View } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import NavBar from '@/components/NavBar'
import { api } from '@/services/api'
import { uploadImage } from '@/services/cloud'
import type { Category, DishIngredient, DishStep } from '@/types'
import styles from './index.module.scss'

const TAG_OPTIONS = ['孩子爱吃', '快手菜', '下饭', '硬菜', '清淡', '宴客']
const DRAFT_KEY = 'fm_dish_draft'

interface FormState {
  name: string
  cover: string
  categoryId: string
  intro: string
  tags: string[]
  cookTime: string
}

const EMPTY_FORM: FormState = {
  name: '',
  cover: '',
  categoryId: '',
  intro: '',
  tags: [],
  cookTime: ''
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请稍后再试'
}

export default function DishEditPage() {
  const router = useRouter()
  const editId = router.params.id || ''
  const [step, setStep] = useState(1)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [categories, setCategories] = useState<Category[]>([])
  const [ingredients, setIngredients] = useState<DishIngredient[]>([
    { name: '', amount: '', isSeasoning: false, optional: false }
  ])
  const [steps, setSteps] = useState<DishStep[]>([{ text: '' }])
  const [suggest, setSuggest] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  useDidShow(() => {
    void init()
  })

  const init = async () => {
    try {
      const [cats, suggestions] = await Promise.all([api.listCategories(), api.suggestIngredients('')])
      setCategories(cats)
      setSuggest(suggestions.map((item) => item.name))
      if (editId) {
        const dish = await api.getDish(editId)
        setForm({
          name: dish.name,
          cover: dish.cover,
          categoryId: dish.categoryId,
          intro: dish.intro,
          tags: dish.tags,
          cookTime: String(dish.cookTime)
        })
        setIngredients(
          dish.ingredients.length
            ? dish.ingredients
            : [{ name: '', amount: '', isSeasoning: false, optional: false }]
        )
        setSteps(dish.steps.length ? dish.steps : [{ text: '' }])
      } else {
        setForm((prev) => ({
          ...prev,
          categoryId: prev.categoryId || (cats[0] ? cats[0].id : '')
        }))
        const draft = Taro.getStorageSync(DRAFT_KEY) as
          | { form: FormState; ingredients: DishIngredient[]; steps: DishStep[] }
          | ''
        if (draft && draft.form && draft.form.name) {
          const res = await Taro.showModal({
            title: '恢复草稿',
            content: '上次的菜品还没保存，要继续编辑吗？',
            confirmText: '继续'
          })
          if (res.confirm) {
            setForm(draft.form)
            setIngredients(draft.ingredients)
            setSteps(draft.steps)
          }
        }
      }
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    }
  }

  const patchForm = (patch: Partial<FormState>) => setForm((prev) => ({ ...prev, ...patch }))

  const handleCover = async () => {
    if (uploading) return
    let path = ''
    try {
      const res = await Taro.chooseImage({ count: 1 })
      path = (res.tempFilePaths && res.tempFilePaths[0]) || ''
    } catch (e) {
      // 用户取消选择
      return
    }
    if (!path) return
    setUploading(true)
    try {
      const fileID = await uploadImage(path)
      patchForm({ cover: fileID })
    } catch (error) {
      Taro.showToast({ title: '图片上传失败，请重试', icon: 'none' })
    } finally {
      setUploading(false)
    }
  }

  const toggleTag = (tag: string) => {
    patchForm({
      tags: form.tags.includes(tag) ? form.tags.filter((item) => item !== tag) : [...form.tags, tag]
    })
  }

  const updateIngredient = (index: number, patch: Partial<DishIngredient>) => {
    setIngredients((list) => list.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  const addIngredient = () => {
    setIngredients((list) => [...list, { name: '', amount: '', isSeasoning: false, optional: false }])
  }

  const removeIngredient = (index: number) => {
    setIngredients((list) => (list.length <= 1 ? list : list.filter((_, i) => i !== index)))
  }

  const updateStep = (index: number, text: string) => {
    setSteps((list) => list.map((item, i) => (i === index ? { text } : item)))
  }

  const addStep = () => setSteps((list) => [...list, { text: '' }])

  const removeStep = (index: number) => {
    setSteps((list) => (list.length <= 1 ? list : list.filter((_, i) => i !== index)))
  }

  const saveDraft = () => {
    if (!form.name.trim()) {
      Taro.showToast({ title: '先给菜起个名字吧', icon: 'none' })
      return
    }
    Taro.setStorageSync(DRAFT_KEY, { form, ingredients, steps })
    Taro.showToast({ title: '草稿已保存', icon: 'success' })
  }

  const submit = async () => {
    if (saving) return
    if (uploading) {
      Taro.showToast({ title: '封面还在上传，稍等一下', icon: 'none' })
      return
    }
    if (!form.name.trim()) {
      Taro.showToast({ title: '请填写菜名', icon: 'none' })
      setStep(1)
      return
    }
    if (!form.categoryId) {
      Taro.showToast({ title: '请选择分类', icon: 'none' })
      setStep(1)
      return
    }
    const validIngredients = ingredients.filter((item) => item.name.trim())
    if (!validIngredients.length) {
      Taro.showToast({ title: '至少填写一样食材', icon: 'none' })
      setStep(2)
      return
    }
    const validSteps = steps.filter((item) => item.text.trim())
    setSaving(true)
    try {
      const res = await api.saveDish({
        id: editId || undefined,
        name: form.name.trim(),
        cover: form.cover,
        categoryId: form.categoryId,
        intro: form.intro.trim(),
        tags: form.tags,
        cookTime: Number(form.cookTime) || 20,
        status: 1,
        ingredients: validIngredients,
        steps: validSteps
      })
      Taro.removeStorageSync(DRAFT_KEY)
      Taro.showToast({ title: editId ? '已保存修改' : '菜品已上架', icon: 'success' })
      setTimeout(() => {
        if (editId) {
          Taro.navigateBack()
        } else {
          Taro.redirectTo({ url: `/pages/dish/detail/index?id=${res.id}` })
        }
      }, 600)
    } catch (error) {
      Taro.showToast({ title: errorMessage(error), icon: 'none' })
    } finally {
      setSaving(false)
    }
  }

  const next = () => {
    if (step === 1) {
      if (!form.name.trim()) {
        Taro.showToast({ title: '请填写菜名', icon: 'none' })
        return
      }
      if (!form.categoryId) {
        Taro.showToast({ title: '请选择分类', icon: 'none' })
        return
      }
    }
    setStep((s) => Math.min(3, s + 1))
  }

  const prev = () => setStep((s) => Math.max(1, s - 1))

  return (
    <View className={styles.page}>
      <NavBar
        title={editId ? '编辑菜品' : '上传菜品'}
        back
        actionText="存草稿"
        onAction={saveDraft}
      />

      <View className={styles.stepper}>
        {[
          { no: '01', label: '基本信息' },
          { no: '02', label: '食材' },
          { no: '03', label: '做法' }
        ].map((item, index) => (
          <View key={item.no} className={styles.stepItemWrap}>
            <View
              className={`${styles.stepItem} ${step === index + 1 ? styles.stepOn : ''} ${step > index + 1 ? styles.stepDone : ''}`}
              onClick={() => setStep(index + 1)}
            >
              <Text className={styles.stepNo}>{item.no}</Text>
              <Text className={styles.stepLabel}>{item.label}</Text>
            </View>
            {index < 2 ? <View className={styles.stepLine} /> : null}
          </View>
        ))}
      </View>

      {step === 1 ? (
        <View className={styles.form}>
          <View className={styles.field}>
            <View className={styles.label}>
              <Text>封面图</Text>
              <Text className={styles.req}>*</Text>
            </View>
            <View className={styles.uploader} hoverClass={styles.pressed} onClick={handleCover}>
              {form.cover ? (
                <Image className={styles.uploadImg} src={form.cover} mode="aspectFill" />
              ) : (
                <View className={styles.uploadEmpty}>
                  <Text className={styles.uploadPlus}>{uploading ? '…' : '＋'}</Text>
                  <Text className={styles.uploadHint}>{uploading ? '上传中' : '拍照 / 相册'}</Text>
                </View>
              )}
            </View>
          </View>

          <View className={styles.field}>
            <View className={styles.label}>
              <Text>菜品名称</Text>
              <Text className={styles.req}>*</Text>
            </View>
            <Input
              className={styles.input}
              value={form.name}
              maxlength={20}
              placeholder="比如：可乐鸡翅"
              placeholderClass={styles.placeholder}
              onInput={(event) => patchForm({ name: event.detail.value })}
            />
          </View>

          <View className={styles.field}>
            <View className={styles.label}>
              <Text>分类</Text>
              <Text className={styles.req}>*</Text>
            </View>
            <View className={styles.picker}>
              {categories.map((category) => (
                <Text
                  key={category.id}
                  className={`${styles.option} ${form.categoryId === category.id ? styles.optionOn : ''}`}
                  onClick={() => patchForm({ categoryId: category.id })}
                >
                  {category.icon} {category.name}
                </Text>
              ))}
            </View>
          </View>

          <View className={styles.field}>
            <View className={styles.label}>
              <Text>简介</Text>
              <Text className={styles.optional}>选填</Text>
            </View>
            <Textarea
              className={styles.textarea}
              value={form.intro}
              maxlength={80}
              placeholder="一句话描述这道菜，比如「甜咸适口，小朋友最爱」"
              placeholderClass={styles.placeholder}
              onInput={(event) => patchForm({ intro: event.detail.value })}
            />
          </View>

          <View className={styles.field}>
            <View className={styles.label}>
              <Text>标签</Text>
              <Text className={styles.optional}>选填</Text>
            </View>
            <View className={styles.picker}>
              {TAG_OPTIONS.map((tag) => (
                <Text
                  key={tag}
                  className={`${styles.option} ${form.tags.includes(tag) ? styles.optionOn : ''}`}
                  onClick={() => toggleTag(tag)}
                >
                  {tag}
                </Text>
              ))}
            </View>
          </View>

          <View className={styles.field}>
            <View className={styles.label}>
              <Text>参考耗时（分钟）</Text>
              <Text className={styles.optional}>选填</Text>
            </View>
            <Input
              className={styles.input}
              type="number"
              value={form.cookTime}
              placeholder="35"
              placeholderClass={styles.placeholder}
              onInput={(event) => patchForm({ cookTime: event.detail.value })}
            />
          </View>
        </View>
      ) : null}

      {step === 2 ? (
        <View className={styles.form}>
          <View className={styles.label}>
            <Text>食材清单</Text>
            <Text className={styles.req}>*</Text>
          </View>
          {ingredients.map((item, index) => (
            <View key={index} className={styles.ingRow}>
              <Input
                className={`${styles.ingInput} ${styles.ingName}`}
                value={item.name}
                placeholder="食材"
                placeholderClass={styles.placeholder}
                onInput={(event) => updateIngredient(index, { name: event.detail.value })}
              />
              <Input
                className={`${styles.ingInput} ${styles.ingAmount}`}
                value={item.amount}
                placeholder="用量"
                placeholderClass={styles.placeholder}
                onInput={(event) => updateIngredient(index, { amount: event.detail.value })}
              />
              <Text
                className={`${styles.ingToggle} ${item.isSeasoning ? styles.ingToggleOn : ''}`}
                onClick={() => updateIngredient(index, { isSeasoning: !item.isSeasoning })}
              >
                调料
              </Text>
              <Text
                className={`${styles.ingToggle} ${item.optional ? styles.ingToggleOn : ''}`}
                onClick={() => updateIngredient(index, { optional: !item.optional })}
              >
                选填
              </Text>
              <Text className={styles.ingDel} onClick={() => removeIngredient(index)}>
                ×
              </Text>
            </View>
          ))}
          <View className={styles.addLine} onClick={addIngredient}>
            <Text className={styles.addLineIcon}>＋</Text>
            <Text>添加食材</Text>
          </View>

          {suggest.length ? (
            <View className={styles.suggestBlock}>
              <Text className={styles.suggestTitle}>常用食材</Text>
              <View className={styles.picker}>
                {suggest.slice(0, 10).map((name) => (
                  <Text
                    key={name}
                    className={styles.option}
                    onClick={() => {
                      const emptyIndex = ingredients.findIndex((row) => !row.name.trim())
                      if (emptyIndex >= 0) {
                        updateIngredient(emptyIndex, { name })
                      } else {
                        setIngredients((list) => [
                          ...list,
                          { name, amount: '', isSeasoning: false, optional: false }
                        ])
                      }
                    }}
                  >
                    + {name}
                  </Text>
                ))}
              </View>
            </View>
          ) : null}

          <Text className={styles.tip}>
            标记为「调料」的食材不会进入采购清单；用量仅作做菜参考，不参与计算。
          </Text>
        </View>
      ) : null}

      {step === 3 ? (
        <View className={styles.form}>
          <View className={styles.label}>
            <Text>做法步骤</Text>
            <Text className={styles.optional}>选填</Text>
          </View>
          {steps.map((item, index) => (
            <View key={index} className={styles.stepRow}>
              <View className={styles.stepRail}>
                <Text className={styles.stepRailNo}>{String(index + 1).padStart(2, '0')}</Text>
                <View className={styles.stepRailLine} />
              </View>
              <View className={styles.stepCard}>
                <Textarea
                  className={styles.stepTextarea}
                  value={item.text}
                  maxlength={200}
                  placeholder="把这一步写清楚，比如「鸡翅两面各划两刀」"
                  placeholderClass={styles.placeholder}
                  onInput={(event) => updateStep(index, event.detail.value)}
                />
                <Text className={styles.stepDel} onClick={() => removeStep(index)}>
                  ×
                </Text>
              </View>
            </View>
          ))}
          <View className={styles.addLine} onClick={addStep}>
            <Text className={styles.addLineIcon}>＋</Text>
            <Text>添加步骤</Text>
          </View>
          <Text className={styles.tip}>步骤会自动编号，把话写清楚就行，不用上传图片。</Text>
        </View>
      ) : null}

      <View className={styles.actionbar}>
        {step > 1 ? (
          <View className={styles.ghostBtn} hoverClass={styles.pressed} onClick={prev}>
            <Text className={styles.ghostText}>上一步</Text>
          </View>
        ) : null}
        {step < 3 ? (
          <View className={styles.primaryBtn} hoverClass={styles.primaryPressed} onClick={next}>
            <Text className={styles.primaryText}>下一步 · {step === 1 ? '食材' : '做法'}</Text>
          </View>
        ) : (
          <View
            className={`${styles.primaryBtn} ${saving ? styles.busy : ''}`}
            hoverClass={styles.primaryPressed}
            onClick={submit}
          >
            <Text className={styles.primaryText}>{saving ? '正在保存…' : '保存并上架'}</Text>
          </View>
        )}
      </View>
    </View>
  )
}
