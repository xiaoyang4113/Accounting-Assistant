import {initDatabase, queryOne, run} from './database'
import {hashPassword} from '@/utils/helpers'

export function getUser() {
    return queryOne('SELECT * FROM user_cache LIMIT 1')
}

export function saveUser(phone, nickname) {
    const existing = queryOne('SELECT * FROM user_cache WHERE phone=?', [phone])
    if (existing) return existing
    run('INSERT INTO user_cache (phone, nickname, avatar) VALUES (?,?,?)', [phone, nickname || '', ''])
    return queryOne('SELECT * FROM user_cache WHERE phone=?', [phone])
}

const ALLOWED_FIELDS = new Set(['nickname', 'avatar'])

export function updateUser(id, fields) {
    const sets = []
    const vals = []
    for (const [k, v] of Object.entries(fields)) {
        if (!ALLOWED_FIELDS.has(k)) continue
        sets.push(`${k}=?`)
        vals.push(v)
    }
    if (!sets.length) return queryOne('SELECT * FROM user_cache WHERE id=?', [id])
    vals.push(id)
    run(`UPDATE user_cache SET ${sets.join(',')} WHERE id=?`, vals)
    return queryOne('SELECT * FROM user_cache WHERE id=?', [id])
}

/** 注册：创建用户并设置密码 */
export async function registerUser(phone, nickname, password) {
    try {
        const existing = queryOne('SELECT * FROM user_cache WHERE phone=?', [phone])
        if (existing) return {error: '该手机号已注册'}
    } catch (e) {
        console.error('注册 - 查询失败，尝试重新初始化数据库:', e)
        await initDatabase()
    }
    const hash = await hashPassword(password)
    console.log('注册 - 密码哈希:', hash)
    run('INSERT INTO user_cache (phone, nickname, avatar, password_hash) VALUES (?,?,?,?)',
        [phone, nickname || '', '', hash])
    const user = queryOne('SELECT * FROM user_cache WHERE phone=?', [phone])
    console.log('注册 - 查询结果:', user)
    if (!user) {
        console.error('注册 - INSERT 后查询用户为空，数据库可能未正确持久化')
        return {error: '注册失败，请重试'}
    }
    return user
}

/** 登录：验证手机号和密码 */
export async function loginUser(phone, password) {
    console.log('loginUser 开始, phone:', phone)
    let user
    try {
        user = queryOne('SELECT * FROM user_cache WHERE phone=?', [phone])
    } catch (e) {
        console.error('loginUser 查询失败，尝试重新初始化数据库:', e)
        await initDatabase()
        user = queryOne('SELECT * FROM user_cache WHERE phone=?', [phone])
    }
    console.log('loginUser 查询用户:', user)
    if (!user) return {error: '手机号或密码错误'}
    if (!user.passwordHash) {
        console.log('loginUser 用户无密码，需要设置')
        return {error: '请先设置密码', needSetPassword: true, user}
    }
    try {
        const hash = await hashPassword(password)
        console.log('loginUser 输入密码哈希:', hash)
        console.log('loginUser 存储密码哈希:', user.passwordHash)
        if (hash !== user.passwordHash) return {error: '手机号或密码错误'}
        return user
    } catch (e) {
        console.error('loginUser 哈希密码异常:', e)
        return {error: '密码验证失败：' + e.message}
    }
}

/** 为旧用户设置密码（从登录页跳转） */
export async function setPasswordForUser(userId, password) {
    const hash = await hashPassword(password)
    run('UPDATE user_cache SET password_hash=? WHERE id=?', [hash, userId])
    return queryOne('SELECT * FROM user_cache WHERE id=?', [userId])
}

/** 修改密码 */
export async function changePassword(userId, oldPassword, newPassword) {
    const user = queryOne('SELECT * FROM user_cache WHERE id=?', [userId])
    if (!user) return {error: '用户不存在'}
    if (user.passwordHash) {
        const oldHash = await hashPassword(oldPassword)
        if (oldHash !== user.passwordHash) return {error: '原密码错误'}
    }
    const newHash = await hashPassword(newPassword)
    run('UPDATE user_cache SET password_hash=? WHERE id=?', [newHash, userId])
    return {success: true}
}
