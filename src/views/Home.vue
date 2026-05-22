<template>
  <div class="home-page">
    <!-- 顶部导航 -->
    <div class="home-header">
      <div class="view-toggle">
        <span :class="{ active: viewMode === 'day' }" @click="switchToDay">日</span>
        <span :class="{ active: viewMode === 'month' }" @click="viewMode = 'month'; fetchBills()">月</span>
        <span :class="{ active: viewMode === 'year' }" @click="viewMode = 'year'; fetchBills()">年</span>
      </div>
      <div class="date-nav">
        <van-icon name="arrow-left" size="16" @click="prevDate"/>
        <span class="date-text" @click="showDayPicker = true">{{ displayDate }}</span>
        <van-icon name="arrow" size="16" @click="nextDate"/>
      </div>
      <div class="header-actions">
        <span v-if="!batchMode" class="action-btn" @click="handleExport">导出</span>
        <span class="action-btn" @click="toggleBatchMode">{{ batchMode ? '取消' : '管理' }}</span>
      </div>
    </div>

    <van-popup v-model:show="showDayPicker" position="bottom">
      <van-date-picker v-model="pickedDay" :max-date="maxDate" :min-date="minDate" title="选择日期"
                       @cancel="showDayPicker = false" @confirm="onDayConfirm"/>
    </van-popup>

    <!-- 搜索栏 -->
    <div v-if="!batchMode" class="search-bar">
      <van-search v-model="keyword" background="#fff" placeholder="搜索备注" shape="round" @clear="fetchBills"
                  @search="fetchBills"/>
    </div>

    <!-- 汇总栏 -->
    <div class="summary-bar">
      <div class="summary-item">
        <div class="label">支出</div>
        <div class="value expense">¥{{ expenseTotal }}</div>
      </div>
      <div class="summary-item">
        <div class="label">收入</div>
        <div class="value income">¥{{ incomeTotal }}</div>
      </div>
      <template v-if="effectiveBudget">
        <div class="summary-item">
          <div class="label">预算剩余</div>
          <div :class="budgetRemaining < 0 ? 'expense' : ''" class="value">¥{{ budgetRemaining.toFixed(2) }}</div>
        </div>
        <div class="summary-item">
          <div class="label">余额</div>
          <div class="value">¥{{ totalBalance }}</div>
        </div>
      </template>
      <template v-else>
        <div class="summary-item">
          <div class="label">结余</div>
          <div :class="Number(balance) < 0 ? 'expense' : ''" class="value">¥{{ balance }}</div>
        </div>
      </template>
    </div>

    <!-- 预算进度条 -->
    <div v-if="viewMode !== 'day' && effectiveBudget" class="budget-bar">
      <span class="budget-bar-label">{{ budgetLabel }} ¥{{ Number(effectiveBudget.totalBudget).toFixed(0) }}</span>
      <van-progress :percentage="budgetPercent" :stroke-color="budgetRemaining >= 0 ? '#07c160' : '#ee0a24'"
                    track-color="rgba(255,255,255,.3)"/>
      <span :style="{ color: budgetRemaining >= 0 ? '#07c160' : '#ee0a24' }" class="budget-bar-label">
        {{ budgetRemaining >= 0 ? '剩 ¥' + budgetRemaining.toFixed(0) : '超 ¥' + Math.abs(budgetRemaining).toFixed(0) }}
      </span>
    </div>

    <!-- 账单列表 -->
    <div ref="scrollRef" class="bill-scroll-area">
      <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
        <div v-if="loading" class="skeleton-list">
          <div v-for="i in 5" :key="i" class="skeleton-item">
            <div class="skel-icon"></div>
            <div class="skel-text">
              <div class="skel-line w60"></div>
              <div class="skel-line w40"></div>
            </div>
            <div class="skel-amount"></div>
          </div>
        </div>
        <div v-else-if="bills.length === 0" class="empty-state">
          <van-icon name="notes-o"/>
          <p>{{ viewMode === 'day' ? '今天还没有账单' : viewMode === 'year' ? '今年暂无账单' : '本月暂无账单' }}</p>
          <p style="font-size:12px;color:#bbb;">点击 + 记一笔</p>
        </div>
        <template v-else>
          <div v-for="group in groupedBills" :key="group.date" class="bill-group">
            <div class="bill-date-header">{{ group.date }} {{ group.dayOfWeek }}</div>
            <van-cell-group inset>
              <van-swipe-cell v-for="bill in group.items" :key="bill.id" :disabled="batchMode">
                <van-cell :clickable="!batchMode" :label="bill.remark || ''" :title="getCategoryName(bill.categoryId)"
                          @click="batchMode ? toggleSelect(bill.id) : goDetail(bill.id)">
                  <template #icon>
                    <van-checkbox v-if="batchMode" :model-value="selectedIds.includes(bill.id)"
                                  style="margin-right:6px;" @click.stop="toggleSelect(bill.id)"/>
                    <span class="cat-icon">{{ getCategoryIcon(bill.categoryId) }}</span>
                  </template>
                  <template #value>
                    <span :class="bill.type === 1 ? 'amount-expense' : 'amount-income'">
                      {{ bill.type === 1 ? '-' : '+' }}{{ bill.amount }}
                    </span>
                  </template>
                </van-cell>
                <template #right>
                  <van-button square style="height:100%;" text="删除" type="danger"
                              @click="handleSwipeDelete(bill.id)"/>
                </template>
              </van-swipe-cell>
            </van-cell-group>
          </div>
        </template>
      </van-pull-refresh>
    </div>

    <!-- 底部按钮 -->
    <div class="bottom-bar">
      <van-button v-if="!batchMode" block icon="plus" round size="large" type="primary"
                  @click="$router.push('/bill/add')">记一笔
      </van-button>
      <van-button v-else :disabled="selectedIds.length === 0" :loading="deleting" block icon="delete-o" round size="large"
                  type="danger" @click="handleBatchDelete">
        删除{{ selectedIds.length ? ' ' + selectedIds.length : '' }}
      </van-button>
    </div>

    <!-- 底部导航 -->
    <van-tabbar v-model="activeTab" route>
      <van-tabbar-item icon="balance-o" to="/">账单</van-tabbar-item>
      <van-tabbar-item icon="chart-trending-o" to="/statistics">统计</van-tabbar-item>
      <van-tabbar-item icon="gold-coin-o" to="/budget">预算</van-tabbar-item>
      <van-tabbar-item icon="contact-o" to="/profile">我的</van-tabbar-item>
    </van-tabbar>
  </div>
</template>

<script setup>
import {deleteBatchBills, deleteBill, loadBills} from '@/db/bills'
import {getCategoryName, loadCategories} from '@/db/categories'
import {getBudget, getYearBudget} from '@/db/budgets'
import {getUserInfo} from '@/utils/storage'
import {monthEndDateStr, paymentLabel} from '@/utils/helpers'
import {showDialog, showToast} from 'vant'
import {computed, onMounted, ref} from 'vue'
import {useRouter} from 'vue-router'

const router = useRouter()
const activeTab = ref(0)
const now = new Date()

const viewMode = ref('day')
const selYear = ref(now.getFullYear())
const selMonth = ref(now.getMonth() + 1)
const selDay = ref(now.getDate())
const showDayPicker = ref(false)
const pickedDay = ref([now.getFullYear(), now.getMonth() + 1, now.getDate()])
const minDate = new Date(2020, 0, 1)
const maxDate = new Date(2099, 11, 31)

const bills = ref([])
const categories = ref([])
const budget = ref(null)
const yearBudget = ref(null)
const loading = ref(false)
const refreshing = ref(false)
const batchMode = ref(false)
const selectedIds = ref([])
const deleting = ref(false)
const keyword = ref('')

let user = null

const displayDate = computed(() => {
  if (viewMode.value === 'year') return `${selYear.value}年`
  if (viewMode.value === 'day')
    return `${selYear.value}-${String(selMonth.value).padStart(2, '0')}-${String(selDay.value).padStart(2, '0')}`
  return `${selYear.value}年 ${selMonth.value}月`
})

const incomeTotal = computed(() => bills.value.filter(b => b.type === 2).reduce((s, b) => s + Number(b.amount), 0).toFixed(2))
const expenseTotal = computed(() => bills.value.filter(b => b.type === 1).reduce((s, b) => s + Number(b.amount), 0).toFixed(2))
const effectiveBudget = computed(() => {
  if (viewMode.value === 'year') return yearBudget.value
  if (yearBudget.value) return {totalBudget: Number(yearBudget.value.totalBudget) / 12}
  return budget.value
})
const budgetLabel = computed(() => {
  if (viewMode.value === 'year') return '年预算'
  if (yearBudget.value) return '月预算(年/12)'
  return '预算'
})
const balance = computed(() => {
  return (Number(incomeTotal.value) - Number(expenseTotal.value)).toFixed(2)
})
const budgetRemaining = computed(() => {
  if (!effectiveBudget.value) return null
  return (Number(effectiveBudget.value.totalBudget) || 0) - Number(expenseTotal.value)
})
const totalBalance = computed(() => {
  if (!effectiveBudget.value) return balance.value
  return (Number(budgetRemaining.value) + Number(incomeTotal.value)).toFixed(2)
})
const budgetPercent = computed(() => {
  if (!effectiveBudget.value) return 0
  const t = Number(effectiveBudget.value.totalBudget) || 0
  return t <= 0 ? 0 : Math.min(100, Math.round(Number(expenseTotal.value) / t * 100))
})

const groupedBills = computed(() => {
  const map = {}
  bills.value.forEach(b => {
    const d = b.recordDate || '';
    if (!map[d]) map[d] = [];
    map[d].push(b)
  })
  return Object.keys(map).sort((a, b) => b.localeCompare(a)).map(date => {
    const d = new Date(date)
    return {date, dayOfWeek: '周' + ['日', '一', '二', '三', '四', '五', '六'][d.getDay()], items: map[date]}
  })
})

function getCategoryIcon(id) {
  const c = categories.value.find(x => x.id === id);
  return c ? c.icon || '📦' : '📦'
}

function switchToDay() {
  viewMode.value = 'day'
  selYear.value = now.getFullYear();
  selMonth.value = now.getMonth() + 1;
  selDay.value = now.getDate()
  exitBatchMode()
  fetchBills()
}

function prevDate() {
  if (viewMode.value === 'year') {
    selYear.value--
  } else if (viewMode.value === 'month') {
    if (selMonth.value === 1) {
      selYear.value--;
      selMonth.value = 12
    } else selMonth.value--
  } else {
    const d = new Date(selYear.value, selMonth.value - 1, selDay.value - 1)
    selYear.value = d.getFullYear();
    selMonth.value = d.getMonth() + 1;
    selDay.value = d.getDate()
  }
  exitBatchMode()
  fetchBills()
}

function nextDate() {
  if (viewMode.value === 'year') {
    selYear.value++
  } else if (viewMode.value === 'month') {
    if (selMonth.value === 12) {
      selYear.value++;
      selMonth.value = 1
    } else selMonth.value++
  } else {
    const d = new Date(selYear.value, selMonth.value - 1, selDay.value + 1)
    selYear.value = d.getFullYear();
    selMonth.value = d.getMonth() + 1;
    selDay.value = d.getDate()
  }
  exitBatchMode()
  fetchBills()
}

function onDayConfirm({selectedValues}) {
  selYear.value = selectedValues[0];
  selMonth.value = selectedValues[1];
  selDay.value = selectedValues[2]
  showDayPicker.value = false
  exitBatchMode()
  fetchBills()
}

function toggleBatchMode() {
  batchMode.value = !batchMode.value
  if (!batchMode.value) selectedIds.value = []
}

function exitBatchMode() {
  batchMode.value = false;
  selectedIds.value = []
}

const WEEK_NAMES = ['日', '一', '二', '三', '四', '五', '六']

function calcGroupTotals(bills) {
  let expense = 0, income = 0
  for (const b of bills) {
    if (b.type === 1) expense += Number(b.amount)
    else income += Number(b.amount)
  }
  return {expense, income}
}

function groupByDay(bills) {
  const map = {}
  for (const b of bills) {
    if (!map[b.recordDate]) map[b.recordDate] = []
    map[b.recordDate].push(b)
  }
  return Object.keys(map).sort().map(date => ({date, bills: map[date]}))
}

function billToRow(b) {
  const d = new Date(b.recordDate)
  return [
    b.recordDate,
    '周' + WEEK_NAMES[d.getDay()],
    b.type === 1 ? '支出' : '收入',
    getCategoryName(b.categoryId),
    paymentLabel(b.paymentMethod),
    Number(b.amount).toFixed(2),
    b.remark || ''
  ]
}

function makeSectionHeader(text) {
  return [text, '', '', '', '', '', '']
}

function makeColHeader() {
  return ['日期', '星期', '类型', '分类', '支付方式', '金额(元)', '备注']
}

async function handleExport() {
  try {
    const y = selYear.value
    const m = String(selMonth.value).padStart(2, '0')
    let start, end, filename

    if (viewMode.value === 'year') {
      start = `${y}-01-01`;
      end = `${y}-12-31`;
      filename = `${y}年度账单.xlsx`
    } else if (viewMode.value === 'day') {
      const d = `${y}-${m}-${String(selDay.value).padStart(2, '0')}`
      start = end = d;
      filename = `${d}账单.xlsx`
    } else {
      start = `${y}-${m}-01`;
      end = monthEndDateStr(y, Number(m));
      filename = `${y}${m}月度账单.xlsx`
    }

    const allBills = await loadBills({userId: user.id, recordDateStart: start, recordDateEnd: end, pageSize: 999999})

    // 加载预算
    const yb = getYearBudget(user.id, y)
    const monthlyBudgets = {}
    for (let mo = 1; mo <= 12; mo++) {
      const mb = getBudget(user.id, y, mo)
      if (mb) monthlyBudgets[mo] = Number(mb.totalBudget)
    }

    // 有效月预算：有年预算则取年/12，否则取月预算
    function getEffectiveMonthBudget(month) {
      if (yb) return Number(yb.totalBudget) / 12
      return monthlyBudgets[month] || 0
    }

    const XLSX = await import('xlsx')
    const rows = []
    const merges = []

    function addRow(row) {
      rows.push(row);
      return rows.length - 1
    }

    function merge(r, c1, c2) {
      merges.push({s: {r, c: c1}, e: {r, c: c2}})
    }

    if (!allBills.length) {
      addRow([`${start} 账单明细`]);
      merge(0, 0, 6)
      addRow([`导出时间: ${new Date().toLocaleString('zh-CN')}`]);
      merge(1, 0, 6)
      addRow([])
      addRow(['暂无账单数据'])
    } else if (viewMode.value === 'year') {
      // ===== 年度：标题 → 预算概览 → 按月 → 按日 → 年度汇总 =====
      addRow([`${y}年度账单明细`]);
      merge(0, 0, 6)
      addRow([`导出时间: ${new Date().toLocaleString('zh-CN')}`]);
      merge(1, 0, 6)
      addRow([])

      // 年度预算信息
      if (yb) {
        const yr = addRow(makeSectionHeader(`年度预算: ${Number(yb.totalBudget).toFixed(2)}元  (折合月预算: ${(Number(yb.totalBudget) / 12).toFixed(2)}元)`))
        merge(yr, 0, 6)
        addRow([])
      }

      let yearExpense = 0, yearIncome = 0

      for (let month = 1; month <= 12; month++) {
        const monthBills = allBills.filter(b => Number(b.recordDate.split('-')[1]) === month)
        if (!monthBills.length) continue

        const {expense, income} = calcGroupTotals(monthBills)
        yearExpense += expense
        yearIncome += income

        const mBudget = getEffectiveMonthBudget(month)
        let monthSummary = `${y}年${month}月    支出: ${expense.toFixed(2)}元  收入: ${income.toFixed(2)}元`
        if (mBudget > 0) {
          const remaining = mBudget - expense
          monthSummary += `  预算: ${mBudget.toFixed(2)}元  预算剩余: ${remaining.toFixed(2)}元`
          monthSummary += `  余额: ${(remaining + income).toFixed(2)}元`
        } else {
          monthSummary += `  结余: ${(income - expense).toFixed(2)}元`
        }

        const mh = addRow(makeSectionHeader(monthSummary))
        merge(mh, 0, 6)
        addRow(makeColHeader())

        const dayGroups = groupByDay(monthBills)
        for (const group of dayGroups) {
          for (const b of group.bills) addRow(billToRow(b))
          const dt = calcGroupTotals(group.bills)
          const dr = addRow(['', '', '', `${group.date} ${WEEK_NAMES[new Date(group.date).getDay()]} 小计`, '', '', `支出 ${dt.expense.toFixed(2)} / 收入 ${dt.income.toFixed(2)}`])
          merge(dr, 3, 4)
        }
        addRow([])
      }

      // 年度汇总
      const sh = addRow(makeSectionHeader(`${y}年度汇总`))
      merge(sh, 0, 6)
      addRow(makeColHeader())
      let yearTotalText = `支出 ${yearExpense.toFixed(2)} / 收入 ${yearIncome.toFixed(2)}`
      if (yb) {
        const yearRemaining = Number(yb.totalBudget) - yearExpense
        yearTotalText += ` / 预算剩余 ${yearRemaining.toFixed(2)} / 余额 ${(yearRemaining + yearIncome).toFixed(2)}`
      } else {
        yearTotalText += ` / 结余 ${(yearIncome - yearExpense).toFixed(2)}`
      }
      addRow(['', '', '', '合计', '', '', yearTotalText])
      merge(rows.length - 1, 3, 4)
      addRow(['', '', '', '总笔数', '', '', `${allBills.length} 笔`])
      merge(rows.length - 1, 3, 4)

    } else if (viewMode.value === 'month') {
      // ===== 月度：标题 → 预算概览 → 按日 → 月度汇总 =====
      addRow([`${y}年${Number(m)}月账单明细`]);
      merge(0, 0, 6)
      addRow([`导出时间: ${new Date().toLocaleString('zh-CN')}`]);
      merge(1, 0, 6)
      addRow([])

      const {expense, income} = calcGroupTotals(allBills)
      const mBudget = getEffectiveMonthBudget(Number(m))

      // 月度汇总概览
      let monthSummary = `月度汇总    支出: ${expense.toFixed(2)}元  收入: ${income.toFixed(2)}元  共${allBills.length}笔`
      if (mBudget > 0) {
        const remaining = mBudget - expense
        monthSummary += `  预算: ${mBudget.toFixed(2)}元  预算剩余: ${remaining.toFixed(2)}元  余额: ${(remaining + income).toFixed(2)}元`
        if (yb) monthSummary += `  (年预算${Number(yb.totalBudget).toFixed(2)}÷12)`
      } else {
        monthSummary += `  结余: ${(income - expense).toFixed(2)}元`
      }
      const sh = addRow(makeSectionHeader(monthSummary))
      merge(sh, 0, 6)
      addRow([])

      addRow(makeColHeader())

      const dayGroups = groupByDay(allBills)
      for (const group of dayGroups) {
        for (const b of group.bills) addRow(billToRow(b))
        const dt = calcGroupTotals(group.bills)
        const dr = addRow(['', '', '', `${group.date} ${WEEK_NAMES[new Date(group.date).getDay()]} 小计`, '', '', `支出 ${dt.expense.toFixed(2)} / 收入 ${dt.income.toFixed(2)}`])
        merge(dr, 3, 4)
      }

      addRow([])
      let monthTotalText = `支出 ${expense.toFixed(2)} / 收入 ${income.toFixed(2)}`
      if (mBudget > 0) {
        const remaining = mBudget - expense
        monthTotalText += ` / 预算剩余 ${remaining.toFixed(2)} / 余额 ${(remaining + income).toFixed(2)}`
      } else {
        monthTotalText += ` / 结余 ${(income - expense).toFixed(2)}`
      }
      const fh = addRow(['', '', '', '月度合计', '', '', monthTotalText])
      merge(fh, 3, 4)

    } else {
      // ===== 日导出 =====
      addRow([`${start} 账单明细`]);
      merge(0, 0, 6)
      addRow([`导出时间: ${new Date().toLocaleString('zh-CN')}`]);
      merge(1, 0, 6)
      addRow([])

      const {expense, income} = calcGroupTotals(allBills)
      const sh = addRow(makeSectionHeader(`当日汇总    支出: ${expense.toFixed(2)}元  收入: ${income.toFixed(2)}元  结余: ${(income - expense).toFixed(2)}元  共${allBills.length}笔`))
      merge(sh, 0, 6)
      addRow([])

      addRow(makeColHeader())
      for (const b of allBills) addRow(billToRow(b))

      addRow([])
      const fh = addRow(['', '', '', '当日合计', '', '', `支出 ${expense.toFixed(2)} / 收入 ${income.toFixed(2)} / 结余 ${(income - expense).toFixed(2)}`])
      merge(fh, 3, 4)
    }

    // 生成 Excel
    const ws = XLSX.utils.aoa_to_sheet(rows)
    ws['!merges'] = merges
    ws['!cols'] = [
      {wch: 14},  // 日期
      {wch: 8},   // 星期
      {wch: 8},   // 类型
      {wch: 14},  // 分类
      {wch: 10},  // 支付方式
      {wch: 14},  // 金额
      {wch: 40},  // 备注（加宽，放预算汇总信息）
    ]

    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, '账单明细')
    XLSX.writeFile(wb, filename)
    showToast('导出成功')
  } catch (e) {
    console.error('导出失败', e)
    showToast('导出失败')
  }
}

async function handleSwipeDelete(id) {
  try {
    await showDialog({title: '确认删除', message: '删除后无法恢复'})
  } catch {
    return
  }
  try {
    await deleteBill(id)
    showToast('已删除')
    fetchBills()
  } catch (e) {
    showToast('删除失败')
  }
}

function toggleSelect(id) {
  const idx = selectedIds.value.indexOf(id)
  if (idx >= 0) selectedIds.value.splice(idx, 1)
  else selectedIds.value.push(id)
}

async function fetchBills() {
  loading.value = true
  try {
    const y = selYear.value;
    const m = String(selMonth.value).padStart(2, '0')
    let start, end
    if (viewMode.value === 'year') {
      start = `${y}-01-01`;
      end = `${y}-12-31`
    } else if (viewMode.value === 'day') {
      start = end = `${y}-${m}-${String(selDay.value).padStart(2, '0')}`
    } else {
      start = `${y}-${m}-01`;
      end = monthEndDateStr(y, Number(m))
    }
    const params = {userId: user.id, recordDateStart: start, recordDateEnd: end, pageSize: 999999}
    if (keyword.value) params.remarkFuzzy = keyword.value
    bills.value = await loadBills(params)
    // 加载预算
    try {
      yearBudget.value = getYearBudget(user.id, selYear.value) || null
    } catch {
      yearBudget.value = null
    }
    if (viewMode.value === 'month') {
      try {
        budget.value = getBudget(user.id, selYear.value, selMonth.value) || null
      } catch {
        budget.value = null
      }
    } else {
      budget.value = null
    }
  } catch (e) {
    showToast('加载失败')
  } finally {
    loading.value = false;
    refreshing.value = false
  }
}

async function fetchCategories() {
  try {
    categories.value = await loadCategories({pageSize: 200})
  } catch (e) { /* ignore */
  }
}

async function handleBatchDelete() {
  if (!selectedIds.value.length) return
  try {
    await showDialog({title: '确认删除', message: `确认删除 ${selectedIds.value.length} 条记录？`})
  } catch {
    return
  }
  deleting.value = true
  try {
    await deleteBatchBills(selectedIds.value, user.id)
    showToast(`已删除 ${selectedIds.value.length} 条`)
    exitBatchMode()
    fetchBills()
  } catch (e) {
    showToast('删除失败')
  } finally {
    deleting.value = false
  }
}

function onRefresh() {
  fetchBills()
}

function goDetail(id) {
  router.push(`/bill/${id}`)
}

onMounted(() => {
  user = getUserInfo()
  if (!user) return
  fetchBills()
  fetchCategories()
})
</script>

<style scoped>
.home-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #f5f6f8;
  overflow: hidden;
  overscroll-behavior: none;
}

.home-header {
  display: flex;
  align-items: center;
  padding: 6px 8px;
  background: #fff;
  flex-shrink: 0;
  user-select: none;
  -webkit-user-select: none;
  gap: 4px;
}

.view-toggle {
  display: flex;
  background: #f0f0f0;
  border-radius: 16px;
  overflow: hidden;
  flex-shrink: 0;
}

.view-toggle span {
  padding: 4px 10px;
  font-size: 13px;
  cursor: pointer;
  transition: all .25s;
}

.view-toggle span.active {
  background: #667eea;
  color: #fff;
  border-radius: 16px;
}

.date-nav {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 1;
  justify-content: center;
}

.date-text {
  font-size: 13px;
  font-weight: bold;
  min-width: 80px;
  text-align: center;
}

.header-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

.action-btn {
  font-size: 12px;
  color: #667eea;
  padding: 4px 6px;
  cursor: pointer;
  white-space: nowrap;
}

.budget-bar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  margin: 0 12px;
}

.budget-bar .van-progress {
  flex: 1;
}

.budget-bar-label {
  font-size: 12px;
  white-space: nowrap;
}

.summary-bar {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  padding: 14px;
  margin: 8px 12px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  border-radius: 12px;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}

.summary-item {
  text-align: center;
}

.summary-item .label {
  font-size: 12px;
  opacity: .85;
  margin-bottom: 2px;
}

.summary-item .value {
  font-size: 18px;
  font-weight: bold;
}

.summary-item .value.expense {
  color: #ffb3b3;
}

.summary-item .value.income {
  color: #b3ffb3;
}

.bill-scroll-area {
  flex: 1;
  overflow-y: auto;
  padding: 8px 12px 120px;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: #ccc transparent;
}

.bill-group {
  margin-bottom: 10px;
}

.bill-date-header {
  font-size: 13px;
  color: #999;
  padding: 4px 0;
}

.cat-icon {
  font-size: 22px;
  margin-right: 10px;
}

.search-bar {
  flex-shrink: 0;
}

.search-bar .van-search {
  padding: 4px 12px;
}

/* 骨架屏 */
.skeleton-list {
  padding: 12px;
}

.skeleton-item {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  margin-bottom: 8px;
  background: #fff;
  border-radius: 8px;
}

.skel-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: #eee;
  animation: skelShimmer 1.5s infinite;
}

.skel-text {
  flex: 1;
  margin-left: 12px;
}

.skel-line {
  height: 12px;
  border-radius: 4px;
  background: #eee;
  margin-bottom: 6px;
  animation: skelShimmer 1.5s infinite;
}

.skel-line.w60 {
  width: 60%;
}

.skel-line.w40 {
  width: 40%;
}

.skel-amount {
  width: 48px;
  height: 16px;
  border-radius: 4px;
  background: #eee;
  animation: skelShimmer 1.5s infinite;
}

@keyframes skelShimmer {

  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: .4;
  }
}

.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 50px;
  z-index: 100;
  padding: 10px 16px 12px;
  background: #fff;
  box-shadow: 0 -2px 8px rgba(0, 0, 0, .06);
}
</style>
