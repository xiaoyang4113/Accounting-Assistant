import {queryAll, queryOne, run} from './database'
import {toISO} from '@/utils/helpers'

export function loadBills(params = {}) {
    let sql = 'SELECT * FROM bill_record_local WHERE user_id=?'
    const vals = [params.userId || 1]
    if (params.recordDateStart) {
        sql += ' AND record_date >= ?';
        vals.push(params.recordDateStart)
    }
    if (params.recordDateEnd) {
        sql += ' AND record_date <= ?';
        vals.push(params.recordDateEnd)
    }
    if (params.type != null) {
        sql += ' AND type=?';
        vals.push(params.type)
    }
    if (params.remarkFuzzy) {
        sql += ' AND remark LIKE ?';
        vals.push('%' + params.remarkFuzzy + '%')
    }
    sql += ' ORDER BY record_time DESC'
    const limit = params.pageSize || 200
    const list = queryAll(sql, vals)
    return list.slice(0, limit)
}

export function getBillById(id) {
    return queryOne('SELECT * FROM bill_record_local WHERE id=?', [id])
}

export function addBill({userId, categoryId, type, amount, paymentMethod, remark, recordDate, recordTime}) {
    const now = toISO(new Date())
    run(`INSERT INTO bill_record_local
    (user_id,category_id,type,amount,payment_method,remark,record_date,record_time,create_time,update_time)
    VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [userId, categoryId, type, amount, paymentMethod || 2, remark || '', recordDate, recordTime || now, now, now])
}

function toSnake(camel) {
    return camel.replace(/[A-Z]/g, c => '_' + c.toLowerCase())
}

export function updateBill(id, fields) {
    const sets = []
    const vals = []
    for (const [k, v] of Object.entries(fields)) {
        if (v === undefined) continue
        sets.push(`${toSnake(k)}=?`)
        vals.push(v)
    }
    sets.push('update_time=?')
    vals.push(toISO(new Date()))
    vals.push(id)
    run(`UPDATE bill_record_local SET ${sets.join(',')} WHERE id=?`, vals)
}

export function deleteBill(id) {
    run('DELETE FROM bill_record_local WHERE id=?', [id])
}

export function deleteBatchBills(ids, userId) {
    if (!ids.length) return
    const placeholders = ids.map(() => '?').join(',')
    run(`DELETE FROM bill_record_local WHERE id IN (${placeholders}) AND user_id=?`, [...ids, userId])
}

export function getMonthlyExpense(userId, year, month) {
    const ym = `${year}-${String(month).padStart(2, '0')}`
    const lastDay = new Date(year, month, 0).getDate()
    const result = queryOne(`SELECT COALESCE(SUM(amount),0) as total FROM bill_record_local
    WHERE user_id=? AND type=1 AND record_date >= ? AND record_date <= ?`,
        [userId, ym + '-01', ym + '-' + String(lastDay).padStart(2, '0')])
    return result?.total || 0
}
