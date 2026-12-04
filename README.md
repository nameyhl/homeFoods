# 一桌家宴 · 家庭点菜小程序

一个以「家庭」为单位的私密菜谱库 + 点菜工具 + 采购清单工具。菜品只在家庭内可见，不做公开菜谱社区。

想吃什么（点菜）− 家里有什么（食材库）= 需要买什么（采购清单）。

---

## 功能概览

底部四个 Tab：

| Tab | 页面路径 | 主要能力 |
| --- | --- | --- |
| 点菜 | `pages/index/index` | 按分类浏览菜品、查看菜品详情、加入今日点菜单 |
| 食材库 | `pages/pantry/index` | 维护家里现有食材（只记有/无，不记数量），耗尽即硬删除 |
| 菜单 | `pages/cart/index` | 只显示**今天**点的菜，可调整份数/取消；生成采购清单 |
| 我的 | `pages/mine/index` | 个人资料、家庭管理、菜品管理、分类管理、点菜记录 |

其他页面：

- 登录 `pages/login/index`
- 菜品详情 / 新增编辑 / 菜品列表 `pages/dish/*`
- 采购清单 `pages/shopping/list/index`
- 点菜记录 `pages/order/list/index`
- 分类管理 `pages/category/manage/index`
- 家庭 创建 / 加入 / 管理 `pages/family/*`

### 核心业务约定

1. 所有数据挂在 `family_id` 下，跨家庭不可见；权限以服务端（云函数）校验为准，前端不信任传入的 `familyId`。
2. 家庭食材库只记「有 / 无」，不记数量；用户点击「耗尽」即物理删除记录。
3. 菜品不维护份量，食材用量为选填文本，不参与计算。
4. 采购清单 = 菜品食材去重（剔除调料与可选食材），**家里已有的食材仍保留在清单中并默认勾选**，取消勾选表示「这个要买」。
5. 「菜单」Tab 只呈现**今天**（按 `Asia/Shanghai` 自然日）的点菜，跨零点自动为空；历史到「点菜记录」查看。
6. 采购清单只输出食材名称与品类分组，不输出数量；清单图片只是视觉副本，不参与计算。

详细规则见 [需求文档.md](./需求文档.md) 与 [V1.0开发文档.md](./V1.0开发文档.md)。

---

## 技术栈

**前端（miniAPP）**

- Taro 4.1.9 + React 18 + TypeScript
- Sass（`*.module.scss`）、Zustand（登录态/家庭态）、dayjs
- 编译目标：微信小程序（`weapp`），亦可编译 H5 / 支付宝 / 抖音

**后端（miniAPP/backed/api）**

- 微信云开发云函数（`wx-server-sdk`），单一入口 `backed/api/index.js`，通过 `action` 路由
- 云数据库集合：`users`、`families`、`members`、`categories`、`dishes`、`orders`、`pantry_items`、`shopping_lists`
- 数据库建议权限设为「仅创建者可读写」，业务读写统一走云函数

> 说明：`V1.0开发文档.md` 中的 Next.js 14 + MySQL 是设计阶段的备选/演进方案；当前仓库实际跑通的是「Taro + 微信云开发」这一套。

**数据层切换逻辑**（`miniAPP/src/services/cloud.ts`）

- 微信小程序环境：`Taro.cloud.callFunction({ name: 'api' })`
- 非微信环境（H5 等）：自动回退到 `miniAPP/src/data/api.ts` 的本地 mock（数据存 `Taro.setStorageSync`），便于无云环境时调试 UI

---

## 目录结构

```text
点菜小程序/
├── miniAPP/                    # Taro 小程序工程
│   ├── config/                 # Taro 构建配置（index / dev / prod）
│   ├── src/
│   │   ├── app.tsx             # 应用入口，初始化云开发
│   │   ├── app.config.ts       # 全局配置 + 底部 tabBar
│   │   ├── assets/tabbar/      # tabBar 图标（必须为 png/jpg/jpeg）
│   │   ├── components/         # NavBar、Empty 等通用组件
│   │   ├── pages/              # 14 个页面
│   │   ├── services/           # api.ts（业务接口）、cloud.ts（云函数调用/本地 mock 切换）
│   │   ├── data/               # 本地 mock 数据层（db.ts / api.ts）
│   │   ├── store/user.ts       # Zustand 登录态与家庭态
│   │   ├── styles/             # 主题与变量
│   │   └── types/              # 全局类型定义
│   ├── dist/                   # 编译产物（被 .gitignore 忽略）
│   ├── backed/
│   │   └── api/                # 云函数「api」：全部业务接口
│   └── project.config.json     # 微信开发者工具项目配置
├── prototype/index.html        # 交互原型（单文件 HTML）
├── 需求文档.md
└── V1.0开发文档.md
```

---

## 快速开始

### 环境要求

- Node.js ≥ 18（建议 20 LTS）
- 微信开发者工具（稳定版）
- 一个可用的微信小程序 AppID（使用云开发必须，测试号不支持云开发）

### 1. 安装依赖并编译

```bash
cd miniAPP
npm install
npm run dev:weapp
```

`dev:weapp` 会以 watch 模式编译到 `miniAPP/dist`，修改源码后自动增量构建。

仅需一次性构建时使用：

```bash
npm run build:weapp
```

### 2. 在微信开发者工具中打开

1. 打开微信开发者工具 → 导入项目。
2. 目录选择 `miniAPP`（`project.config.json` 已把 `miniprogramRoot` 指向 `dist/`，`cloudfunctionRoot` 指向 `backed/`）。
3. 填入自己的 AppID，点击「编译」即可在模拟器看到首页。

也可以直接用 CLI 打开：

```bash
"C:\Program Files\微信web开发者工具\cli.bat" open --project "<repo>/miniAPP"
```

### 3. 云开发后端

1. 在微信开发者工具中开通云开发，创建环境。
2. 右键 `miniAPP/backed/api` → 「上传并部署：云端安装依赖」。
3. 集合会在云函数首次调用时自动创建（`users`、`families`、`members`、`categories`、`dishes`、`orders`、`pantry_items`、`shopping_lists`），也可以在云开发控制台手动建好。
4. `miniAPP/src/app.tsx` 中 `Taro.cloud.init({ traceUser: true })` 默认使用当前环境；多环境时补充 `env` 参数。
5. 菜品封面在保存前会先上传到云存储，数据库里存的是 `cloud://` 文件 ID；云存储权限保持默认「所有用户可读，仅创建者可写」即可。

未配置云环境时，`weapp` 环境下登录/列表等接口会报错；此时可先用 H5 预览本地 mock：

```bash
cd miniAPP
npm run dev:h5
```

---

## 常见问题

**模拟器启动失败：`tabBar.list[0].iconPath` 文件格式错误**

微信小程序 tabBar 图标只支持 `png` / `jpg` / `jpeg`，不支持 `svg`。`src/assets/tabbar/` 下保留了 svg 源文件，但 `app.config.ts` 必须引用同名 `.png`。新增图标时请同时提供 PNG。

**编译成功但模拟器白屏**

先看开发者工具底部「调试器 → Console」的第一条红色错误，通常为：

- 页面路径未在 `app.config.ts` 的 `pages` 中注册；
- 云开发未初始化或未开通；
- 图标/静态资源缺失。

**接口报「请求失败」**

多为云函数未部署、集合未创建，或当前 AppID 未开通云开发。

---

## 相关文档

- [需求文档.md](./需求文档.md)：产品背景、角色权限、功能与验收标准
- [V1.0开发文档.md](./V1.0开发文档.md)：技术选型、数据结构、接口设计、页面流程
- [prototype/index.html](./prototype/index.html)：可直接用浏览器打开的高保真交互原型
