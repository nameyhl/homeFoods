import React, { useEffect } from 'react'
import Taro, { useDidShow, useDidHide } from '@tarojs/taro'
import './app.scss'

const isWeapp = process.env.TARO_ENV === 'weapp'

function App(props) {
  useEffect(() => {
    if (isWeapp && Taro.cloud) {
      Taro.cloud.init({ traceUser: true })
    }
  }, [])

  useDidShow(() => {})

  useDidHide(() => {})

  return props.children
}

export default App
