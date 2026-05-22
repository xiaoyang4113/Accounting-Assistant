import {createApp} from 'vue'
import App from './App.vue'
import router from './router'
import {initDatabase, switchToUserDatabase} from './db/database'
import {processDueRecurring} from './db/recurring'
import {getUserInfo} from './utils/storage'

import 'vant/lib/index.css'
import './style.css'

async function bootstrap() {
    await initDatabase()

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
}

bootstrap()
