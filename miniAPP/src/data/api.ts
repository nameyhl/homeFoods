import dayjs from 'dayjs'
import Taro from '@tarojs/taro'
import type {
  Category,
  Dish,
  Family,
  FamilyBrief,
  Member,
  Order,
  OrderStatus,
  OrderView,
  PantryItem,
  ShoppingItem,
  ShoppingList,
  TodayMenu,
  TodayMenuItem,
  User
} from '@/types'
import { dateLabel, daysSince, groupRank, guessGroup, isToday, unique } from '@/utils/format'
import {
  currentFamilyId,
  currentMember,
  currentUser,
  getDB,
  isAdmin,
  nextId,
  saveDB
} from './db'

interface Payload {
  action: string
  payload?: Record<string, unknown>
  familyId?: string
}

function fail(message: string): never {
  throw new Error(message)
}

function familyScope(familyId?: string): string {
  return familyId || currentFamilyId()
}

function getFamily(familyId?: string): Family {
  const db = getDB()
  const family = db.families.find((item) => item.id === familyScope(familyId))
  if (!family) fail('家庭不存在')
  return family
}

function requireAdmin(familyId?: string): Member {
  const member = currentMember(familyScope(familyId))
  if (!member || member.role !== 'admin') fail('仅管理员可操作')
  return member
}

function withCategory(dish: Dish, dbCategory?: Category): Dish {
  const db = getDB()
  const category = dbCategory || db.categories.find((item) => item.id === dish.categoryId)
  return { ...dish, categoryName: category ? category.name : '未分类' }
}

function touchIngredient(name: string) {
  const db = getDB()
  if (!name) return
  const exists = db.ingredients.find((item) => item.name === name)
  if (!exists) {
    db.ingredients.push({
      id: nextId('i'),
      familyId: currentFamilyId(),
      name,
      groupName: guessGroup(name),
      isSeasoning: false
    })
  }
}

function buildTodayMenu(fid: string): TodayMenu {
  const db = getDB()
  const today = dayjs().format('YYYY-MM-DD')
  const orders = db.orders.filter(
    (order) =>
      order.familyId === fid &&
      order.status !== 'cancelled' &&
      dayjs(order.createdAt).format('YYYY-MM-DD') === today
  )
  const map: Record<string, TodayMenuItem> = {}
  orders.forEach((order) => {
    order.items.forEach((item) => {
      if (!map[item.dishId]) {
        map[item.dishId] = {
          dishId: item.dishId,
          dishName: item.dishName,
          cover: item.cover,
          eaters: 0,
          eaterNames: [],
          orderIds: []
        }
      }
      const current = map[item.dishId]
      if (!current.eaterNames.includes(order.requesterName)) {
        current.eaterNames.push(order.requesterName)
      }
      if (!current.orderIds.includes(order.id)) current.orderIds.push(order.id)
      current.eaters = current.eaterNames.length
    })
  })
  const user = currentUser()
  const myDishIds = unique(
    orders.filter((order) => order.requesterId === user.id).map((order) => order.items[0]?.dishId)
  ).filter(Boolean)
  const list = db.shoppingLists.find((item) => item.familyId === fid && item.listDate === today)
  return {
    date: today,
    items: Object.values(map),
    orderIds: unique(orders.map((order) => order.id)),
    myDishIds: myDishIds as string[],
    shoppingListId: list ? list.id : ''
  }
}

function buildOrderView(order: Order, dayOrders: Order[]): OrderView {
  const names: string[] = []
  order.items.forEach((item) => {
    dayOrders.forEach((other) => {
      if (other.items.some((row) => row.dishId === item.dishId)) {
        if (!names.includes(other.requesterName)) names.push(other.requesterName)
      }
    })
  })
  return { ...order, eaters: names.length, eaterNames: names }
}

function buildProgress(list: ShoppingList) {
  return {
    total: list.items.length,
    checked: list.items.filter((item) => item.checked).length
  }
}

function addPantryFromShopping(item: ShoppingItem) {
  const db = getDB()
  const exists = db.pantry.find((row) => row.name === item.name)
  if (exists) return
  db.pantry.push({
    id: nextId('p'),
    familyId: currentFamilyId(),
    name: item.name,
    groupName: item.groupName || guessGroup(item.name),
    source: 'shopping',
    sourceItemId: item.id,
    createTime: dayjs().format('YYYY-MM-DD HH:mm')
  })
}

function removePantryFromShopping(itemId: string) {
  const db = getDB()
  db.pantry = db.pantry.filter(
    (row) => !(row.source === 'shopping' && row.sourceItemId === itemId)
  )
}

function createFamilyRecord(name: string, avatar: string): Family {
  const db = getDB()
  const user = currentUser()
  const family: Family = {
    id: nextId('f'),
    name,
    avatar: avatar || name.slice(0, 1),
    inviteCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
    ownerId: user.id,
    createTime: dayjs().format('YYYY-MM-DD HH:mm')
  }
  db.families.push(family)
  db.members.push({
    id: nextId('m'),
    familyId: family.id,
    userId: user.id,
    nickname: user.nickname,
    avatar: user.avatar || user.nickname.slice(0, 1),
    role: 'admin',
    joinedAt: family.createTime
  })
  const presets: [string, string][] = [
    ['荤菜', '🍖'],
    ['素菜', '🥬'],
    ['汤羹', '🍲'],
    ['主食', '🍚'],
    ['凉菜', '🥗'],
    ['早餐', '🥣'],
    ['未分类', '📦']
  ]
  presets.forEach((row, index) => {
    db.categories.push({
      id: nextId('c'),
      familyId: family.id,
      name: row[0],
      icon: row[1],
      sort: index + 1
    })
  })
  Taro.setStorageSync('fm_family_id', family.id)
  return family
}

function familiesOf(userId: string): FamilyBrief[] {
  const db = getDB()
  const ids = unique(db.members.filter((m) => m.userId === userId).map((m) => m.familyId))
  return ids
    .map((id) => db.families.find((family) => family.id === id))
    .filter((family): family is Family => Boolean(family))
    .map((family) => ({ id: family.id, name: family.name, avatar: family.avatar }))
}

function handleLogin(): { user: User; families: FamilyBrief[]; familyId: string } {
  const db = getDB()
  const user = currentUser()
  let families = familiesOf(user.id)
  if (!families.length) {
    const family = createFamilyRecord('我的家', '家')
    families = [{ id: family.id, name: family.name, avatar: family.avatar }]
  }
  const storedFamily = Taro.getStorageSync('fm_family_id') as string
  const familyId = storedFamily && families.some((item) => item.id === storedFamily)
    ? storedFamily
    : families[0].id
  Taro.setStorageSync('fm_family_id', familyId)
  Taro.setStorageSync('fm_families', families)
  return { user, families, familyId }
}

export default function mockApi(data?: Payload): unknown {
  const db = getDB()
  const action = data && data.action ? data.action : ''
  const payload = (data && data.payload) || {}
  const fid = familyScope(data && data.familyId)
  const user = currentUser()

  const str = (key: string): string => String(payload[key] == null ? '' : payload[key])
  const num = (key: string): number => Number(payload[key] || 0)
  const bool = (key: string): boolean => Boolean(payload[key])

  switch (action) {
    // ---------- 登录 / 用户 ----------
    case 'auth.login':
      return handleLogin()

    case 'auth.updateProfile': {
      const nickname = str('nickname').trim()
      const avatar = str('avatar').trim()
      if (!nickname) fail('昵称不能为空')
      db.user = { ...db.user, nickname, avatar: avatar || nickname.slice(0, 1) }
      db.members = db.members.map((member) =>
        member.userId === db.user.id
          ? { ...member, nickname: db.user.nickname, avatar: db.user.avatar }
          : member
      )
      Taro.setStorageSync('fm_user', db.user)
      saveDB()
      return db.user
    }

    // ---------- 家庭 ----------
    case 'family.get': {
      const family = getFamily(fid)
      const members = db.members
        .filter((member) => member.familyId === family.id)
        .sort((a, b) => {
          if (a.role !== b.role) return a.role === 'admin' ? -1 : 1
          return a.joinedAt.localeCompare(b.joinedAt)
        })
      const me = currentMember(family.id)
      const dishCount = db.dishes.filter(
        (dish) => dish.familyId === family.id && dish.status !== 2
      ).length
      return { family, members, myRole: me ? me.role : 'member', dishCount }
    }

    case 'family.list':
      return familiesOf(user.id)

    case 'family.create': {
      const name = str('name').trim()
      if (!name) fail('家庭名称不能为空')
      const family = createFamilyRecord(name, str('avatar'))
      const families = familiesOf(user.id)
      Taro.setStorageSync('fm_families', families)
      saveDB()
      return { family, families }
    }

    case 'family.join': {
      const code = str('inviteCode').trim().toUpperCase()
      if (!code) fail('请输入邀请码')
      const family = db.families.find((item) => item.inviteCode === code)
      if (!family) fail('邀请码不存在，请核对后重试')
      const exists = db.members.find(
        (member) => member.familyId === family.id && member.userId === user.id
      )
      if (!exists) {
        db.members.push({
          id: nextId('m'),
          familyId: family.id,
          userId: user.id,
          nickname: user.nickname,
          avatar: user.avatar || user.nickname.slice(0, 1),
          role: 'member',
          joinedAt: dayjs().format('YYYY-MM-DD HH:mm')
        })
      }
      Taro.setStorageSync('fm_family_id', family.id)
      const families = familiesOf(user.id)
      Taro.setStorageSync('fm_families', families)
      saveDB()
      return { family, families }
    }

    case 'family.update': {
      requireAdmin(fid)
      const family = getFamily(fid)
      const name = str('name').trim()
      if (name) family.name = name
      const avatar = str('avatar').trim()
      if (avatar) family.avatar = avatar
      saveDB()
      return family
    }

    case 'family.resetInviteCode': {
      requireAdmin(fid)
      const family = getFamily(fid)
      family.inviteCode = Math.random().toString(36).slice(2, 8).toUpperCase()
      saveDB()
      return family
    }

    case 'family.invite': {
      const family = getFamily(fid)
      return { inviteCode: family.inviteCode, familyName: family.name, url: '' }
    }

    case 'family.removeMember': {
      requireAdmin(fid)
      const memberId = str('memberId')
      const target = db.members.find((member) => member.id === memberId)
      if (!target) fail('成员不存在')
      if (target.userId === getFamily(fid).ownerId) fail('不能移除家庭创建者')
      db.members = db.members.filter((member) => member.id !== memberId)
      saveDB()
      return { ok: true }
    }

    case 'family.leave': {
      const family = getFamily(fid)
      const me = currentMember(fid)
      if (!me) fail('你还不是该家庭成员')
      if (me.userId === family.ownerId) fail('创建者不能退出家庭')
      db.members = db.members.filter((member) => member.id !== me.id)
      const families = familiesOf(user.id)
      Taro.setStorageSync('fm_families', families)
      if (families.length) Taro.setStorageSync('fm_family_id', families[0].id)
      saveDB()
      return { families }
    }

    case 'family.switch': {
      const familyId = str('familyId')
      const exists = db.members.find(
        (member) => member.familyId === familyId && member.userId === user.id
      )
      if (!exists) fail('你还不是该家庭成员')
      Taro.setStorageSync('fm_family_id', familyId)
      return { familyId }
    }

    // ---------- 分类 ----------
    case 'category.list': {
      const list = db.categories
        .filter((category) => category.familyId === fid)
        .sort((a, b) => a.sort - b.sort)
        .map((category) => ({
          ...category,
          dishCount: db.dishes.filter(
            (dish) => dish.categoryId === category.id && dish.status !== 2
          ).length
        }))
      return list
    }

    case 'category.create': {
      requireAdmin(fid)
      const name = str('name').trim()
      if (!name) fail('分类名称不能为空')
      if (db.categories.some((item) => item.familyId === fid && item.name === name)) {
        fail('分类已存在')
      }
      const maxSort = db.categories
        .filter((item) => item.familyId === fid)
        .reduce((max, item) => Math.max(max, item.sort), 0)
      const category: Category = {
        id: nextId('c'),
        familyId: fid,
        name,
        icon: str('icon') || '🍽',
        sort: maxSort + 1
      }
      db.categories.push(category)
      saveDB()
      return category
    }

    case 'category.update': {
      requireAdmin(fid)
      const id = str('id')
      const category = db.categories.find((item) => item.id === id && item.familyId === fid)
      if (!category) fail('分类不存在')
      const name = str('name').trim()
      if (name) {
        if (
          db.categories.some(
            (item) => item.familyId === fid && item.name === name && item.id !== id
          )
        ) {
          fail('分类已存在')
        }
        category.name = name
      }
      const icon = str('icon').trim()
      if (icon) category.icon = icon
      saveDB()
      return category
    }

    case 'category.remove': {
      requireAdmin(fid)
      const id = str('id')
      const category = db.categories.find((item) => item.id === id && item.familyId === fid)
      if (!category) fail('分类不存在')
      if (category.name === '未分类') fail('「未分类」不能删除')
      let fallback = db.categories.find((item) => item.familyId === fid && item.name === '未分类')
      if (!fallback) {
        fallback = {
          id: nextId('c'),
          familyId: fid,
          name: '未分类',
          icon: '📦',
          sort: 99
        }
        db.categories.push(fallback)
      }
      db.dishes = db.dishes.map((dish) =>
        dish.categoryId === id ? { ...dish, categoryId: fallback!.id } : dish
      )
      db.categories = db.categories.filter((item) => item.id !== id)
      saveDB()
      return { ok: true, fallbackId: fallback.id }
    }

    case 'category.move': {
      requireAdmin(fid)
      const id = str('id')
      const direction = str('direction')
      const list = db.categories
        .filter((item) => item.familyId === fid)
        .sort((a, b) => a.sort - b.sort)
      const index = list.findIndex((item) => item.id === id)
      if (index === -1) fail('分类不存在')
      const targetIndex = direction === 'up' ? index - 1 : index + 1
      if (targetIndex < 0 || targetIndex >= list.length) return { ok: true }
      const current = list[index]
      const target = list[targetIndex]
      const temp = current.sort
      current.sort = target.sort
      target.sort = temp
      saveDB()
      return { ok: true }
    }

    // ---------- 菜品 ----------
    case 'dish.list': {
      const categoryId = str('categoryId')
      const keyword = str('keyword').trim()
      const mine = bool('mine')
      let list = db.dishes.filter((dish) => {
        if (dish.familyId !== fid) return false
        if (mine) {
          if (dish.creatorId !== user.id || dish.status === 2) return false
        } else if (dish.status !== 1) {
          return false
        }
        if (!mine && categoryId && categoryId !== '0' && dish.categoryId !== categoryId) {
          return false
        }
        if (keyword && !dish.name.includes(keyword)) return false
        return true
      })
      list = list.sort((a, b) => b.createTime.localeCompare(a.createTime))
      return { records: list.map((dish) => withCategory(dish)), total: list.length }
    }

    case 'dish.detail': {
      const id = str('id')
      const dish = db.dishes.find((item) => item.id === id && item.familyId === fid)
      if (!dish || dish.status === 2) fail('菜品不存在或已删除')
      return withCategory(dish)
    }

    case 'dish.save': {
      const id = str('id')
      const name = str('name').trim()
      if (!name) fail('请填写菜名')
      const categoryId = str('categoryId') || db.categories[0]?.id || ''
      const ingredients = (payload.ingredients as Dish['ingredients']) || []
      const steps = (payload.steps as Dish['steps']) || []
      const status = num('status') === 0 ? 0 : 1
      let dish: Dish
      if (id) {
        const target = db.dishes.find(
          (item) => item.id === id && item.familyId === fid && item.status !== 2
        )
        if (!target) fail('菜品不存在或已删除')
        target.name = name
        target.categoryId = categoryId
        target.cover = str('cover') || target.cover
        target.intro = str('intro')
        target.tags = (payload.tags as string[]) || []
        target.cookTime = num('cookTime') || 20
        target.status = status
        target.ingredients = ingredients
        target.steps = steps
        dish = target
      } else {
        dish = {
          id: nextId('d'),
          familyId: fid,
          name,
          cover: str('cover'),
          categoryId,
          intro: str('intro'),
          tags: (payload.tags as string[]) || [],
          cookTime: num('cookTime') || 20,
          status,
          creatorId: user.id,
          creatorName: user.nickname,
          createTime: dayjs().format('YYYY-MM-DD HH:mm'),
          ingredients,
          steps
        }
        db.dishes.push(dish)
      }
      ingredients.forEach((ing) => touchIngredient(ing.name))
      saveDB()
      return { id: dish.id }
    }

    case 'dish.remove': {
      const id = str('id')
      const dish = db.dishes.find((item) => item.id === id && item.familyId === fid)
      if (!dish) fail('菜品不存在')
      if (dish.creatorId !== user.id && !isAdmin(fid)) fail('只能删除自己上传的菜品')
      dish.status = 2
      saveDB()
      return { ok: true }
    }

    case 'ingredient.suggest': {
      const keyword = str('keyword').trim()
      const names = unique([
        ...db.ingredients.map((item) => item.name),
        ...db.pantry.map((item) => item.name)
      ])
      return names
        .filter((name) => !keyword || name.includes(keyword))
        .slice(0, 10)
        .map((name) => ({ name, groupName: guessGroup(name) }))
    }

    // ---------- 食材库 ----------
    case 'pantry.list': {
      return db.pantry
        .filter((item) => item.familyId === fid)
        .sort((a, b) => {
          const rankDiff = groupRank(a.groupName) - groupRank(b.groupName)
          if (rankDiff !== 0) return rankDiff
          return b.createTime.localeCompare(a.createTime)
        })
    }

    case 'pantry.add': {
      const name = str('name').trim()
      if (!name) fail('请输入食材名称')
      if (db.pantry.some((item) => item.familyId === fid && item.name === name)) {
        fail('食材库里已经有啦')
      }
      const item: PantryItem = {
        id: nextId('p'),
        familyId: fid,
        name,
        groupName: guessGroup(name),
        source: 'manual',
        createTime: dayjs().format('YYYY-MM-DD HH:mm')
      }
      db.pantry.push(item)
      touchIngredient(name)
      saveDB()
      return item
    }

    case 'pantry.batchAdd': {
      const names = (payload.names as string[]) || []
      const added: PantryItem[] = []
      names.forEach((raw) => {
        const name = raw.trim()
        if (!name) return
        if (db.pantry.some((item) => item.familyId === fid && item.name === name)) return
        const item: PantryItem = {
          id: nextId('p'),
          familyId: fid,
          name,
          groupName: guessGroup(name),
          source: 'manual',
          createTime: dayjs().format('YYYY-MM-DD HH:mm')
        }
        db.pantry.push(item)
        touchIngredient(name)
        added.push(item)
      })
      saveDB()
      return added
    }

    case 'pantry.remove': {
      const id = str('id')
      const target = db.pantry.find((item) => item.id === id && item.familyId === fid)
      if (!target) fail('食材不存在')
      db.pantry = db.pantry.filter((item) => item.id !== id)
      saveDB()
      return { ok: true }
    }

    // ---------- 点菜 ----------
    case 'order.today':
      return buildTodayMenu(fid)

    case 'order.create': {
      const dishId = str('dishId')
      const dish = db.dishes.find(
        (item) => item.id === dishId && item.familyId === fid && item.status === 1
      )
      if (!dish) fail('菜品不存在或未上架')
      const duplicated = db.orders.find(
        (order) =>
          order.familyId === fid &&
          order.requesterId === user.id &&
          order.status !== 'cancelled' &&
          isToday(order.createdAt) &&
          order.items.some((item) => item.dishId === dishId)
      )
      if (duplicated) fail('今天已经点过这道菜啦')
      const order: Order = {
        id: nextId('o'),
        familyId: fid,
        requesterId: user.id,
        requesterName: user.nickname,
        items: [{ dishId: dish.id, dishName: dish.name, cover: dish.cover }],
        status: 'pending',
        note: str('note'),
        createdAt: dayjs().format('YYYY-MM-DD HH:mm')
      }
      db.orders.push(order)
      saveDB()
      return { orderId: order.id }
    }

    case 'order.cancelDish': {
      requireAdmin(fid)
      const dishId = str('dishId')
      const today = dayjs().format('YYYY-MM-DD')
      db.orders = db.orders.map((order) => {
        if (
          order.familyId === fid &&
          dayjs(order.createdAt).format('YYYY-MM-DD') === today &&
          order.items.some((item) => item.dishId === dishId)
        ) {
          return { ...order, status: 'cancelled' }
        }
        return order
      })
      saveDB()
      return { ok: true }
    }

    case 'order.list': {
      const grouped: Record<string, Order[]> = {}
      db.orders
        .filter((order) => order.familyId === fid && order.status !== 'cancelled')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .forEach((order) => {
          const date = dayjs(order.createdAt).format('YYYY-MM-DD')
          if (!grouped[date]) grouped[date] = []
          grouped[date].push(order)
        })
      return Object.keys(grouped)
        .sort((a, b) => b.localeCompare(a))
        .map((date) => ({
          date,
          label: dateLabel(date),
          orders: grouped[date].map((order) => buildOrderView(order, grouped[date]))
        }))
    }

    case 'order.updateStatus': {
      const id = str('id')
      const status = str('status') as OrderStatus
      const order = db.orders.find((item) => item.id === id && item.familyId === fid)
      if (!order) fail('点菜记录不存在')
      if (!['pending', 'cooking', 'done', 'cancelled'].includes(status)) fail('状态不合法')
      if (status !== 'cancelled' && order.requesterId !== user.id && !isAdmin(fid)) {
        fail('没有权限修改该点菜状态')
      }
      order.status = status
      saveDB()
      return order
    }

    // ---------- 采购清单 ----------
    case 'shopping.generate': {
      const orderIds = (payload.orderIds as string[]) || []
      const orders = db.orders.filter(
        (order) => order.familyId === fid && orderIds.includes(order.id)
      )
      if (!orders.length) fail('今天还没有点菜，先去点几道吧')
      const today = dayjs().format('YYYY-MM-DD')
      const dishIds = unique(
        orders.reduce<string[]>((acc, order) => {
          order.items.forEach((item) => acc.push(item.dishId))
          return acc
        }, [])
      )
      const dishes = db.dishes.filter((dish) => dishIds.includes(dish.id))
      const nameMap: Record<string, { groupName: string; fromDishes: string[] }> = {}
      dishes.forEach((dish) => {
        dish.ingredients.forEach((ing) => {
          if (ing.isSeasoning || ing.optional) return
          const name = ing.name.trim()
          if (!name) return
          if (!nameMap[name]) nameMap[name] = { groupName: guessGroup(name), fromDishes: [] }
          if (!nameMap[name].fromDishes.includes(dish.name)) {
            nameMap[name].fromDishes.push(dish.name)
          }
        })
      })
      if (!Object.keys(nameMap).length) fail('这些菜不需要额外采购食材')

      let list = db.shoppingLists.find(
        (item) => item.familyId === fid && item.listDate === today
      )
      let created = false
      if (!list) {
        list = {
          id: nextId('s'),
          familyId: fid,
          listDate: today,
          orderIds: unique(orderIds),
          items: [],
          createTime: dayjs().format('YYYY-MM-DD HH:mm')
        }
        db.shoppingLists.push(list)
        created = true
      } else {
        list.orderIds = unique([...list.orderIds, ...orderIds])
      }
      Object.keys(nameMap).forEach((name) => {
        const exists = list!.items.find((item) => item.name === name)
        if (exists) return
        const hasInPantry = db.pantry.some((item) => item.familyId === fid && item.name === name)
        list!.items.push({
          id: nextId('si'),
          listId: list!.id,
          name,
          groupName: nameMap[name].groupName,
          hasInPantry,
          checked: hasInPantry,
          fromDishes: nameMap[name].fromDishes
        })
      })
      list.items.forEach((item) => {
        item.fromDishes = nameMap[item.name] ? nameMap[item.name].fromDishes : item.fromDishes
      })
      saveDB()
      return { id: list.id, created }
    }

    case 'shopping.get': {
      const id = str('id')
      const date = str('date')
      let list: ShoppingList | undefined
      if (id) {
        list = db.shoppingLists.find((item) => item.id === id && item.familyId === fid)
      } else {
        const targetDate = date || dayjs().format('YYYY-MM-DD')
        list = db.shoppingLists.find(
          (item) => item.familyId === fid && item.listDate === targetDate
        )
      }
      if (!list) return { list: null, progress: { total: 0, checked: 0 } }
      return { list, progress: buildProgress(list) }
    }

    case 'shopping.toggle': {
      const listId = str('listId')
      const itemId = str('itemId')
      const checked = bool('checked')
      const list = db.shoppingLists.find((item) => item.id === listId && item.familyId === fid)
      if (!list) fail('采购清单不存在')
      const item = list.items.find((row) => row.id === itemId)
      if (!item) fail('采购项不存在')
      item.checked = checked
      if (checked) {
        addPantryFromShopping(item)
        item.hasInPantry = true
      } else {
        removePantryFromShopping(item.id)
      }
      saveDB()
      return { item, progress: buildProgress(list) }
    }

    case 'shopping.checkAll': {
      const listId = str('listId')
      const list = db.shoppingLists.find((item) => item.id === listId && item.familyId === fid)
      if (!list) fail('采购清单不存在')
      list.items.forEach((item) => {
        if (!item.checked) {
          item.checked = true
          item.hasInPantry = true
          addPantryFromShopping(item)
        }
      })
      saveDB()
      return { progress: buildProgress(list) }
    }

    // ---------- 统计 ----------
    case 'stats.get': {
      const family = db.families.find((item) => item.id === fid)
      const myDishes = db.dishes.filter(
        (dish) => dish.familyId === fid && dish.creatorId === user.id && dish.status !== 2
      )
      const todayOrders = db.orders.filter(
        (order) =>
          order.familyId === fid && order.status !== 'cancelled' && isToday(order.createdAt)
      )
      return {
        dishCount: db.dishes.filter((dish) => dish.familyId === fid && dish.status === 1).length,
        myDishCount: myDishes.length,
        memberCount: db.members.filter((member) => member.familyId === fid).length,
        categoryCount: db.categories.filter((category) => category.familyId === fid).length,
        pantryCount: db.pantry.filter((item) => item.familyId === fid).length,
        todayOrderCount: todayOrders.length,
        shoppingListCount: db.shoppingLists.filter((item) => item.familyId === fid).length,
        familyDays: family ? daysSince(family.createTime) : 1
      }
    }

    default:
      return fail(`未知操作：${action}`)
  }
}
