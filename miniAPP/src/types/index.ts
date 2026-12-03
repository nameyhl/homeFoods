export type Role = 'admin' | 'member'

export type OrderStatus = 'pending' | 'cooking' | 'done' | 'cancelled'

export type DishStatus = 0 | 1 | 2

export interface User {
  id: string
  nickname: string
  avatar: string
  createTime: string
}

export interface Family {
  id: string
  name: string
  avatar: string
  inviteCode: string
  ownerId: string
  createTime: string
}

export interface FamilyBrief {
  id: string
  name: string
  avatar: string
}

export interface Member {
  id: string
  familyId: string
  userId: string
  nickname: string
  avatar: string
  role: Role
  joinedAt: string
}

export interface Category {
  id: string
  familyId: string
  name: string
  icon: string
  sort: number
  dishCount?: number
}

export interface DishIngredient {
  name: string
  amount: string
  isSeasoning: boolean
  optional: boolean
}

export interface DishStep {
  text: string
}

export interface Dish {
  id: string
  familyId: string
  name: string
  cover: string
  categoryId: string
  categoryName?: string
  intro: string
  tags: string[]
  cookTime: number
  status: DishStatus
  creatorId: string
  creatorName: string
  createTime: string
  ingredients: DishIngredient[]
  steps: DishStep[]
}

export interface DishListResult {
  records: Dish[]
  total: number
}

export interface IngredientEntry {
  id: string
  familyId: string
  name: string
  groupName: string
  isSeasoning: boolean
}

export interface PantryItem {
  id: string
  familyId: string
  name: string
  groupName: string
  source: 'manual' | 'shopping'
  sourceItemId?: string
  createTime: string
}

export interface OrderItem {
  dishId: string
  dishName: string
  cover: string
}

export interface Order {
  id: string
  familyId: string
  requesterId: string
  requesterName: string
  items: OrderItem[]
  status: OrderStatus
  note: string
  createdAt: string
}

export interface OrderView extends Order {
  eaters: number
  eaterNames: string[]
}

export interface OrderGroup {
  date: string
  label: string
  orders: OrderView[]
}

export interface TodayMenuItem {
  dishId: string
  dishName: string
  cover: string
  eaters: number
  eaterNames: string[]
  orderIds: string[]
}

export interface TodayMenu {
  date: string
  items: TodayMenuItem[]
  orderIds: string[]
  myDishIds: string[]
  shoppingListId: string
}

export interface ShoppingItem {
  id: string
  listId: string
  name: string
  groupName: string
  hasInPantry: boolean
  checked: boolean
  fromDishes: string[]
}

export interface ShoppingList {
  id: string
  familyId: string
  listDate: string
  orderIds: string[]
  items: ShoppingItem[]
  createTime: string
}

export interface ShoppingProgress {
  total: number
  checked: number
}

export interface Stats {
  dishCount: number
  myDishCount: number
  memberCount: number
  categoryCount: number
  pantryCount: number
  todayOrderCount: number
  shoppingListCount: number
  familyDays: number
}

export interface LoginResult {
  user: User
  families: FamilyBrief[]
  familyId: string
}
