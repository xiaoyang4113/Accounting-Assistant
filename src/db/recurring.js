import {endBatch, persist, queryAll, run, startBatch} from './database'
import {addBill} from './bills'
import {daysInMonth, toLocalDateStr} from '@/utils/helpers'

export function loadRecurringBills(userId) {
    return queryAll('SELECT * FROM recurring_bill_local WHERE user_id=? ORDER BY next_date ASC', [userId])
}

export function addRecurring({
                                 userId,
                                 categoryId,
                                 type,
                                 amount,
                                 paymentMethod,
                                 remark,
                                 cycleType,
                                 cycleDay,
                                 nextDate,
                                 isActive
                             }) {
    run(`INSERT INTO recurring_bill_local
    (user_id,category_id,type,amount,payment_method,remark,cycle_type,cycle_day,next_date,is_active,create_time)
    VALUES (?,?,?,?,?,?,?,?,?,?,datetime('now','localtime'))`,
        [userId, categoryId, type, amount, paymentMethod || 2, remark || '', cycleType || 3, cycleDay || 1, nextDate, isActive != null ? isActive : 1])
    persist()
}

export function deleteRecurring(id) {
    run('DELETE FROM recurring_bill_local WHERE id=?', [id])
    persist()
}

function addMonthsSafe(dateStr, n) {
    const [y, m, d] = dateStr.split('-').map(Number)
    let ny = y, nm = m + n
    while (nm > 12) {
        nm -= 12;
        ny++
    }
    while (nm < 1) {
        nm += 12;
        ny--
    }
    const nd = Math.min(d, daysInMonth(ny, nm))
    return `${ny}-${String(nm).padStart(2, '0')}-${String(nd).padStart(2, '0')}`
}

function calcNextDate(nextDate, cycleType, cycleDay) {
    const [y, m, d] = nextDate.split('-').map(Number)
    let target

    switch (cycleType) {
        case 1: { // 每天
            target = new Date(y, m - 1, d + 1)
            break
        }
        case 2: { // 每周
            target = new Date(y, m - 1, d + 7)
            break
        }
        case 3: { // 每月
            const dayOfMonth = Math.max(1, Math.min(31, cycleDay || d))
            const newDateStr = addMonthsSafe(nextDate, 1)
            const [ny, nm] = newDateStr.split('-').map(Number)
            const clampedDay = Math.min(dayOfMonth, daysInMonth(ny, nm))
            target = new Date(ny, nm - 1, clampedDay)
            break
        }
        case 4: { // 每年
            const cd = cycleDay || (m * 100 + d)
            const targetMonth = Math.floor(cd / 100)
            const targetDay = cd % 100
            const ny = y + 1
            const clampedDay = Math.min(targetDay, daysInMonth(ny, targetMonth))
            target = new Date(ny, targetMonth - 1, clampedDay)
            break
        }
        default: {
            target = new Date(y, m - 1, d + 30)
        }
    }

    return toLocalDateStr(target)
}

export function processDueRecurring(userId) {
    const now = new Date()
    const today = toLocalDateStr(now)
    const due = queryAll('SELECT * FROM recurring_bill_local WHERE user_id=? AND is_active=1 AND next_date<=?',
        [userId, today])
    if (!due.length) return

    startBatch()
    for (const rb of due) {
        addBill({
            userId,
            categoryId: rb.categoryId,
            type: rb.type,
            amount: rb.amount,
            paymentMethod: rb.paymentMethod,
            remark: rb.remark,
            recordDate: rb.nextDate,
            recordTime: rb.nextDate + ' 00:00:00'
        })
        const nextDate = calcNextDate(rb.nextDate, rb.cycleType, rb.cycleDay)
        run('UPDATE recurring_bill_local SET next_date=? WHERE id=?', [nextDate, rb.id])
    }
    endBatch()
}
