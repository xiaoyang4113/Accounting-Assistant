import {createRouter, createWebHashHistory} from 'vue-router'
import {getUserInfo} from '@/utils/storage'

const routes = [
    {
        path: '/login',
        name: 'Login',
        component: () => import('@/views/Login.vue'),
        meta: {title: '登录'}
    },
    {
        path: '/register',
        name: 'Register',
        component: () => import('@/views/Setup.vue'),
        meta: {title: '注册'}
    },
    {
        path: '/',
        name: 'Home',
        component: () => import('@/views/Home.vue'),
        meta: {title: '记账助手'}
    },
    {
        path: '/bill/add',
        name: 'BillAdd',
        component: () => import('@/views/BillAdd.vue'),
        meta: {title: '记一笔'}
    },
    {
        path: '/bill/:id',
        name: 'BillDetail',
        component: () => import('@/views/BillDetail.vue'),
        meta: {title: '账单详情'}
    },
    {
        path: '/bill/:id/edit',
        name: 'BillEdit',
        component: () => import('@/views/BillEdit.vue'),
        meta: {title: '编辑账单'}
    },
    {
        path: '/budget',
        name: 'Budget',
        component: () => import('@/views/BudgetManage.vue'),
        meta: {title: '预算管理'}
    },
    {
        path: '/categories',
        name: 'Categories',
        component: () => import('@/views/CategoryManage.vue'),
        meta: {title: '分类管理'}
    },
    {
        path: '/statistics',
        name: 'Statistics',
        component: () => import('@/views/Statistics.vue'),
        meta: {title: '统计'}
    },
    {
        path: '/recurring',
        name: 'Recurring',
        component: () => import('@/views/RecurringBillManage.vue'),
        meta: {title: '定期账单'}
    },
    {
        path: '/profile',
        name: 'Profile',
        component: () => import('@/views/Profile.vue'),
        meta: {title: '我的'}
    },
    {
        path: '/change-password',
        name: 'ChangePassword',
        component: () => import('@/views/ChangePassword.vue'),
        meta: {title: '修改密码'}
    }
]

const router = createRouter({
    history: createWebHashHistory(),
    routes
})

const PUBLIC_ROUTES = ['Login', 'Register']

router.beforeEach((to, from, next) => {
    document.title = to.meta.title || '记账助手'
    const user = getUserInfo()
    if (!PUBLIC_ROUTES.includes(to.name) && !user) {
        next({name: 'Login'})
    } else if ((to.name === 'Login' || to.name === 'Register') && user) {
        next({name: 'Home'})
    } else {
        next()
    }
})

export default router
