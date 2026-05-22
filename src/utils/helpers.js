/**
 * 公共工具函数 — 避免跨文件重复代码
 */

// ============ 日期 ============

/** 某月实际天数 */
export function daysInMonth(year, month) {
    return new Date(year, month, 0).getDate()
}

/** Date → 'YYYY-MM-DD' */
export function toLocalDateStr(d) {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
}

/** Date → 'YYYY-MM-DD HH:mm:ss' */
export function toLocalDateTimeStr(d) {
    return toLocalDateStr(d) + ' ' + d.toTimeString().slice(0, 8)
}

/** Date/string → 'YYYY-MM-DD HH:mm:ss'（兼容字符串和 Date） */
export function toISO(d) {
    if (!d) return ''
    return d instanceof Date ? d.toISOString().slice(0, 19).replace('T', ' ') : String(d)
}

/** 生成当月最后一天的日期字符串 */
export function monthEndDateStr(year, month) {
    return `${year}-${String(month).padStart(2, '0')}-${String(daysInMonth(year, month)).padStart(2, '0')}`
}

// ============ 支付方式 ============

const PAYMENT_MAP = {1: '现金', 2: '微信', 3: '支付宝', 4: '银行卡', 5: '其他'}

export const PAYMENT_COLUMNS = [
    {text: '现金', value: 1}, {text: '微信', value: 2}, {text: '支付宝', value: 3},
    {text: '银行卡', value: 4}, {text: '其他', value: 5}
]

export function paymentLabel(v) {
    return PAYMENT_MAP[v] || '未知'
}

// ============ 分类排序（餐饮置顶） ============

const MEAL_NAMES = ['早餐', '午餐', '晚餐']

export function sortCategoriesByMeal(list) {
    return [...list].sort((a, b) => {
        const ai = MEAL_NAMES.indexOf(a.name)
        const bi = MEAL_NAMES.indexOf(b.name)
        if (ai >= 0 && bi >= 0) return ai - bi
        if (ai >= 0) return -1
        if (bi >= 0) return 1
        return 0
    })
}

// ============ 金额校验 ============

/**
 * 校验金额输入，返回错误消息或 null
 * @param {string|number} value
 * @returns {string|null}
 */
export function validateAmount(value) {
    if (!value && value !== 0) return '请输入金额'
    const n = Number(value)
    if (isNaN(n)) return '请输入有效金额'
    if (n <= 0) return '金额必须大于 0'
    if (n > 99999999.99) return '金额超出上限'
    // 最多两位小数
    const str = String(value)
    const dot = str.indexOf('.')
    if (dot !== -1 && str.length - dot > 3) return '金额最多两位小数'
    return null
}

// ============ 日期格式校验 ============

/** 校验 'YYYY-MM-DD' 格式且日期合法 */
export function isValidDateStr(str) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false
    const [y, m, d] = str.split('-').map(Number)
    if (m < 1 || m > 12) return false
    if (d < 1 || d > daysInMonth(y, m)) return false
    return true
}

// ============ 密码哈希 ============

/** SHA-256 哈希密码，返回 hex 字符串 */
export async function hashPassword(password) {
    const salted = password + '_note_phone_salt'
    if (crypto.subtle && crypto.subtle.digest) {
        const encoder = new TextEncoder()
        const data = encoder.encode(salted)
        const hash = await crypto.subtle.digest('SHA-256', data)
        return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('')
    }
    // fallback: 简单哈希（crypto.subtle 不可用时）
    console.warn('crypto.subtle 不可用，使用 fallback 哈希')
    let hash = 0
    for (let i = 0; i < salted.length; i++) {
        const chr = salted.charCodeAt(i)
        hash = ((hash << 5) - hash) + chr
        hash |= 0
    }
    return 'fallback_' + Math.abs(hash).toString(16).padStart(8, '0')
}
