import dayjs from 'dayjs'

export const GROUPS = ['蔬菜', '肉禽', '蛋奶', '粮油', '调味', '主食', '其他']

export const STATUS_TEXT: Record<string, string> = {
  pending: '待做',
  cooking: '做饭中',
  done: '已做完',
  cancelled: '已取消'
}

export function todayStr(): string {
  return dayjs().format('YYYY-MM-DD')
}

export function nowTime(): string {
  return dayjs().format('MM-DD HH:mm')
}

export function formatDate(date: string): string {
  return dayjs(date).format('YYYY-MM-DD')
}

export function formatMonthDay(date: string): string {
  return dayjs(date).format('M 月 D 日')
}

export function dateLabel(date: string): string {
  const d = dayjs(date)
  if (d.isSame(dayjs(), 'day')) return '今天'
  if (d.isSame(dayjs().subtract(1, 'day'), 'day')) return '昨天'
  if (d.isSame(dayjs(), 'year')) return d.format('M 月 D 日')
  return d.format('YYYY 年 M 月 D 日')
}

export function timeText(iso: string): string {
  return dayjs(iso).format('HH:mm')
}

export function daysSince(iso: string): number {
  return Math.max(1, dayjs().diff(dayjs(iso), 'day') + 1)
}

export function avatarText(name: string): string {
  return (name || '?').trim().slice(0, 1)
}

const GROUP_RULES: [RegExp, string][] = [
  [/鸡|鸭|猪|牛|羊|肉|排骨|翅|鱼|虾|蟹|培根|火腿|腊肉/, '肉禽'],
  [/蛋|奶|芝士|黄油|酸奶/, '蛋奶'],
  [/米|面|油|粉丝|淀粉/, '粮油'],
  [/盐|糖|生抽|老抽|料酒|醋|酱|蚝油|姜|蒜|葱段|花椒|八角|胡椒|孜然|辣椒粉|香油|味精|鸡精/, '调味'],
  [/水饺|馒头|面包|汤圆|年糕/, '主食'],
  [/菜|番茄|土豆|洋葱|黄瓜|葱|蒜|姜|菇|萝卜|茄子|豆|瓜|椒|藕|笋|玉米|山药/, '蔬菜']
]

export function guessGroup(name: string): string {
  for (const [reg, group] of GROUP_RULES) {
    if (reg.test(name)) return group
  }
  return '其他'
}

export function groupRank(group: string): number {
  const idx = GROUPS.indexOf(group)
  return idx === -1 ? GROUPS.length : idx
}

export function unique<T>(list: T[]): T[] {
  return Array.from(new Set(list))
}

export function percent(done: number, total: number): number {
  if (!total) return 0
  return Math.min(100, Math.round((done / total) * 100))
}

export function isToday(iso: string): boolean {
  return dayjs(iso).isSame(dayjs(), 'day')
}
