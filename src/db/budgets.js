import {persist, queryAll, queryOne, run} from './database'
import {toISO} from '@/utils/helpers'

export function getBudget(userId, year, month) {
    return queryOne('SELECT * FROM monthly_budget_local WHERE user_id=? AND budget_year=? AND budget_month=?',
        [userId, year, month])
}

export function addBudget({userId, budgetYear, budgetMonth, totalBudget}) {
    const now = toISO(new Date())
    run('INSERT INTO monthly_budget_local (user_id,budget_year,budget_month,total_budget,create_time,update_time) VALUES (?,?,?,?,?,?)',
        [userId, budgetYear, budgetMonth, totalBudget, now, now])
    persist()
}

export function updateBudget(id, {totalBudget}) {
    run('UPDATE monthly_budget_local SET total_budget=?, update_time=? WHERE id=?',
        [totalBudget, toISO(new Date()), id])
    persist()
}

export function deleteBudget(id) {
    run('DELETE FROM monthly_budget_local WHERE id=?', [id])
    persist()
}

export function loadBudgets(params = {}) {
    let sql = 'SELECT * FROM monthly_budget_local WHERE user_id=?'
    const vals = [params.userId || 1]
    sql += ' ORDER BY budget_year DESC, budget_month DESC'
    return queryAll(sql, vals)
}

// ==================== 年预算 ====================

export function getYearBudget(userId, year) {
    return queryOne('SELECT * FROM year_budget_local WHERE user_id=? AND budget_year=?', [userId, year])
}

export function addYearBudget({userId, budgetYear, totalBudget}) {
    const now = toISO(new Date())
    run('INSERT INTO year_budget_local (user_id,budget_year,total_budget,create_time,update_time) VALUES (?,?,?,?,?)',
        [userId, budgetYear, totalBudget, now, now])
    run('DELETE FROM monthly_budget_local WHERE user_id=? AND budget_year=?', [userId, budgetYear])
}

export function updateYearBudget(id, {totalBudget}) {
    run('UPDATE year_budget_local SET total_budget=?, update_time=? WHERE id=?',
        [totalBudget, toISO(new Date()), id])
}

export function deleteYearBudget(id) {
    run('DELETE FROM year_budget_local WHERE id=?', [id])
}

export function loadYearBudgets(params = {}) {
    let sql = 'SELECT * FROM year_budget_local WHERE user_id=?'
    const vals = [params.userId || 1]
    sql += ' ORDER BY budget_year DESC'
    return queryAll(sql, vals)
}
