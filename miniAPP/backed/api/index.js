const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()

let initPromise = null
function ensureCollections() {
  if (!initPromise) {
    initPromise = (async () => {
      if (typeof db.createCollection !== 'function') return
      await Promise.all(
        COLLECTIONS.map((name) =>
          db.createCollection(name).catch(() => null)
        )
      )
    })()
  }
  return initPromise
}

class ApiError extends Error {}
const fail = (message) => {
  throw new ApiError(message)
}
const ok = (data) => ({ code: 0, message: 'ok', data })

const GROUPS = ['蔬菜', '肉禽', '蛋奶', '粮油', '调味', '主食', '其他']
const GROUP_RULES = [
  [/鸡|鸭|猪|牛|羊|肉|排骨|翅|鱼|虾|蟹|培根|火腿|腊肉/, '肉禽'],
  [/蛋|奶|芝士|黄油|酸奶/, '蛋奶'],
  [/米|面|油|粉丝|淀粉/, '粮油'],
  [/盐|糖|生抽|老抽|料酒|醋|酱|蚝油|姜|蒜|葱段|花椒|八角|胡椒|孜然|辣椒粉|香油|味精|鸡精/, '调味'],
  [/水饺|馒头|面包|汤圆|年糕/, '主食'],
  [/菜|番茄|土豆|洋葱|黄瓜|葱|蒜|姜|菇|萝卜|茄子|豆|瓜|椒|藕|笋|玉米|山药/, '蔬菜']
]

const DEFAULT_CATEGORIES = [
  ['荤菜', '🍖'],
  ['素菜', '🥬'],
  ['汤羹', '🍲'],
  ['主食', '🍚'],
  ['凉菜', '🥗'],
  ['早餐', '🥣'],
  ['未分类', '📦']
]

const COLLECTIONS = [
  'users',
  'families',
  'members',
  'categories',
  'dishes',
  'orders',
  'pantry_items',
  'shopping_lists'
]

const INGREDIENT_LIB = [
  ['鸡蛋', '蛋奶'],
  ['牛奶', '蛋奶'],
  ['黄油', '蛋奶'],
  ['芝士', '蛋奶'],
  ['鸡翅', '肉禽'],
  ['鸡腿', '肉禽'],
  ['五花肉', '肉禽'],
  ['排骨', '肉禽'],
  ['牛腩', '肉禽'],
  ['猪里脊', '肉禽'],
  ['虾仁', '肉禽'],
  ['鲈鱼', '肉禽'],
  ['番茄', '蔬菜'],
  ['土豆', '蔬菜'],
  ['洋葱', '蔬菜'],
  ['西兰花', '蔬菜'],
  ['黄瓜', '蔬菜'],
  ['胡萝卜', '蔬菜'],
  ['香菇', '蔬菜'],
  ['金针菇', '蔬菜'],
  ['青椒', '蔬菜'],
  ['茄子', '蔬菜'],
  ['白菜', '蔬菜'],
  ['菠菜', '蔬菜'],
  ['玉米', '蔬菜'],
  ['山药', '蔬菜'],
  ['莲藕', '蔬菜'],
  ['豆腐', '蔬菜'],
  ['大米', '粮油'],
  ['面粉', '粮油'],
  ['食用油', '粮油'],
  ['粉丝', '粮油'],
  ['淀粉', '粮油'],
  ['面条', '主食'],
  ['馒头', '主食'],
  ['水饺', '主食'],
  ['年糕', '主食'],
  ['生抽', '调味'],
  ['老抽', '调味'],
  ['料酒', '调味'],
  ['香醋', '调味'],
  ['蚝油', '调味'],
  ['白糖', '调味'],
  ['盐', '调味'],
  ['豆瓣酱', '调味'],
  ['葱', '蔬菜'],
  ['姜', '蔬菜'],
  ['蒜', '蔬菜']
]

function pad(value) {
  return value < 10 ? `0${value}` : `${value}`
}

function cnParts(offsetMs = 0) {
  const t = new Date(Date.now() + 8 * 3600 * 1000 + offsetMs)
  return {
    y: t.getUTCFullYear(),
    m: pad(t.getUTCMonth() + 1),
    d: pad(t.getUTCDate()),
    hh: pad(t.getUTCHours()),
    mm: pad(t.getUTCMinutes()),
    ss: pad(t.getUTCSeconds())
  }
}

function todayStr(offsetDays = 0) {
  const p = cnParts(offsetDays * 86400000)
  return `${p.y}-${p.m}-${p.d}`
}

function nowTime() {
  const p = cnParts()
  return `${p.m}-${p.d} ${p.hh}:${p.mm}`
}

function nowFull() {
  const p = cnParts()
  return `${p.y}-${p.m}-${p.d} ${p.hh}:${p.mm}:${p.ss}`
}

function dateLabel(date) {
  if (date === todayStr()) return '今天'
  if (date === todayStr(-1)) return '昨天'
  const [y, m, d] = String(date).split('-')
  const nowYear = cnParts().y
  if (String(nowYear) === y) return `${Number(m)} 月 ${Number(d)} 日`
  return `${y} 年 ${Number(m)} 月 ${Number(d)} 日`
}

function daysSince(iso) {
  const time = Date.parse(String(iso).replace(/-/g, '/'))
  if (Number.isNaN(time)) return 1
  return Math.max(1, Math.floor((Date.now() - time) / 86400000) + 1)
}

function guessGroup(name) {
  for (const [reg, group] of GROUP_RULES) {
    if (reg.test(name)) return group
  }
  return '其他'
}

function groupRank(group) {
  const index = GROUPS.indexOf(group)
  return index === -1 ? GROUPS.length : index
}

function unique(list) {
  return Array.from(new Set(list))
}

function mapId(doc) {
  if (!doc) return null
  const copy = { ...doc }
  copy.id = copy._id
  delete copy._id
  delete copy.openid
  return copy
}

async function getById(collection, id) {
  if (!id) return null
  try {
    const res = await db.collection(collection).doc(id).get()
    return res.data || null
  } catch (error) {
    return null
  }
}

async function getOne(collection, where) {
  const res = await db.collection(collection).where(where).limit(1).get()
  return res.data[0] || null
}

async function getAll(collection, where = {}) {
  const res = await db.collection(collection).where(where).limit(1000).get()
  return res.data
}

async function createUser(openid) {
  const data = {
    openid,
    nickname: `家人${Math.floor(1000 + Math.random() * 9000)}`,
    avatar: '',
    createTime: nowFull()
  }
  const res = await db.collection('users').add({ data })
  return { _id: res._id, ...data }
}

async function ensureUser(openid) {
  const doc = await getOne('users', { openid })
  if (doc) return doc
  return createUser(openid)
}

async function requireMember(familyId, userId) {
  if (!familyId) fail('还没有加入家庭')
  const member = await getOne('members', { familyId, userId })
  if (!member) fail('你还不是该家庭成员')
  return member
}

async function requireAdmin(familyId, userId) {
  const member = await requireMember(familyId, userId)
  if (member.role !== 'admin') fail('仅家庭管理员可以操作')
  return member
}

async function familiesOf(userId) {
  const members = await getAll('members', { userId })
  const ids = unique(members.map((member) => member.familyId))
  const result = []
  for (const id of ids) {
    const family = await getById('families', id)
    if (family) result.push({ id: family._id, name: family.name, avatar: family.avatar })
  }
  return result
}

async function createFamily(user, name, avatar) {
  const familyData = {
    name,
    avatar: avatar || name.slice(0, 1),
    inviteCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
    ownerId: user._id,
    createTime: nowFull()
  }
  const res = await db.collection('families').add({ data: familyData })
  const familyId = res._id
  await db.collection('members').add({
    data: {
      familyId,
      userId: user._id,
      nickname: user.nickname,
      avatar: user.avatar || '',
      role: 'admin',
      joinedAt: nowFull()
    }
  })
  for (let i = 0; i < DEFAULT_CATEGORIES.length; i += 1) {
    await db.collection('categories').add({
      data: {
        familyId,
        name: DEFAULT_CATEGORIES[i][0],
        icon: DEFAULT_CATEGORIES[i][1],
        sort: i + 1
      }
    })
  }
  return { _id: familyId, ...familyData }
}

async function categoryMap(familyId) {
  const list = await getAll('categories', { familyId })
  const map = {}
  list.forEach((category) => {
    map[category._id] = category
  })
  return map
}

function withCategory(dish, categories) {
  const category = categories[dish.categoryId]
  return {
    ...mapId(dish),
    categoryName: category ? category.name : '未分类'
  }
}

async function addPantryFromShopping(familyId, item) {
  const exists = await getOne('pantry_items', { familyId, name: item.name })
  if (exists) return
  await db.collection('pantry_items').add({
    data: {
      familyId,
      name: item.name,
      groupName: item.groupName,
      source: 'shopping',
      sourceItemId: item.id,
      createTime: nowFull()
    }
  })
}

function buildProgress(list) {
  const items = (list && list.items) || []
  return {
    total: items.length,
    checked: items.filter((item) => item.checked).length
  }
}

async function route({ action, payload, familyId, user }) {
  const str = (key) => (typeof payload[key] === 'string' ? payload[key] : '')
  const num = (key) => (typeof payload[key] === 'number' ? payload[key] : Number(payload[key]) || 0)
  const bool = (key) => payload[key] === true
  const fid = familyId

  switch (action) {
    // ---------- 登录 ----------
    case 'auth.login': {
      let families = await familiesOf(user._id)
      if (!families.length) {
        const family = await createFamily(user, '我的家', '家')
        families = [{ id: family._id, name: family.name, avatar: family.avatar }]
      }
      const valid = families.some((item) => item.id === fid)
      return {
        user: mapId(user),
        families,
        familyId: valid ? fid : families[0].id
      }
    }

    case 'auth.updateProfile': {
      const nickname = str('nickname').trim()
      if (!nickname) fail('昵称不能为空')
      const avatar = str('avatar').trim() || nickname.slice(0, 1)
      const data = { nickname, avatar }
      await db.collection('users').doc(user._id).update({ data })
      await db.collection('members').where({ userId: user._id }).update({ data })
      return mapId({ ...user, ...data })
    }

    // ---------- 家庭 ----------
    case 'family.list': {
      return familiesOf(user._id)
    }

    case 'family.get': {
      const member = await requireMember(fid, user._id)
      const family = await getById('families', fid)
      if (!family) fail('家庭不存在')
      const memberList = await getAll('members', { familyId: fid })
      const dishList = await getAll('dishes', { familyId: fid })
      const members = memberList
        .sort((a, b) => {
          if (a.role !== b.role) return a.role === 'admin' ? -1 : 1
          return String(a.joinedAt).localeCompare(String(b.joinedAt))
        })
        .map((item) => mapId(item))
      return {
        family: mapId(family),
        members,
        myRole: member.role,
        dishCount: dishList.filter((dish) => dish.status !== 2).length
      }
    }

    case 'family.create': {
      const name = str('name').trim()
      if (!name) fail('请填写家庭名称')
      const family = await createFamily(user, name, str('avatar').trim())
      const families = await familiesOf(user._id)
      return { family: mapId(family), families }
    }

    case 'family.join': {
      const inviteCode = str('inviteCode').trim().toUpperCase()
      if (!inviteCode) fail('请输入邀请码')
      const family = await getOne('families', { inviteCode })
      if (!family) fail('邀请码不对，再找家人确认一下')
      const exists = await getOne('members', { familyId: family._id, userId: user._id })
      if (!exists) {
        await db.collection('members').add({
          data: {
            familyId: family._id,
            userId: user._id,
            nickname: user.nickname,
            avatar: user.avatar || '',
            role: 'member',
            joinedAt: nowFull()
          }
        })
      }
      const families = await familiesOf(user._id)
      return { family: mapId(family), families }
    }

    case 'family.update': {
      await requireAdmin(fid, user._id)
      const data = {}
      const name = str('name').trim()
      const avatar = str('avatar').trim()
      if (name) data.name = name
      if (avatar) data.avatar = avatar
      if (Object.keys(data).length) {
        await db.collection('families').doc(fid).update({ data })
      }
      return mapId(await getById('families', fid))
    }

    case 'family.resetInviteCode': {
      await requireAdmin(fid, user._id)
      const inviteCode = Math.random().toString(36).slice(2, 8).toUpperCase()
      await db.collection('families').doc(fid).update({ data: { inviteCode } })
      return mapId(await getById('families', fid))
    }

    case 'family.invite': {
      await requireMember(fid, user._id)
      const family = await getById('families', fid)
      if (!family) fail('家庭不存在')
      const query = `inviteCode=${family.inviteCode}&familyName=${encodeURIComponent(family.name)}`
      let url = ''
      for (const version of ['release', 'trial']) {
        if (url) break
        try {
          const res = await cloud.openapi.urllink.generate({
            path: 'pages/index/index',
            query,
            env_version: version
          })
          url = res.urlLink || res.url_link || ''
        } catch (error) {
          url = ''
        }
      }
      for (const version of ['release', 'trial']) {
        if (url) break
        try {
          const res = await cloud.openapi.urlscheme.generate({
            jumpWxa: { path: 'pages/index/index', query, env_version: version }
          })
          url = res.scheme || ''
        } catch (error) {
          url = ''
        }
      }
      return { inviteCode: family.inviteCode, familyName: family.name, url }
    }

    case 'family.removeMember': {
      await requireAdmin(fid, user._id)
      const memberId = str('memberId')
      const target = await getById('members', memberId)
      if (!target || target.familyId !== fid) fail('成员不存在')
      const family = await getById('families', fid)
      if (family && target.userId === family.ownerId) fail('不能移除家庭创建者')
      await db.collection('members').doc(memberId).remove()
      return { ok: true }
    }

    case 'family.leave': {
      const family = await getById('families', fid)
      const me = await requireMember(fid, user._id)
      if (family && me.userId === family.ownerId) fail('创建者不能退出家庭')
      await db.collection('members').doc(me._id).remove()
      return { families: await familiesOf(user._id) }
    }

    case 'family.switch': {
      const target = str('familyId')
      const exists = await getOne('members', { familyId: target, userId: user._id })
      if (!exists) fail('你还不是该家庭成员')
      return { familyId: target }
    }

    // ---------- 分类 ----------
    case 'category.list': {
      await requireMember(fid, user._id)
      const categories = await getAll('categories', { familyId: fid })
      const dishes = await getAll('dishes', { familyId: fid })
      return categories
        .sort((a, b) => a.sort - b.sort)
        .map((category) => ({
          ...mapId(category),
          dishCount: dishes.filter(
            (dish) => dish.categoryId === category._id && dish.status !== 2
          ).length
        }))
    }

    case 'category.create': {
      await requireAdmin(fid, user._id)
      const name = str('name').trim()
      if (!name) fail('请填写分类名称')
      const categories = await getAll('categories', { familyId: fid })
      if (categories.some((item) => item.name === name)) fail('分类已存在')
      const maxSort = categories.reduce((max, item) => Math.max(max, item.sort || 0), 0)
      const data = {
        familyId: fid,
        name,
        icon: str('icon') || '🍽',
        sort: maxSort + 1
      }
      const res = await db.collection('categories').add({ data })
      return mapId({ _id: res._id, ...data, dishCount: 0 })
    }

    case 'category.update': {
      await requireAdmin(fid, user._id)
      const id = str('id')
      const category = await getById('categories', id)
      if (!category || category.familyId !== fid) fail('分类不存在')
      const data = {}
      const name = str('name').trim()
      if (name) {
        const categories = await getAll('categories', { familyId: fid })
        if (categories.some((item) => item.name === name && item._id !== id)) fail('分类已存在')
        data.name = name
      }
      const icon = str('icon').trim()
      if (icon) data.icon = icon
      if (Object.keys(data).length) {
        await db.collection('categories').doc(id).update({ data })
      }
      return mapId({ ...category, ...data })
    }

    case 'category.remove': {
      await requireAdmin(fid, user._id)
      const id = str('id')
      const category = await getById('categories', id)
      if (!category || category.familyId !== fid) fail('分类不存在')
      if (category.name === '未分类') fail('「未分类」不能删除')
      let fallback = await getOne('categories', { familyId: fid, name: '未分类' })
      if (!fallback) {
        const data = { familyId: fid, name: '未分类', icon: '📦', sort: 99 }
        const res = await db.collection('categories').add({ data })
        fallback = { _id: res._id, ...data }
      }
      const dishes = await getAll('dishes', { familyId: fid, categoryId: id })
      for (const dish of dishes) {
        await db.collection('dishes').doc(dish._id).update({ data: { categoryId: fallback._id } })
      }
      await db.collection('categories').doc(id).remove()
      return { ok: true, fallbackId: fallback._id }
    }

    case 'category.move': {
      await requireAdmin(fid, user._id)
      const id = str('id')
      const direction = str('direction')
      const list = (await getAll('categories', { familyId: fid })).sort((a, b) => a.sort - b.sort)
      const index = list.findIndex((item) => item._id === id)
      if (index === -1) fail('分类不存在')
      const targetIndex = direction === 'up' ? index - 1 : index + 1
      if (targetIndex < 0 || targetIndex >= list.length) return { ok: true }
      const current = list[index]
      const target = list[targetIndex]
      await db.collection('categories').doc(current._id).update({ data: { sort: target.sort } })
      await db.collection('categories').doc(target._id).update({ data: { sort: current.sort } })
      return { ok: true }
    }

    // ---------- 菜品 ----------
    case 'dish.list': {
      await requireMember(fid, user._id)
      const categoryId = str('categoryId')
      const keyword = str('keyword').trim()
      const mine = bool('mine')
      const conditions = { familyId: fid }
      if (mine) {
        conditions.creatorId = user._id
      } else {
        conditions.status = 1
        if (categoryId && categoryId !== '0') conditions.categoryId = categoryId
      }
      let list = await getAll('dishes', conditions)
      if (mine) {
        list = list.filter((dish) => dish.status !== 2)
      }
      if (keyword) {
        list = list.filter((dish) => dish.name.indexOf(keyword) !== -1)
      }
      list.sort((a, b) => String(b.createTime).localeCompare(String(a.createTime)))
      const categories = await categoryMap(fid)
      return { records: list.map((dish) => withCategory(dish, categories)), total: list.length }
    }

    case 'dish.detail': {
      await requireMember(fid, user._id)
      const dish = await getById('dishes', str('id'))
      if (!dish || dish.familyId !== fid || dish.status === 2) fail('菜品不存在或已删除')
      const categories = await categoryMap(fid)
      return withCategory(dish, categories)
    }

    case 'dish.save': {
      const member = await requireMember(fid, user._id)
      const id = str('id')
      const name = str('name').trim()
      if (!name) fail('请填写菜名')
      const categoryId = str('categoryId')
      const category = await getById('categories', categoryId)
      if (!category || category.familyId !== fid) fail('请选择分类')
      const ingredients = (Array.isArray(payload.ingredients) ? payload.ingredients : [])
        .map((row) => ({
          name: String((row && row.name) || '').trim(),
          amount: String((row && row.amount) || '').trim(),
          isSeasoning: Boolean(row && row.isSeasoning),
          optional: Boolean(row && row.optional)
        }))
        .filter((row) => row.name)
      if (!ingredients.length) fail('至少添加一个食材')
      const steps = (Array.isArray(payload.steps) ? payload.steps : [])
        .map((row) => ({ text: String((row && row.text) || '').trim() }))
        .filter((row) => row.text)
      const fields = {
        name,
        cover: str('cover'),
        categoryId,
        intro: str('intro').trim(),
        tags: Array.isArray(payload.tags)
          ? payload.tags.map((tag) => String(tag).trim()).filter(Boolean)
          : [],
        cookTime: num('cookTime') || 20,
        status: num('status') === 0 ? 0 : 1,
        ingredients,
        steps
      }
      if (id) {
        const target = await getById('dishes', id)
        if (!target || target.familyId !== fid || target.status === 2) fail('菜品不存在或已删除')
        if (target.creatorId !== user._id && member.role !== 'admin') fail('只能编辑自己上传的菜品')
        const data = { ...fields }
        if (!data.cover) data.cover = target.cover
        await db.collection('dishes').doc(id).update({ data })
        return { id }
      }
      const data = {
        ...fields,
        familyId: fid,
        creatorId: user._id,
        creatorName: member.nickname || user.nickname,
        createTime: nowFull()
      }
      const res = await db.collection('dishes').add({ data })
      return { id: res._id }
    }

    case 'dish.remove': {
      const member = await requireMember(fid, user._id)
      const dish = await getById('dishes', str('id'))
      if (!dish || dish.familyId !== fid || dish.status === 2) fail('菜品不存在')
      if (dish.creatorId !== user._id && member.role !== 'admin') fail('只能删除自己上传的菜品')
      await db.collection('dishes').doc(dish._id).update({ data: { status: 2 } })
      return { ok: true }
    }

    case 'ingredient.suggest': {
      await requireMember(fid, user._id)
      const keyword = str('keyword').trim()
      const dishes = await getAll('dishes', { familyId: fid })
      const pantry = await getAll('pantry_items', { familyId: fid })
      const result = []
      const push = (rawName, groupName) => {
        const name = String(rawName || '').trim()
        if (!name) return
        if (keyword && name.indexOf(keyword) === -1) return
        if (result.some((item) => item.name === name)) return
        result.push({ name, groupName: groupName || guessGroup(name) })
      }
      dishes.forEach((dish) => {
        if (dish.status === 2) return
        ;(dish.ingredients || []).forEach((ing) => push(ing.name))
      })
      pantry.forEach((item) => push(item.name, item.groupName))
      INGREDIENT_LIB.forEach(([name, groupName]) => push(name, groupName))
      return result.slice(0, 20)
    }

    // ---------- 食材库 ----------
    case 'pantry.list': {
      await requireMember(fid, user._id)
      const list = await getAll('pantry_items', { familyId: fid })
      return list
        .sort(
          (a, b) =>
            groupRank(a.groupName) - groupRank(b.groupName) ||
            String(b.createTime).localeCompare(String(a.createTime))
        )
        .map((item) => mapId(item))
    }

    case 'pantry.add': {
      await requireMember(fid, user._id)
      const name = str('name').trim()
      if (!name) fail('请输入食材名称')
      const exists = await getOne('pantry_items', { familyId: fid, name })
      if (exists) fail('食材库里已经有啦')
      const data = {
        familyId: fid,
        name,
        groupName: guessGroup(name),
        source: 'manual',
        createTime: nowFull()
      }
      const res = await db.collection('pantry_items').add({ data })
      return mapId({ _id: res._id, ...data })
    }

    case 'pantry.batchAdd': {
      await requireMember(fid, user._id)
      const names = Array.isArray(payload.names) ? payload.names : []
      const result = []
      for (const raw of names) {
        const name = String(raw).trim()
        if (!name) continue
        const exists = await getOne('pantry_items', { familyId: fid, name })
        if (exists) continue
        const data = {
          familyId: fid,
          name,
          groupName: guessGroup(name),
          source: 'manual',
          createTime: nowFull()
        }
        const res = await db.collection('pantry_items').add({ data })
        result.push(mapId({ _id: res._id, ...data }))
      }
      return result
    }

    case 'pantry.remove': {
      await requireMember(fid, user._id)
      const item = await getById('pantry_items', str('id'))
      if (!item || item.familyId !== fid) fail('食材不存在')
      await db.collection('pantry_items').doc(item._id).remove()
      return { ok: true }
    }

    // ---------- 点菜 ----------
    case 'order.today': {
      await requireMember(fid, user._id)
      const today = todayStr()
      const orders = (await getAll('orders', { familyId: fid, date: today }))
        .filter((order) => order.status !== 'cancelled')
        .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
      const map = {}
      const items = []
      orders.forEach((order) => {
        order.items.forEach((item) => {
          if (!map[item.dishId]) {
            map[item.dishId] = {
              dishId: item.dishId,
              dishName: item.dishName,
              cover: item.cover,
              eaterNames: [],
              orderIds: []
            }
            items.push(map[item.dishId])
          }
          const entry = map[item.dishId]
          if (!entry.eaterNames.includes(order.requesterName)) {
            entry.eaterNames.push(order.requesterName)
          }
          if (entry.orderIds.indexOf(order._id) === -1) entry.orderIds.push(order._id)
        })
      })
      const list = await getOne('shopping_lists', { familyId: fid, listDate: today })
      return {
        date: today,
        items: items.map((item) => ({ ...item, eaters: item.eaterNames.length })),
        orderIds: unique(orders.map((order) => order._id)),
        myDishIds: unique(
          orders
            .filter((order) => order.requesterId === user._id)
            .reduce((acc, order) => acc.concat(order.items.map((item) => item.dishId)), [])
        ),
        shoppingListId: list ? list._id : ''
      }
    }

    case 'order.create': {
      const member = await requireMember(fid, user._id)
      const dish = await getById('dishes', str('dishId'))
      if (!dish || dish.familyId !== fid || dish.status !== 1) fail('这道菜暂时点不了')
      const today = todayStr()
      const myOrders = await getAll('orders', { familyId: fid, date: today, requesterId: user._id })
      const duplicated = myOrders
        .filter((order) => order.status !== 'cancelled')
        .some((order) => order.items.some((item) => item.dishId === dish._id))
      if (duplicated) fail('今天已经点过这道菜了，换一道吧')
      const data = {
        familyId: fid,
        requesterId: user._id,
        requesterName: member.nickname || user.nickname,
        items: [{ dishId: dish._id, dishName: dish.name, cover: dish.cover || '' }],
        status: 'pending',
        note: str('note'),
        date: today,
        createdAt: nowFull()
      }
      const res = await db.collection('orders').add({ data })
      return { orderId: res._id }
    }

    case 'order.cancelDish': {
      await requireAdmin(fid, user._id)
      const dishId = str('dishId')
      const today = todayStr()
      const orders = await getAll('orders', { familyId: fid, date: today })
      for (const order of orders) {
        if (order.items.some((item) => item.dishId === dishId)) {
          await db.collection('orders').doc(order._id).update({ data: { status: 'cancelled' } })
        }
      }
      return { ok: true }
    }

    case 'order.list': {
      await requireMember(fid, user._id)
      const orders = (await getAll('orders', { familyId: fid }))
        .filter((order) => order.status !== 'cancelled')
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      const grouped = {}
      orders.forEach((order) => {
        const date = String(order.createdAt).slice(0, 10)
        if (!grouped[date]) grouped[date] = []
        grouped[date].push(order)
      })
      return Object.keys(grouped)
        .sort((a, b) => b.localeCompare(a))
        .map((date) => {
          const dayOrders = grouped[date]
          return {
            date,
            label: dateLabel(date),
            orders: dayOrders.map((order) => {
              const dishId = order.items[0] ? order.items[0].dishId : ''
              const eaterNames = unique(
                dayOrders
                  .filter((item) => item.items.some((row) => row.dishId === dishId))
                  .map((item) => item.requesterName)
              )
              return {
                ...mapId(order),
                eaters: eaterNames.length,
                eaterNames
              }
            })
          }
        })
    }

    case 'order.updateStatus': {
      const status = str('status')
      const order = await getById('orders', str('id'))
      if (!order || order.familyId !== fid) fail('点菜记录不存在')
      if (['pending', 'cooking', 'done', 'cancelled'].indexOf(status) === -1) fail('状态不合法')
      if (status !== 'cancelled') {
        const member = await requireMember(fid, user._id)
        if (order.requesterId !== user._id && member.role !== 'admin') {
          fail('没有权限修改该点菜状态')
        }
      }
      await db.collection('orders').doc(order._id).update({ data: { status } })
      return mapId({ ...order, status })
    }

    // ---------- 采购清单 ----------
    case 'shopping.generate': {
      await requireMember(fid, user._id)
      const orderIds = Array.isArray(payload.orderIds) ? payload.orderIds : []
      const allOrders = await getAll('orders', { familyId: fid })
      const orders = allOrders.filter(
        (order) => orderIds.indexOf(order._id) !== -1 && order.status !== 'cancelled'
      )
      if (!orders.length) fail('今天还没有点菜，先去点几道吧')
      const dishIds = unique(
        orders.reduce((acc, order) => acc.concat(order.items.map((item) => item.dishId)), [])
      )
      const dishes = []
      for (const dishId of dishIds) {
        const dish = await getById('dishes', dishId)
        if (dish && dish.familyId === fid) dishes.push(dish)
      }
      const nameMap = {}
      dishes.forEach((dish) => {
        ;(dish.ingredients || []).forEach((ing) => {
          if (ing.isSeasoning || ing.optional) return
          const name = String(ing.name).trim()
          if (!name) return
          if (!nameMap[name]) nameMap[name] = { groupName: guessGroup(name), fromDishes: [] }
          if (nameMap[name].fromDishes.indexOf(dish.name) === -1) {
            nameMap[name].fromDishes.push(dish.name)
          }
        })
      })
      if (!Object.keys(nameMap).length) fail('这些菜不需要额外采购食材')

      const today = todayStr()
      let list = await getOne('shopping_lists', { familyId: fid, listDate: today })
      let created = false
      if (!list) {
        const data = {
          familyId: fid,
          listDate: today,
          orderIds: unique(orderIds),
          items: [],
          createTime: nowFull()
        }
        const res = await db.collection('shopping_lists').add({ data })
        list = { _id: res._id, ...data }
        created = true
      } else {
        list.orderIds = unique((list.orderIds || []).concat(orderIds))
      }

      const pantry = await getAll('pantry_items', { familyId: fid })
      const items = list.items || []
      Object.keys(nameMap).forEach((name) => {
        const exists = items.find((item) => item.name === name)
        if (exists) {
          exists.fromDishes = nameMap[name].fromDishes
          return
        }
        const hasInPantry = pantry.some((item) => item.name === name)
        items.push({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          listId: list._id,
          name,
          groupName: nameMap[name].groupName,
          hasInPantry,
          checked: hasInPantry,
          fromDishes: nameMap[name].fromDishes
        })
      })
      await db.collection('shopping_lists').doc(list._id).update({
        data: { items, orderIds: list.orderIds }
      })
      return { id: list._id, created }
    }

    case 'shopping.get': {
      await requireMember(fid, user._id)
      const id = str('id')
      let list = null
      if (id) {
        list = await getById('shopping_lists', id)
        if (list && list.familyId !== fid) list = null
      } else {
        list = await getOne('shopping_lists', { familyId: fid, listDate: str('date') || todayStr() })
      }
      return { list: mapId(list), progress: buildProgress(list) }
    }

    case 'shopping.toggle': {
      await requireMember(fid, user._id)
      const list = await getById('shopping_lists', str('listId'))
      if (!list || list.familyId !== fid) fail('采购清单不存在')
      const items = list.items || []
      const item = items.find((row) => row.id === str('itemId'))
      if (!item) fail('采购项不存在')
      item.checked = bool('checked')
      if (item.checked) {
        await addPantryFromShopping(fid, item)
        item.hasInPantry = true
      } else {
        const entries = await getAll('pantry_items', {
          familyId: fid,
          source: 'shopping',
          sourceItemId: item.id
        })
        for (const entry of entries) {
          await db.collection('pantry_items').doc(entry._id).remove()
        }
      }
      await db.collection('shopping_lists').doc(list._id).update({ data: { items } })
      return { item, progress: buildProgress({ items }) }
    }

    case 'shopping.checkAll': {
      await requireMember(fid, user._id)
      const list = await getById('shopping_lists', str('listId'))
      if (!list || list.familyId !== fid) fail('采购清单不存在')
      const items = list.items || []
      for (const item of items) {
        if (!item.checked) {
          item.checked = true
          item.hasInPantry = true
          await addPantryFromShopping(fid, item)
        }
      }
      await db.collection('shopping_lists').doc(list._id).update({ data: { items } })
      return { progress: buildProgress({ items }) }
    }

    // ---------- 统计 ----------
    case 'stats.get': {
      await requireMember(fid, user._id)
      const family = await getById('families', fid)
      const dishes = await getAll('dishes', { familyId: fid })
      const members = await getAll('members', { familyId: fid })
      const categories = await getAll('categories', { familyId: fid })
      const pantry = await getAll('pantry_items', { familyId: fid })
      const orders = await getAll('orders', { familyId: fid })
      const lists = await getAll('shopping_lists', { familyId: fid })
      const today = todayStr()
      return {
        dishCount: dishes.filter((dish) => dish.status === 1).length,
        myDishCount: dishes.filter(
          (dish) => dish.creatorId === user._id && dish.status !== 2
        ).length,
        memberCount: members.length,
        categoryCount: categories.length,
        pantryCount: pantry.length,
        todayOrderCount: orders.filter(
          (order) => order.status !== 'cancelled' && order.date === today
        ).length,
        shoppingListCount: lists.length,
        familyDays: family ? daysSince(family.createTime) : 1
      }
    }

    default:
      return fail(`未知操作：${action}`)
  }
}

exports.main = async (event = {}) => {
  try {
    const context = cloud.getWXContext()
    await ensureCollections()
    const user = await ensureUser(context.OPENID)
    const data = await route({
      action: event.action || '',
      payload: event.payload || {},
      familyId: event.familyId || '',
      user
    })
    return ok(data)
  } catch (error) {
    if (error instanceof ApiError) {
      return { code: 1, message: error.message, data: null }
    }
    const raw = String((error && (error.errMsg || error.message)) || '')
    if ((error && error.errCode === -502005) || raw.indexOf('collection not exists') !== -1) {
      return { code: 1, message: '数据库集合还没准备好，请稍后再试', data: null }
    }
    console.error('[api] unexpected error', error)
    return { code: 1, message: '服务开小差了，请稍后重试', data: null }
  }
}
