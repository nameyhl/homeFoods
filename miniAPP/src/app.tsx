import React, { useEffect } from 'react'
import Taro, { useDidShow, useDidHide } from '@tarojs/taro'
import './app.scss'

const isWeapp = process.env.TARO_ENV === 'weapp'
const CLOUD_ENV = 'family-menu-d0gt3uk3i21c05874'

function App(props) {
  useEffect(() => {
    if (isWeapp && Taro.cloud) {
      Taro.cloud.init({ env: CLOUD_ENV, traceUser: true })
    }
  }, [])

  useDidShow(() => {})

  useDidHide(() => {})

  return props.children
}

export default App
