import initSqlJs from 'sql.js'
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url'

let db = null
let SQL = null
let currentStorageKey = null

const SCHEMA = `
CREATE TABLE IF NOT EXISTS user_cache (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    phone     TEXT NOT NULL,
    nickname  TEXT DEFAULT '',
    avatar    TEXT DEFAULT '',
    password_hash TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS category_cache (
    id         INTEGER PRIMARY KEY,
    name       TEXT NOT NULL,
    type       INTEGER NOT NULL DEFAULT 1,
    parent_id  INTEGER NOT NULL DEFAULT 0,
    icon       TEXT DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_default INTEGER NOT NULL DEFAULT 1,
    user_id    INTEGER
);
CREATE TABLE IF NOT EXISTS bill_record_local (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id        INTEGER NOT NULL,
    category_id    INTEGER NOT NULL,
    type           INTEGER NOT NULL DEFAULT 1,
    amount         REAL NOT NULL,
    payment_method INTEGER DEFAULT 1,
    remark         TEXT DEFAULT '',
    record_date    TEXT NOT NULL,
    record_time    TEXT NOT NULL,
    create_time    TEXT NOT NULL,
    update_time    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bill_user_date ON bill_record_local(user_id, record_date);
CREATE TABLE IF NOT EXISTS monthly_budget_local (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id        INTEGER NOT NULL,
    budget_year    INTEGER NOT NULL,
    budget_month   INTEGER NOT NULL,
    total_budget   REAL NOT NULL,
    create_time    TEXT NOT NULL,
    update_time    TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_budget_unique ON monthly_budget_local(user_id, budget_year, budget_month);
CREATE TABLE IF NOT EXISTS recurring_bill_local (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id        INTEGER NOT NULL,
    category_id    INTEGER NOT NULL,
    type           INTEGER NOT NULL DEFAULT 1,
    amount         REAL NOT NULL,
    payment_method INTEGER DEFAULT 2,
    remark         TEXT DEFAULT '',
    cycle_type     INTEGER NOT NULL DEFAULT 3,
    cycle_day      INTEGER NOT NULL DEFAULT 1,
    next_date      TEXT NOT NULL,
    is_active      INTEGER NOT NULL DEFAULT 1,
    create_time    TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS year_budget_local (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id        INTEGER NOT NULL,
    budget_year    INTEGER NOT NULL,
    total_budget   REAL NOT NULL,
    create_time    TEXT NOT NULL,
    update_time    TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_year_budget_unique ON year_budget_local(user_id, budget_year);
`

const SEED_CATEGORIES = [
    // 支出（原 1-10 不变，新增从 19 起）
    [1, '餐饮', 1, 0, '🍽️', 1, 1, null], [2, '交通', 1, 0, '🚗', 2, 1, null], [3, '购物', 1, 0, '🛒', 3, 1, null],
    [4, '娱乐', 1, 0, '🎮', 4, 1, null], [5, '日用', 1, 0, '🏠', 5, 1, null], [6, '医疗', 1, 0, '💊', 6, 1, null],
    [7, '人情', 1, 0, '🎁', 7, 1, null], [8, '居住', 1, 0, '🏡', 8, 1, null], [9, '通讯', 1, 0, '📱', 9, 1, null],
    [10, '其他', 1, 0, '📦', 99, 1, null],
    [19, '早餐', 1, 0, '🥐', 10, 1, null], [20, '午餐', 1, 0, '🍱', 11, 1, null], [21, '晚餐', 1, 0, '🍜', 12, 1, null],
    [22, '零食', 1, 0, '🍪', 13, 1, null], [23, '饮料', 1, 0, '🧋', 14, 1, null], [24, '水果', 1, 0, '🍎', 15, 1, null],
    [25, '大餐', 1, 0, '🥘', 16, 1, null], [26, '公交', 1, 0, '🚌', 17, 1, null], [27, '地铁', 1, 0, '🚇', 18, 1, null],
    [28, '打车', 1, 0, '🚕', 19, 1, null], [29, '加油', 1, 0, '⛽', 20, 1, null], [30, '停车费', 1, 0, '🅿️', 21, 1, null],
    [31, '服饰', 1, 0, '👔', 22, 1, null], [32, '数码', 1, 0, '💻', 23, 1, null], [33, '家居', 1, 0, '🛋️', 24, 1, null],
    [34, '美妆', 1, 0, '💄', 25, 1, null], [35, '电影', 1, 0, '🎬', 26, 1, null], [36, '游戏', 1, 0, '🕹️', 27, 1, null],
    [37, '旅游', 1, 0, '✈️', 28, 1, null], [38, '运动', 1, 0, '⚽', 29, 1, null], [39, 'KTV', 1, 0, '🎤', 30, 1, null],
    // 收入（原 11-18 不变）
    [11, '工资', 2, 0, '💰', 1, 1, null], [12, '奖金', 2, 0, '🧧', 2, 1, null], [13, '兼职', 2, 0, '🔧', 3, 1, null],
    [14, '理财', 2, 0, '📈', 4, 1, null], [15, '退款', 2, 0, '↩️', 5, 1, null], [16, '报销', 2, 0, '📋', 6, 1, null],
    [17, '红包', 2, 0, '🧨', 7, 1, null], [18, '其他收入', 2, 0, '💵', 99, 1, null]
]

const AUTH_DB_KEY = 'note_phone_db_auth'
const USER_DB_PREFIX = 'note_phone_db_user_'

// ============ 底层工具 ============

function toBase64(uint8) {
    let binary = ''
    for (let i = 0; i < uint8.length; i += 8192) {
        binary += String.fromCharCode(...uint8.slice(i, i + 8192))
    }
    return btoa(binary)
}

function fromBase64(b64) {
    const binary = atob(b64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i)
    }
    return bytes
}

async function getSQL() {
    if (!SQL) {
        console.log('getSQL: 正在加载 sql.js WASM...')
        try {
            SQL = await initSqlJs({locateFile: () => wasmUrl})
            console.log('getSQL: WASM 加载成功')
        } catch (e) {
            console.error('getSQL: WASM 加载失败:', e)
            throw e
        }
    }
    return SQL
}

function createFreshDb(sqlModule) {
    const database = new sqlModule.Database()
    database.run(SCHEMA)
    const stmt = database.prepare('INSERT INTO category_cache VALUES (?,?,?,?,?,?,?,?)')
    for (const c of SEED_CATEGORIES) stmt.run(c)
    stmt.free()
    return database
}

function loadDbFromStorage(key, sqlModule) {
    let database
    const saved = localStorage.getItem(key)
    if (saved) {
        try {
            database = new sqlModule.Database(fromBase64(saved))
            database.run(SCHEMA)
            try {
                database.run('ALTER TABLE user_cache ADD COLUMN password_hash TEXT DEFAULT ""')
            } catch {
            }
        } catch (e) {
            console.warn(`DB 恢复失败(${key})，创建新库`, e)
            database = null
        }
    }
    if (!database) database = createFreshDb(sqlModule)

    // 确保所有种子分类存在（INSERT OR IGNORE 已存在的会跳过）
    {
        const stmt = database.prepare('INSERT OR IGNORE INTO category_cache VALUES (?,?,?,?,?,?,?,?)')
        for (const c of SEED_CATEGORIES) stmt.run(c)
        stmt.free()
    }

    // 立即持久化（确保新建/补种的库写入 localStorage）
    try {
        localStorage.setItem(key, toBase64(database.export()))
    } catch {
    }
    return database
}

// ============ 导出接口 ============

export function getDb() {
    if (!db) {
        console.error('getDb: 数据库未初始化, currentStorageKey:', currentStorageKey)
        throw new Error('数据库未初始化')
    }
    return db
}

/**
 * 启动时初始化：只加载认证数据库（user_cache 表）
 * 用户登录后调用 switchToUserDatabase 切换到个人数据库
 */
export async function initDatabase() {
    console.log('initDatabase: 开始初始化...')
    try {
        const sqlModule = await getSQL()
        console.log('initDatabase: SQL 模块已加载')
        db = loadDbFromStorage(AUTH_DB_KEY, sqlModule)
        currentStorageKey = AUTH_DB_KEY
        console.log('initDatabase: 数据库初始化完成, db=', db ? 'OK' : 'NULL')
        return db
    } catch (e) {
        console.error('initDatabase: 初始化失败:', e)
        throw e
    }
}

/**
 * 登录后切换到用户个人数据库
 * @param {number} userId
 */
export async function switchToUserDatabase(userId) {
    const sqlModule = await getSQL()
    // 先保存当前数据库
    if (db && currentStorageKey) {
        try {
            localStorage.setItem(currentStorageKey, toBase64(db.export()))
        } catch {
        }
    }
    // 加载用户个人数据库
    const userKey = USER_DB_PREFIX + userId
    db = loadDbFromStorage(userKey, sqlModule)
    currentStorageKey = userKey
    return db
}

/**
 * 退出登录时：保存当前用户数据库，清空内存
 */
export function clearUserDatabase() {
    if (db && currentStorageKey) {
        try {
            localStorage.setItem(currentStorageKey, toBase64(db.export()))
        } catch {
        }
    }
    db = null
    currentStorageKey = null
}

export function persist() {
    if (!db || !currentStorageKey) return
    try {
        const data = db.export()
        const b64 = toBase64(data)
        localStorage.setItem(currentStorageKey, b64)
    } catch (e) {
        console.error('持久化失败:', e.message, 'key:', currentStorageKey)
    }
}

/** 导出数据库为 Blob（.sqlite 文件） */
export function exportDatabase() {
    const d = getDb()
    return new Blob([d.export()], {type: 'application/octet-stream'})
}

/** 从文件导入数据库（覆盖当前用户的数据库） */
export async function importDatabase(file) {
    const sqlModule = await getSQL()
    const buffer = await file.arrayBuffer()
    const bytes = new Uint8Array(buffer)
    const header = String.fromCharCode(...bytes.slice(0, 16))
    if (!header.startsWith('SQLite format 3')) {
        throw new Error('不是有效的数据库文件')
    }
    db = new sqlModule.Database(bytes)
    db.run(SCHEMA)
    persist()
    return true
}

// 批量操作
let batchDepth = 0

export function startBatch() {
    batchDepth++
}

export function endBatch() {
    batchDepth = Math.max(0, batchDepth - 1)
    if (batchDepth === 0) persist()
}

export function run(sql, params = []) {
    const d = getDb()
    d.run(sql, params)
    if (batchDepth === 0) persist()
}

function buildSql(sql, params) {
    let i = 0
    return sql.replace(/\?/g, () => {
        const v = params[i++]
        if (v == null) return 'NULL'
        if (typeof v === 'number') return String(v)
        return `'${String(v).replace(/'/g, "''")}'`
    })
}

function rowsFromResult(result) {
    if (!result.length) return []
    const {columns, values} = result[0]
    return values.map(row => {
        const obj = {}
        columns.forEach((col, idx) => {
            obj[col.replace(/_([a-z])/g, (_, c) => c.toUpperCase())] = row[idx]
        })
        return obj
    })
}

export function queryAll(sql, params = []) {
    return rowsFromResult(getDb().exec(buildSql(sql, params)))
}

export function queryOne(sql, params = []) {
    const rows = queryAll(sql, params)
    return rows.length ? rows[0] : null
}

export function exec(sql, params = []) {
    return rowsFromResult(getDb().exec(buildSql(sql, params)))
}
