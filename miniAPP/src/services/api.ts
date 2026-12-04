import { callFunction } from './cloud'
import { getStoredFamilyId } from '@/store/user'
import type {
  Category,
  Dish,
  DishListResult,
  Family,
  FamilyBrief,
  LoginResult,
  Member,
  Order,
  OrderGroup,
  OrderStatus,
  PantryItem,
  Role,
  ShoppingItem,
  ShoppingList,
  ShoppingProgress,
  Stats,
  TodayMenu,
  User
} from '@/types'

async function call<T>(action: string, payload?: Record<string, unknown>): Promise<T> {
  return callFunction<T>('api', {
    action,
    payload: payload || {},
    familyId: getStoredFamilyId()
  })
}

export interface DishPayload {
  id?: string
  name: string
  cover: string
  categoryId: string
  intro: string
  tags: string[]
  cookTime: number
  status: 0 | 1
  ingredients: Dish['ingredients']
  steps: Dish['steps']
}

export const api = {
  // 登录 / 用户
  login: () => call<LoginResult>('auth.login'),
  updateProfile: (payload: { nickname: string; avatar: string }) =>
    call<User>('auth.updateProfile', payload),

  // 家庭
  getFamily: () =>
    call<{ family: Family; members: Member[]; myRole: Role; dishCount: number }>('family.get'),
  listFamilies: () => call<FamilyBrief[]>('family.list'),
  createFamily: (payload: { name: string; avatar: string }) =>
    call<{ family: Family; families: FamilyBrief[] }>('family.create', payload),
  joinFamily: (inviteCode: string) =>
    call<{ family: Family; families: FamilyBrief[] }>('family.join', { inviteCode }),
  updateFamily: (payload: { name?: string; avatar?: string }) =>
    call<Family>('family.update', payload),
  resetInviteCode: () => call<Family>('family.resetInviteCode'),
  getInviteLink: () =>
    call<{ inviteCode: string; familyName: string; url: string }>('family.invite'),
  removeMember: (memberId: string) => call<{ ok: boolean }>('family.removeMember', { memberId }),
  leaveFamily: () => call<{ families: FamilyBrief[] }>('family.leave'),
  switchFamily: (familyId: string) => call<{ familyId: string }>('family.switch', { familyId }),

  // 分类
  listCategories: () => call<Category[]>('category.list'),
  createCategory: (payload: { name: string; icon?: string }) =>
    call<Category>('category.create', payload),
  updateCategory: (payload: { id: string; name?: string; icon?: string }) =>
    call<Category>('category.update', payload),
  removeCategory: (id: string) => call<{ ok: boolean }>('category.remove', { id }),
  moveCategory: (id: string, direction: 'up' | 'down') =>
    call<{ ok: boolean }>('category.move', { id, direction }),

  // 菜品
  listDishes: (payload: { categoryId?: string; keyword?: string; mine?: boolean } = {}) =>
    call<DishListResult>('dish.list', payload),
  getDish: (id: string) => call<Dish>('dish.detail', { id }),
  saveDish: (payload: DishPayload) => call<{ id: string }>('dish.save', { ...payload }),
  removeDish: (id: string) => call<{ ok: boolean }>('dish.remove', { id }),
  suggestIngredients: (keyword: string) =>
    call<{ name: string; groupName: string }[]>('ingredient.suggest', { keyword }),

  // 食材库
  listPantry: () => call<PantryItem[]>('pantry.list'),
  addPantry: (name: string) => call<PantryItem>('pantry.add', { name }),
  batchAddPantry: (names: string[]) => call<PantryItem[]>('pantry.batchAdd', { names }),
  removePantry: (id: string) => call<{ ok: boolean }>('pantry.remove', { id }),

  // 点菜
  getTodayMenu: () => call<TodayMenu>('order.today'),
  createOrder: (dishId: string, note?: string) =>
    call<{ orderId: string }>('order.create', { dishId, note: note || '' }),
  cancelDish: (dishId: string) => call<{ ok: boolean }>('order.cancelDish', { dishId }),
  listOrders: () => call<OrderGroup[]>('order.list'),
  updateOrderStatus: (id: string, status: OrderStatus) =>
    call<Order>('order.updateStatus', { id, status }),

  // 采购清单
  generateShoppingList: (orderIds: string[]) =>
    call<{ id: string; created: boolean }>('shopping.generate', { orderIds }),
  getShoppingList: (payload: { id?: string; date?: string } = {}) =>
    call<{ list: ShoppingList | null; progress: ShoppingProgress }>('shopping.get', payload),
  toggleShoppingItem: (listId: string, itemId: string, checked: boolean) =>
    call<{ item: ShoppingItem; progress: ShoppingProgress }>('shopping.toggle', {
      listId,
      itemId,
      checked
    }),
  checkAllShopping: (listId: string) =>
    call<{ progress: ShoppingProgress }>('shopping.checkAll', { listId }),

  // 统计
  getStats: () => call<Stats>('stats.get')
}
