import Taro from '@tarojs/taro'

const isWeapp = process.env.TARO_ENV === 'weapp'

interface CloudResult<T> {
  code: number
  message: string
  data: T
}

export async function callFunction<T = unknown>(
  name: string,
  data?: Record<string, unknown>
): Promise<T> {
  if (!isWeapp) {
    const mockModule = (await import(`../data/${name}`)) as {
      default: (payload?: Record<string, unknown>) => unknown
    }
    return mockModule.default(data) as T
  }
  const res = await Taro.cloud.callFunction({ name, data })
  const result = res.result as CloudResult<T>
  if (!result || result.code !== 0) {
    console.error(`[Cloud] ${name} failed:`, result && result.message)
    throw new Error((result && result.message) || '请求失败')
  }
  return result.data
}
