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

// 图片先用云存储托管，数据库里只存 fileID；非微信环境保持本地路径
export async function uploadImage(tempPath: string, folder = 'dish'): Promise<string> {
  if (!isWeapp || !Taro.cloud || typeof Taro.cloud.uploadFile !== 'function') return tempPath
  const matched = /\.([a-zA-Z0-9]+)$/.exec(tempPath)
  const ext = matched ? matched[1] : 'jpg'
  const cloudPath = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`
  const res = await Taro.cloud.uploadFile({ cloudPath, filePath: tempPath })
  return res.fileID
}
