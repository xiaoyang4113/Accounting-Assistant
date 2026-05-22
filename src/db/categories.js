import {queryAll, queryOne, run} from './database'

export function loadCategories(params = {}) {
    let sql = 'SELECT * FROM category_cache WHERE 1=1'
    const vals = []
    if (params.type != null) {
        sql += ' AND type=?';
        vals.push(params.type)
    }
    sql += ' ORDER BY sort_order ASC'
    const limit = params.pageSize || 200
    return queryAll(sql, vals).slice(0, limit)
}

export function getCategoryById(id) {
    return queryOne('SELECT * FROM category_cache WHERE id=?', [id])
}

export function addCategory({name, type, icon, userId}) {
    const maxId = queryOne('SELECT MAX(id) as m FROM category_cache')
    const id = (maxId?.m || 18) + 1
    run('INSERT INTO category_cache (id,name,type,parent_id,icon,sort_order,is_default,user_id) VALUES (?,?,?,0,?,?,?,?)',
        [id, name, type, icon || '📦', 99, 0, userId])
    return queryOne('SELECT * FROM category_cache WHERE id=?', [id])
}

export function deleteCategory(id) {
    run('DELETE FROM category_cache WHERE id=? AND is_default=0', [id])
}

export function getCategoryName(id) {
    const cat = queryOne('SELECT * FROM category_cache WHERE id=?', [id])
    return cat ? cat.name : '未知'
}
