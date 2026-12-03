import dayjs from 'dayjs'
import Taro from '@tarojs/taro'
import type {
  Category,
  Dish,
  Family,
  IngredientEntry,
  Member,
  Order,
  PantryItem,
  ShoppingList,
  User
} from '@/types'
import { guessGroup } from '@/utils/format'

const DB_KEY = 'fm_mock_db_v3'
const DB_VERSION = 3

export interface MockDB {
  version: number
  user: User
  families: Family[]
  members: Member[]
  categories: Category[]
  dishes: Dish[]
  pantry: PantryItem[]
  orders: Order[]
  shoppingLists: ShoppingList[]
  ingredients: IngredientEntry[]
  notes: Record<string, string>
}

let cache: MockDB | null = null
let seq = 100

export function nextId(prefix: string): string {
  seq += 1
  return `${prefix}${dayjs().valueOf().toString(36)}${seq.toString(36)}`
}

function at(daysAgo: number, time: string): string {
  return dayjs().subtract(daysAgo, 'day').format('YYYY-MM-DD') + ' ' + time
}

function cover(id: number): string {
  return `https://picsum.photos/id/${id}/400/400`
}

interface DishSeed {
  id: string
  name: string
  coverId: number
  categoryId: string
  intro: string
  tags: string[]
  cookTime: number
  status?: 0 | 1
  creatorId?: string
  creatorName?: string
  ingredients: [string, string, boolean?][]
  steps: string[]
}

const DISH_SEEDS: DishSeed[] = [
  {
    id: 'd1',
    name: '可乐鸡翅',
    coverId: 292,
    categoryId: 'c1',
    intro: '翅中煎到微焦，再倒可乐小火收汁，甜咸挂汁，孩子能多吃一碗饭。',
    tags: ['孩子爱吃', '快手菜'],
    cookTime: 35,
    ingredients: [
      ['鸡中翅', '10 只'],
      ['可乐', '1 罐'],
      ['生抽', '1 勺', true],
      ['老抽', '半勺', true],
      ['姜片', '3 片', true],
      ['料酒', '1 勺', true]
    ],
    steps: [
      '鸡翅洗净，两面各划两刀，冷水下锅加姜片料酒焯 2 分钟，捞出擦干。',
      '锅里薄薄一层油，鸡翅皮朝下小火煎到两面金黄。',
      '倒入可乐没过鸡翅，加生抽、老抽和姜片，大火烧开转小火焖 15 分钟。',
      '开盖转大火收汁，汤汁浓稠裹住鸡翅即可出锅。'
    ]
  },
  {
    id: 'd2',
    name: '红烧肉',
    coverId: 312,
    categoryId: 'c1',
    intro: '五花肉先煸出油，再用冰糖炒出琥珀色，酥而不烂，一锅端上桌。',
    tags: ['硬菜', '周末菜单'],
    cookTime: 60,
    ingredients: [
      ['五花肉', '500g'],
      ['冰糖', '20g', true],
      ['生抽', '2 勺', true],
      ['老抽', '1 勺', true],
      ['姜片', '4 片', true],
      ['八角', '2 颗', true]
    ],
    steps: [
      '五花肉切 3cm 方块，冷水下锅焯水，捞出沥干。',
      '锅中少油，下五花肉小火煸至微黄出油，盛出备用。',
      '余油下冰糖小火炒糖色，倒回五花肉翻匀上色。',
      '加热水没过肉，放生抽、老抽、姜片、八角，小火炖 45 分钟后大火收汁。'
    ]
  },
  {
    id: 'd3',
    name: '糖醋排骨',
    coverId: 401,
    categoryId: 'c1',
    intro: '酸甜比例刚好的糖醋汁，排骨外层挂亮，冷吃热吃都香。',
    tags: ['孩子爱吃', '硬菜'],
    cookTime: 45,
    ingredients: [
      ['肋排', '500g'],
      ['冰糖', '25g', true],
      ['香醋', '2 勺', true],
      ['生抽', '1 勺', true],
      ['白芝麻', '少许', true, true]
    ],
    steps: [
      '排骨冷水下锅焯水，捞出洗净沥干。',
      '小火炒糖色，下排骨翻匀上色，加热水没过。',
      '加生抽、香醋，小火焖 25 分钟。',
      '大火收汁至浓稠，撒白芝麻出锅。'
    ]
  },
  {
    id: 'd4',
    name: '蒜蓉西兰花',
    coverId: 431,
    categoryId: 'c2',
    intro: '水开后 30 秒断生，蒜香扑鼻，颜色翠绿不发黄。',
    tags: ['快手菜', '清淡'],
    cookTime: 10,
    ingredients: [
      ['西兰花', '1 颗'],
      ['大蒜', '4 瓣'],
      ['盐', '少许', true],
      ['食用油', '适量', true]
    ],
    steps: [
      '西兰花切小朵，淡盐水泡 5 分钟后洗净。',
      '沸水加少许盐和油，下西兰花焯 30 秒捞出。',
      '热油爆香蒜末，倒入西兰花快速翻炒，加盐调味即可。'
    ]
  },
  {
    id: 'd5',
    name: '番茄炒蛋',
    coverId: 1080,
    categoryId: 'c2',
    intro: '番茄炒出沙，鸡蛋嫩嫩的，酸甜下饭，家常第一名。',
    tags: ['孩子爱吃', '下饭'],
    cookTime: 15,
    ingredients: [
      ['番茄', '2 个'],
      ['鸡蛋', '3 个'],
      ['小葱', '1 根'],
      ['盐', '少许', true],
      ['白糖', '少许', true]
    ],
    steps: [
      '番茄切块，鸡蛋加少许盐打散，小葱切花。',
      '热油倒蛋液，刚凝固就盛出。',
      '余油下番茄炒到出沙，加盐和一点糖。',
      '倒回鸡蛋翻炒均匀，撒葱花出锅。'
    ]
  },
  {
    id: 'd6',
    name: '清炒时蔬',
    coverId: 570,
    categoryId: 'c2',
    intro: '当季青菜最鲜，大火快炒锁住水分，清爽解腻。',
    tags: ['快手菜'],
    cookTime: 12,
    ingredients: [
      ['时令青菜', '400g'],
      ['蒜末', '2 瓣', true],
      ['盐', '少许', true]
    ],
    steps: ['青菜洗净沥干，蒜切末。', '大火热锅冷油，爆香蒜末。', '下青菜大火翻炒 1 分钟，加盐调味出锅。']
  },
  {
    id: 'd7',
    name: '番茄鸡蛋汤',
    coverId: 580,
    categoryId: 'c3',
    intro: '酸甜暖胃的一碗汤，十分钟就能端上桌。',
    tags: ['清淡', '快手菜'],
    cookTime: 15,
    ingredients: [
      ['番茄', '1 个'],
      ['鸡蛋', '1 个'],
      ['小葱', '1 根'],
      ['盐', '少许', true],
      ['香油', '几滴', true]
    ],
    steps: ['番茄切小块，鸡蛋打散。', '少油炒番茄出汁，加热水煮开。', '淋入蛋液成蛋花，加盐、香油和葱花。']
  },
  {
    id: 'd8',
    name: '紫菜蛋花汤',
    coverId: 835,
    categoryId: 'c3',
    intro: '紫菜配蛋花，清清爽爽，配油腻硬菜刚好。',
    tags: ['快手菜', '清淡'],
    cookTime: 10,
    ingredients: [
      ['紫菜', '1 小把'],
      ['鸡蛋', '1 个'],
      ['小葱', '1 根', true],
      ['盐', '少许', true],
      ['香油', '几滴', true]
    ],
    steps: ['紫菜撕小片放碗里，鸡蛋打散。', '水烧开淋蛋液成蛋花。', '冲入紫菜碗中，加盐、香油、葱花。']
  },
  {
    id: 'd9',
    name: '蛋炒饭',
    coverId: 625,
    categoryId: 'c4',
    intro: '隔夜饭粒粒分明，火腿丁和蛋香混在一起，加班夜宵首选。',
    tags: ['快手菜', '下饭'],
    cookTime: 15,
    ingredients: [
      ['隔夜米饭', '1 碗'],
      ['鸡蛋', '2 个'],
      ['火腿肠', '1 根'],
      ['小葱', '1 根', true],
      ['盐', '少许', true]
    ],
    steps: ['火腿切丁，鸡蛋打散。', '热油炒散鸡蛋，下火腿丁翻香。', '倒入米饭炒散，加盐调味，撒葱花出锅。']
  },
  {
    id: 'd10',
    name: '番茄鸡蛋面',
    coverId: 570,
    categoryId: 'c4',
    intro: '汤头靠番茄本味，面条吸饱汤汁，一碗解决一顿午饭。',
    tags: ['快手菜'],
    cookTime: 20,
    ingredients: [
      ['面条', '200g'],
      ['番茄', '1 个'],
      ['鸡蛋', '1 个'],
      ['小葱', '1 根', true],
      ['盐', '少许', true]
    ],
    steps: ['番茄切块炒出汁，加水煮开。', '下面条煮至八分熟。', '淋蛋液，加盐调味，撒葱花。']
  },
  {
    id: 'd11',
    name: '凉拌黄瓜',
    coverId: 580,
    categoryId: 'c5',
    intro: '拍碎更入味，冰镇五分钟，夏天配饭最舒服。',
    tags: ['快手菜', '清淡'],
    cookTime: 8,
    ingredients: [
      ['黄瓜', '1 根'],
      ['大蒜', '2 瓣'],
      ['香醋', '1 勺', true],
      ['生抽', '1 勺', true],
      ['香油', '几滴', true]
    ],
    steps: ['黄瓜拍裂切段，撒盐腌 5 分钟倒掉水。', '蒜切末，加醋、生抽、香油调汁。', '浇在黄瓜上拌匀，冷藏片刻更爽口。']
  },
  {
    id: 'd12',
    name: '小米粥',
    coverId: 326,
    categoryId: 'c6',
    intro: '米油浓稠，配一碟小菜，肠胃舒服的早晨。',
    tags: ['清淡', '早餐'],
    cookTime: 30,
    ingredients: [
      ['小米', '80g'],
      ['红枣', '4 颗', false, true]
    ],
    steps: ['小米淘洗两遍，红枣去核。', '水开放小米和红枣，小火煮 25 分钟。', '关火焖 5 分钟，粥更稠。']
  },
  {
    id: 'd13',
    name: '香菇滑鸡',
    coverId: 1080,
    categoryId: 'c1',
    intro: '还在整理步骤，先把食材记下来。',
    tags: ['硬菜'],
    cookTime: 40,
    status: 0,
    ingredients: [
      ['鸡腿肉', '2 只'],
      ['香菇', '6 朵'],
      ['生抽', '1 勺', true],
      ['蚝油', '1 勺', true]
    ],
    steps: ['鸡腿切块，用生抽和蚝油腌 15 分钟。', '香菇切片铺底，放上鸡块蒸 20 分钟。']
  }
]

function seed(): MockDB {
  const families: Family[] = [
    {
      id: 'f1',
      name: '林家厨房',
      avatar: '饭',
      inviteCode: 'LK7M2P',
      ownerId: 'u1',
      createTime: at(126, '10:00')
    }
  ]

  const members: Member[] = [
    { id: 'm1', familyId: 'f1', userId: 'u1', nickname: '林小满', avatar: '满', role: 'admin', joinedAt: at(126, '10:00') },
    { id: 'm2', familyId: 'f1', userId: 'u2', nickname: '爸爸', avatar: '爸', role: 'member', joinedAt: at(120, '12:30') },
    { id: 'm3', familyId: 'f1', userId: 'u3', nickname: '妈妈', avatar: '妈', role: 'admin', joinedAt: at(119, '09:15') },
    { id: 'm4', familyId: 'f1', userId: 'u4', nickname: '弟弟', avatar: '弟', role: 'member', joinedAt: at(90, '18:40') }
  ]

  const categoryNames: [string, string][] = [
    ['荤菜', '🍖'],
    ['素菜', '🥬'],
    ['汤羹', '🍲'],
    ['主食', '🍚'],
    ['凉菜', '🥗'],
    ['早餐', '🥣'],
    ['未分类', '📦']
  ]
  const categories: Category[] = categoryNames.map((item, index) => ({
    id: `c${index + 1}`,
    familyId: 'f1',
    name: item[0],
    icon: item[1],
    sort: index + 1
  }))

  const dishes: Dish[] = DISH_SEEDS.map((seedItem) => ({
    id: seedItem.id,
    familyId: 'f1',
    name: seedItem.name,
    cover: cover(seedItem.coverId),
    categoryId: seedItem.categoryId,
    intro: seedItem.intro,
    tags: seedItem.tags,
    cookTime: seedItem.cookTime,
    status: seedItem.status === 0 ? 0 : 1,
    creatorId: seedItem.creatorId || 'u1',
    creatorName: seedItem.creatorName || '林小满',
    createTime: at(20, '11:20'),
    ingredients: seedItem.ingredients.map((row) => ({
      name: row[0],
      amount: row[1],
      isSeasoning: Boolean(row[2]),
      optional: Boolean(row[3])
    })),
    steps: seedItem.steps.map((text) => ({ text }))
  }))

  const pantryRows: [string, string][] = [
    ['鸡蛋', '蛋奶'],
    ['大米', '粮油'],
    ['面条', '粮油'],
    ['生抽', '调味'],
    ['老抽', '调味'],
    ['冷冻水饺', '主食'],
    ['土豆', '蔬菜'],
    ['洋葱', '蔬菜']
  ]
  const pantry: PantryItem[] = pantryRows.map((row, index) => ({
    id: `p${index + 1}`,
    familyId: 'f1',
    name: row[0],
    groupName: row[1],
    source: 'manual',
    createTime: at(10, '19:00')
  }))

  const orders: Order[] = [
    {
      id: 'o1',
      familyId: 'f1',
      requesterId: 'u2',
      requesterName: '爸爸',
      items: [{ dishId: 'd1', dishName: '可乐鸡翅', cover: cover(292) }],
      status: 'cooking',
      note: '',
      createdAt: at(0, '18:20')
    },
    {
      id: 'o2',
      familyId: 'f1',
      requesterId: 'u4',
      requesterName: '弟弟',
      items: [{ dishId: 'd1', dishName: '可乐鸡翅', cover: cover(292) }],
      status: 'pending',
      note: '',
      createdAt: at(0, '18:22')
    },
    {
      id: 'o3',
      familyId: 'f1',
      requesterId: 'u3',
      requesterName: '妈妈',
      items: [{ dishId: 'd4', dishName: '蒜蓉西兰花', cover: cover(431) }],
      status: 'pending',
      note: '',
      createdAt: at(0, '18:25')
    },
    {
      id: 'o4',
      familyId: 'f1',
      requesterId: 'u1',
      requesterName: '林小满',
      items: [{ dishId: 'd5', dishName: '番茄炒蛋', cover: cover(1080) }],
      status: 'pending',
      note: '',
      createdAt: at(0, '18:30')
    },
    {
      id: 'o5',
      familyId: 'f1',
      requesterId: 'u3',
      requesterName: '妈妈',
      items: [{ dishId: 'd5', dishName: '番茄炒蛋', cover: cover(1080) }],
      status: 'pending',
      note: '',
      createdAt: at(0, '18:31')
    },
    {
      id: 'o6',
      familyId: 'f1',
      requesterId: 'u4',
      requesterName: '弟弟',
      items: [{ dishId: 'd5', dishName: '番茄炒蛋', cover: cover(1080) }],
      status: 'pending',
      note: '',
      createdAt: at(0, '18:32')
    },
    {
      id: 'o7',
      familyId: 'f1',
      requesterId: 'u2',
      requesterName: '爸爸',
      items: [
        { dishId: 'd2', dishName: '红烧肉', cover: cover(312) },
        { dishId: 'd11', dishName: '凉拌黄瓜', cover: cover(580) }
      ],
      status: 'done',
      note: '少放点糖',
      createdAt: at(1, '19:05')
    },
    {
      id: 'o8',
      familyId: 'f1',
      requesterId: 'u3',
      requesterName: '妈妈',
      items: [
        { dishId: 'd6', dishName: '清炒时蔬', cover: cover(570) },
        { dishId: 'd7', dishName: '番茄鸡蛋汤', cover: cover(580) }
      ],
      status: 'done',
      note: '',
      createdAt: at(1, '19:06')
    },
    {
      id: 'o9',
      familyId: 'f1',
      requesterId: 'u1',
      requesterName: '林小满',
      items: [{ dishId: 'd9', dishName: '蛋炒饭', cover: cover(625) }],
      status: 'done',
      note: '',
      createdAt: at(1, '19:10')
    }
  ]

  const ingredientNames: string[] = []
  dishes.forEach((dish) => {
    dish.ingredients.forEach((ing) => {
      if (!ingredientNames.includes(ing.name)) ingredientNames.push(ing.name)
    })
  })
  ;['牛奶', '面粉', '豆腐', '青椒', '胡萝卜', '香菇', '排骨', '牛肉', '虾仁'].forEach((name) => {
    if (!ingredientNames.includes(name)) ingredientNames.push(name)
  })
  const ingredients: IngredientEntry[] = ingredientNames.map((name, index) => ({
    id: `i${index + 1}`,
    familyId: 'f1',
    name,
    groupName: guessGroup(name),
    isSeasoning: false
  }))

  const user: User = {
    id: 'u1',
    nickname: '林小满',
    avatar: '满',
    createTime: at(126, '09:50')
  }

  return {
    version: DB_VERSION,
    user,
    families,
    members,
    categories,
    dishes,
    pantry,
    orders,
    shoppingLists: [],
    ingredients,
    notes: {}
  }
}

export function getDB(): MockDB {
  if (cache) return cache
  try {
    const saved = Taro.getStorageSync(DB_KEY) as MockDB | ''
    if (saved && saved.version === DB_VERSION) {
      cache = saved
      return cache
    }
  } catch (e) {
    // ignore read failure
  }
  cache = seed()
  saveDB()
  return cache
}

export function saveDB() {
  if (!cache) return
  try {
    Taro.setStorageSync(DB_KEY, cache)
  } catch (e) {
    // ignore write failure
  }
}

export function resetDB() {
  cache = seed()
  saveDB()
}

export function currentUser(): User {
  const stored = Taro.getStorageSync('fm_user') as User | ''
  if (stored && stored.id) return stored
  return getDB().user
}

export function currentFamilyId(): string {
  const stored = Taro.getStorageSync('fm_family_id') as string
  if (stored) return stored
  const db = getDB()
  if (db.families.length) return db.families[0].id
  return 'f1'
}

export function currentMember(familyId?: string): Member | null {
  const db = getDB()
  const user = currentUser()
  const fid = familyId || currentFamilyId()
  return db.members.find((m) => m.userId === user.id && m.familyId === fid) || null
}

export function isAdmin(familyId?: string): boolean {
  const member = currentMember(familyId)
  return Boolean(member && member.role === 'admin')
}
