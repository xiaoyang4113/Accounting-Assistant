import {queryAll} from './database'

function calcPercent(list, total) {
    return list.map(c => ({
        ...c,
        percent: total > 0 ? Math.round(c.totalAmount / total * 10000) / 100 : 0
    }))
}

function aggregateByCategory(userId, dateStart, dateEnd) {
    // SQL 聚合：按分类 + 类型分组，直接算 SUM 和 COUNT
    const rows = queryAll(
        `SELECT b.category_id, b.type, c.name as category_name, c.icon as category_icon,
            SUM(b.amount) as total_amount, COUNT(*) as count
     FROM bill_record_local b
     LEFT JOIN category_cache c ON b.category_id = c.id
     WHERE b.user_id=? AND b.record_date>=? AND b.record_date<=?
     GROUP BY b.category_id, b.type`,
        [userId, dateStart, dateEnd]
    )

    let expenseTotal = 0, incomeTotal = 0
    const expenseByCategory = []
    const incomeByCategory = []

    for (const r of rows) {
        const item = {
            categoryId: r.categoryId,
            categoryName: r.categoryName || '未知',
            categoryIcon: r.categoryIcon || '📦',
            totalAmount: Number(r.totalAmount) || 0,
            count: Number(r.count) || 0
        }
        if (r.type === 1) {
            expenseTotal += item.totalAmount
            expenseByCategory.push(item)
        } else if (r.type === 2) {
            incomeTotal += item.totalAmount
            incomeByCategory.push(item)
        }
    }

    expenseByCategory.sort((a, b) => b.totalAmount - a.totalAmount)
    incomeByCategory.sort((a, b) => b.totalAmount - a.totalAmount)

    return {
        totalExpense: expenseTotal,
        totalIncome: incomeTotal,
        expenseByCategory: calcPercent(expenseByCategory, expenseTotal),
        incomeByCategory: calcPercent(incomeByCategory, incomeTotal)
    }
}

export function getMonthlyStats(userId, year, month, day) {
    const ym = `${year}-${String(month).padStart(2, '0')}`
    const dateStart = day ? `${ym}-${String(day).padStart(2, '0')}` : ym + '-01'
    const dateEnd = day ? dateStart : `${ym}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`
    return aggregateByCategory(userId, dateStart, dateEnd)
}

export function getYearlyStats(userId, year) {
    return aggregateByCategory(userId, `${year}-01-01`, `${year}-12-31`)
}

export function getDailyTrend(userId, year, month) {
    const ym = `${year}-${String(month).padStart(2, '0')}`
    const daysInMonth = new Date(year, month, 0).getDate()
    const lastDay = String(daysInMonth).padStart(2, '0')

    const expenseRows = queryAll(
        `SELECT record_date as d, COALESCE(SUM(amount),0) as v FROM bill_record_local WHERE user_id=? AND type=1 AND record_date>=? AND record_date<=? GROUP BY record_date`,
        [userId, ym + '-01', ym + '-' + lastDay]
    )
    const incomeRows = queryAll(
        `SELECT record_date as d, COALESCE(SUM(amount),0) as v FROM bill_record_local WHERE user_id=? AND type=2 AND record_date>=? AND record_date<=? GROUP BY record_date`,
        [userId, ym + '-01', ym + '-' + lastDay]
    )

    const expMap = {}
    for (const r of expenseRows) expMap[r.d] = Number(r.v)
    const incMap = {}
    for (const r of incomeRows) incMap[r.d] = Number(r.v)

    const results = []
    for (let d = 1; d <= daysInMonth; d++) {
        const date = `${ym}-${String(d).padStart(2, '0')}`
        results.push({date, expense: expMap[date] || 0, income: incMap[date] || 0})
    }
    return results
}

export function getMonthlyTrend(userId, year) {
    const expenseRows = queryAll(
        `SELECT SUBSTR(record_date,1,7) as m, COALESCE(SUM(amount),0) as v FROM bill_record_local WHERE user_id=? AND type=1 AND record_date>=? AND record_date<=? GROUP BY m`,
        [userId, year + '-01-01', year + '-12-31']
    )
    const incomeRows = queryAll(
        `SELECT SUBSTR(record_date,1,7) as m, COALESCE(SUM(amount),0) as v FROM bill_record_local WHERE user_id=? AND type=2 AND record_date>=? AND record_date<=? GROUP BY m`,
        [userId, year + '-01-01', year + '-12-31']
    )

    const expMap = {}
    for (const r of expenseRows) expMap[r.m] = Number(r.v)
    const incMap = {}
    for (const r of incomeRows) incMap[r.m] = Number(r.v)

    const results = []
    for (let m = 1; m <= 12; m++) {
        const key = `${year}-${String(m).padStart(2, '0')}`
        results.push({month: key, expense: expMap[key] || 0, income: incMap[key] || 0})
    }
    return results
}
