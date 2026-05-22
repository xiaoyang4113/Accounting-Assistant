import {queryOne, run} from './database'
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
    const existing = queryOne('SELECT * FROM user_cache WHERE phone=?', [phone])
    if (existing) return {error: '该手机号已注册'}
    const hash = await hashPassword(password)
    run('INSERT INTO user_cache (phone, nickname, avatar, password_hash) VALUES (?,?,?,?)',
        [phone, nickname || '', '', hash])
    return queryOne('SELECT * FROM user_cache WHERE phone=?', [phone])
}

/** 登录：验证手机号和密码 */
export async function loginUser(phone, password) {
    const user = queryOne('SELECT * FROM user_cache WHERE phone=?', [phone])
    if (!user) return {error: '手机号或密码错误'}
    if (!user.passwordHash) {
        // 旧用户没有密码，需要先设置密码
        return {error: '请先设置密码', needSetPassword: true, user}
    }
    const hash = await hashPassword(password)
    if (hash !== user.passwordHash) return {error: '手机号或密码错误'}
    return user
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
