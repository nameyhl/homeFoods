export default defineAppConfig({
  pages: [
    'pages/index/index',
    'pages/pantry/index',
    'pages/cart/index',
    'pages/mine/index',
    'pages/login/index',
    'pages/dish/detail/index',
    'pages/dish/edit/index',
    'pages/dish/list/index',
    'pages/shopping/list/index',
    'pages/order/list/index',
    'pages/category/manage/index',
    'pages/family/create/index',
    'pages/family/join/index',
    'pages/family/manage/index'
  ],
  window: {
    backgroundTextStyle: 'dark',
    backgroundColor: '#F7F2E7',
    navigationBarBackgroundColor: '#F7F2E7',
    navigationBarTitleText: '一桌家宴',
    navigationBarTextStyle: 'black',
    navigationStyle: 'custom'
  },
  tabBar: {
    color: '#8C8677',
    selectedColor: '#2E4A3A',
    backgroundColor: '#F7F2E7',
    borderStyle: 'white',
    list: [
      {
        pagePath: 'pages/index/index',
        text: '点菜',
        iconPath: 'assets/tabbar/dish.png',
        selectedIconPath: 'assets/tabbar/dish-active.png'
      },
      {
        pagePath: 'pages/pantry/index',
        text: '食材库',
        iconPath: 'assets/tabbar/pantry.png',
        selectedIconPath: 'assets/tabbar/pantry-active.png'
      },
      {
        pagePath: 'pages/cart/index',
        text: '菜单',
        iconPath: 'assets/tabbar/menu.png',
        selectedIconPath: 'assets/tabbar/menu-active.png'
      },
      {
        pagePath: 'pages/mine/index',
        text: '我的',
        iconPath: 'assets/tabbar/mine.png',
        selectedIconPath: 'assets/tabbar/mine-active.png'
      }
    ]
  }
})
