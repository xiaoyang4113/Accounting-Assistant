# 记账助手 (Note Phone)

一款轻量级的个人记账应用，完全离线运行，数据存储在本地，支持打包为 Android 原生应用。

## 功能特性

- **账单记录** -- 记录收入和支出，支持分类、金额、日期、支付方式（现金/微信/支付宝/银行卡/其他）和备注
- **多维度视图** -- 支持按日、按月、按年查看账单
- **搜索与批量操作** -- 模糊搜索账单备注，支持批量删除
- **Excel 导出** -- 将账单导出为 `.xlsx` 文件，包含格式化表头、分段汇总和预算信息
- **预算管理** -- 设置月度和年度预算，年度预算自动按 12 等分同步到月度
- **分类管理** -- 内置 39 个分类（含 Emoji 图标），支持自定义添加分类
- **数据统计** -- 饼图展示收支分类占比，折线图展示日/月趋势
- **周期账单** -- 设置每日/每周/每月/每年的周期性账单，应用启动时自动处理
- **多用户支持** -- 每个用户拥有独立的 SQLite 数据库，数据完全隔离
- **用户认证** -- 手机号 + 密码登录，密码使用 SHA-256 加盐哈希存储
- **数据备份与恢复** -- 支持导出/导入 `.sqlite` 数据库文件
- **页面切换动画** -- 路由切换带滑动过渡效果

## 技术栈

| 层级       | 技术                                             | 版本              |
|----------|------------------------------------------------|-----------------|
| UI 框架    | Vue 3 (Composition API, `<script setup>`)      | ^3.4.30         |
| 构建工具     | Vite                                           | ^5.3.1          |
| 路由       | Vue Router 4 (Hash 模式)                         | ^4.4.0          |
| UI 组件库   | Vant 4 (移动端)                                   | ^4.9.4          |
| 图表       | ECharts 5 + vue-echarts                        | ^5.5.1 / ^7.0.3 |
| 本地数据库    | sql.js (SQLite WASM)                           | ^1.10.3         |
| Excel 导出 | SheetJS (xlsx)                                 | ^0.18.5         |
| 原生壳      | Capacitor 6 (Android)                          | ^6.0.0          |
| 原生文件系统   | @capacitor/filesystem                          | ^6.0.0          |
| 原生分享     | @capacitor/share                               | ^6.0.0          |
| 自动导入     | unplugin-auto-import + unplugin-vue-components | --              |
| 开发语言     | JavaScript                                     | --              |

## 项目结构

```
src/
├── main.js                 # 应用入口：初始化数据库、处理周期账单、挂载 Vue 应用
├── App.vue                 # 根组件：router-view + 页面过渡动画
├── style.css               # 全局样式（移动端适配，最大宽度 480px）
├── router/
│   └── index.js            # 12 条路由 + 登录守卫
├── db/
│   ├── database.js         # SQLite 核心层：建表、种子数据、初始化/持久化/导入导出
│   ├── bills.js            # 账单 CRUD
│   ├── categories.js       # 分类 CRUD
│   ├── budgets.js          # 预算 CRUD
│   ├── recurring.js        # 周期账单 CRUD + 自动处理
│   ├── statistics.js       # 统计查询：月/年汇总、日/月趋势
│   └── users.js            # 用户认证：注册、登录、密码管理
├── utils/
│   ├── storage.js          # localStorage 封装（用户会话）
│   └── helpers.js          # 日期工具、支付方式标签、金额校验、密码哈希
└── views/
    ├── Login.vue           # 登录页
    ├── Setup.vue           # 注册页
    ├── Home.vue            # 主页：日/月/年视图、账单列表、搜索、批量删除、导出
    ├── BillAdd.vue         # 新增账单
    ├── BillDetail.vue      # 账单详情
    ├── BillEdit.vue        # 编辑账单
    ├── BudgetManage.vue    # 预算管理
    ├── CategoryManage.vue  # 分类管理
    ├── Statistics.vue      # 数据统计（饼图 + 折线图）
    ├── RecurringBillManage.vue  # 周期账单管理
    ├── Profile.vue         # 个人中心：昵称修改、数据库备份/恢复、退出登录
    └── ChangePassword.vue  # 修改密码
```

## 快速开始

### 环境要求

- Node.js >= 16
- npm >= 8

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run dev
```

启动后访问 `http://localhost:5173`，可在浏览器中调试（建议使用 Chrome DevTools 的移动设备模拟）。

### 构建生产版本

```bash
npm run build
```

构建产物输出到 `dist/` 目录。

### 预览生产构建

```bash
npm run preview
```

## 打包为 Android 应用

### 前置条件

- 已安装 [Android Studio](https://developer.android.com/studio)
- 已安装 JDK 17+
- 已配置 Android SDK（API Level 22-34）

### 打包步骤

**1. 构建 Web 资源**

```bash
npm run build
```

**2. 同步到 Capacitor Android 项目**

```bash
npm run cap:sync
```

该命令会将 `dist/` 目录的 Web 资源同步到 `android/` 项目的 `app/src/main/assets/public/` 目录。

**3. 在 Android Studio 中打开项目**

```bash
npx cap open android
```

或直接在 Android Studio 中打开 `android/` 目录。

**4. 构建 APK / AAB**

在 Android Studio 中：

- **Debug APK**: `Build > Build Bundle(s) / APK(s) > Build APK(s)`
- **Release AAB**: `Build > Generate Signed Bundle / APK`，按向导完成签名配置

### Android 配置说明

| 配置项           | 值                   |
|---------------|---------------------|
| applicationId | `com.notephone.app` |
| 应用名称          | 记账助手                |
| minSdk        | 22 (Android 5.1)    |
| targetSdk     | 34 (Android 14)     |
| versionCode   | 1                   |
| versionName   | 1.0                 |

### 修改应用图标和启动画面

将自定义图标放入 `android/app/src/main/res/` 对应的 `mipmap-*` 目录中：

```
mipmap-hdpi/
mipmap-mdpi/
mipmap-xhdpi/
mipmap-xxhdpi/
mipmap-xxxhdpi/
```

## 数据存储说明

本应用完全离线运行，无后端服务器。所有数据存储在本地：

- **Web 端**: 数据以 Base64 编码的 SQLite 数据库存储在浏览器 `localStorage` 中
- **Android 端**: 同样使用 `localStorage`（Capacitor WebView 提供）
- **多用户隔离**: 每个用户的数据存储在独立的 localStorage 键下（`note_phone_db_user_{userId}`）
- **认证数据库**: 所有用户账号信息存储在 `note_phone_db_auth` 键下

### 数据库表结构

| 表名                     | 说明                  |
|------------------------|---------------------|
| `user_cache`           | 用户信息（手机号、昵称、密码哈希）   |
| `category_cache`       | 分类信息（名称、类型、图标、排序）   |
| `bill_record_local`    | 账单记录（金额、分类、支付方式、日期） |
| `monthly_budget_local` | 月度预算                |
| `year_budget_local`    | 年度预算                |
| `recurring_bill_local` | 周期账单（周期类型、下次执行日期）   |

## 路由一览

| 路径                 | 页面                  | 说明     |
|--------------------|---------------------|--------|
| `/login`           | Login               | 登录     |
| `/register`        | Setup               | 注册     |
| `/`                | Home                | 主页账单列表 |
| `/bill/add`        | BillAdd             | 新增账单   |
| `/bill/:id`        | BillDetail          | 账单详情   |
| `/bill/:id/edit`   | BillEdit            | 编辑账单   |
| `/budget`          | BudgetManage        | 预算管理   |
| `/categories`      | CategoryManage      | 分类管理   |
| `/statistics`      | Statistics          | 数据统计   |
| `/recurring`       | RecurringBillManage | 周期账单   |
| `/profile`         | Profile             | 个人中心   |
| `/change-password` | ChangePassword      | 修改密码   |

## 开发脚本

| 命令                 | 说明                        |
|--------------------|---------------------------|
| `npm run dev`      | 启动开发服务器（0.0.0.0:5173）     |
| `npm run build`    | 构建生产版本到 `dist/`           |
| `npm run preview`  | 预览生产构建                    |
| `npm run cap:sync` | 同步 Web 资源到 Capacitor 原生项目 |

## License

MIT
