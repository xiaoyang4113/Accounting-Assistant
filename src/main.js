import {createApp} from 'vue'
import App from './App.vue'
import router from './router'
import {initDatabase, switchToUserDatabase} from './db/database'
import {processDueRecurring} from './db/recurring'
import {getUserInfo} from './utils/storage'

import 'vant/lib/index.css'
import './style.css'

async function bootstrap() {
    try {
        console.log('bootstrap: 开始...')
        await initDatabase()
        console.log('bootstrap: 数据库初始化成功')

        // 已登录用户：切换到个人数据库并处理定期账单
        const session = getUserInfo()
        if (session?.id) {
            await switchToUserDatabase(session.id)
            try {
                processDueRecurring(session.id)
            } catch {
            }
        }

        const app = createApp(App)
        app.use(router)
        app.mount('#app')
        console.log('bootstrap: 应用挂载成功')
    } catch (e) {
        console.error('bootstrap: 启动失败:', e)
        // 即使初始化失败也挂载应用，让用户看到错误
        const app = createApp(App)
        app.use(router)
        app.mount('#app')
    }
}

bootstrap()
