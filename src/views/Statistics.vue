<template>
  <div class="stat-page">
    <!-- 日/月切换 -->
    <div class="stat-header">
      <div class="view-toggle">
        <span :class="{ active: viewMode === 'day' }" @click="switchToDay">日</span>
        <span :class="{ active: viewMode === 'month' }" @click="viewMode = 'month'; fetchData()">月</span>
        <span :class="{ active: viewMode === 'year' }" @click="viewMode = 'year'; fetchData()">年</span>
      </div>
      <div class="date-nav">
        <van-icon name="arrow-left" size="16" @click="prevDate"/>
        <span class="date-text" @click="showDayPicker = true">{{ displayDate }}</span>
        <van-icon name="arrow" size="16" @click="nextDate"/>
      </div>
    </div>

    <van-popup v-model:show="showDayPicker" position="bottom">
      <van-date-picker
          v-model="pickedDay" :max-date="maxDate" :min-date="minDate"
          title="选择日期" @cancel="showDayPicker = false" @confirm="onDayConfirm"
      />
    </van-popup>

    <div class="stat-scroll-area">
      <div v-if="loading" class="skeleton-stats">
        <div class="skel-summary"></div>
        <div class="skel-chart"></div>
        <div class="skel-chart"></div>
      </div>

      <template v-else>
        <!-- 收支概览 -->
        <div class="summary-bar">
          <div class="summary-item">
            <div class="label">支出</div>
            <div class="value expense">¥{{ expense.toFixed(2) }}</div>
          </div>
          <div class="summary-item">
            <div class="label">收入</div>
            <div class="value income">¥{{ income.toFixed(2) }}</div>
          </div>
          <template v-if="effectiveBudget && viewMode !== 'day'">
            <div class="summary-item">
              <div class="label">预算剩余</div>
              <div :class="budgetRemaining >= 0 ? 'income' : 'expense'" class="value">¥{{
                  budgetRemaining.toFixed(2)
                }}
              </div>
            </div>
            <div class="summary-item">
              <div class="label">余额</div>
              <div class="value">¥{{ totalBalance }}</div>
            </div>
          </template>
          <template v-else>
            <div class="summary-item">
              <div class="label">结余</div>
              <div :class="(income - expense) < 0 ? 'expense' : 'income'" class="value">¥{{ totalBalance }}</div>
            </div>
          </template>
        </div>

        <!-- 预算进度条（月/年视图） -->
        <div v-if="viewMode !== 'day'" class="budget-bar">
          <template v-if="effectiveBudget">
            <div class="budget-row">
              <span>{{ budgetLabel }} ¥{{ Number(effectiveBudget.totalBudget).toFixed(2) }}</span>
              <span :class="budgetRemaining >= 0 ? 'green' : 'red'">
                {{ budgetRemaining >= 0 ? '剩余' : '超支' }} ¥{{ Math.abs(budgetRemaining).toFixed(2) }}
              </span>
            </div>
            <van-progress :percentage="budgetPercent" :stroke-color="budgetRemaining >= 0 ? '#07c160' : '#ee0a24'"
                          track-color="#f5f5f5"/>
          </template>
          <div v-else class="no-budget-tip" @click="$router.push('/budget')">
            💡 设置{{ viewMode === 'year' ? '年度' : '本月' }}预算，追踪花费 →
          </div>
        </div>

        <!-- 趋势折线图（月/年视图） -->
        <div v-if="viewMode !== 'day' && trendData.length" class="chart-section">
          <h4>{{ viewMode === 'year' ? '每月收支走势' : '每日收支走势' }}</h4>
          <v-chart :option="trendOption" autoresize style="height:280px;"/>
        </div>

        <!-- 支出饼图 -->
        <div v-if="expenseCats.length" class="chart-section">
          <h4>支出分类</h4>
          <v-chart :option="expensePieOption" autoresize style="height:260px;"/>
          <van-cell-group inset style="margin-top:8px;">
            <van-cell v-for="(cat, i) in expenseCats" :key="cat.categoryId" center>
              <template #icon>
                <span :style="{ background: expenseColors[i] }" class="color-dot"></span>
                <span style="font-size:20px;margin-right:8px;">{{ cat.categoryIcon }}</span>
              </template>
              <template #title><span>{{ cat.categoryName }}</span></template>
              <template #label>
                <van-progress :percentage="cat.percent" :stroke-color="expenseColors[i]" track-color="#f5f5f5"/>
              </template>
              <template #value>
                <span class="amount-expense" style="font-size:13px;">¥{{ Number(cat.totalAmount).toFixed(2) }}</span>
                <span style="font-size:11px;color:#999;margin-left:4px;">{{ cat.percent }}%</span>
              </template>
            </van-cell>
          </van-cell-group>
        </div>

        <div v-if="incomeCats.length" class="chart-section">
          <h4>收入来源</h4>
          <v-chart :option="incomePieOption" autoresize style="height:260px;"/>
          <van-cell-group inset style="margin-top:8px;">
            <van-cell v-for="(cat, i) in incomeCats" :key="cat.categoryId" center>
              <template #icon>
                <span :style="{ background: incomeColors[i] }" class="color-dot"></span>
                <span style="font-size:20px;margin-right:8px;">{{ cat.categoryIcon }}</span>
              </template>
              <template #title><span>{{ cat.categoryName }}</span></template>
              <template #label>
                <van-progress :percentage="cat.percent" :stroke-color="incomeColors[i]" track-color="#f5f5f5"/>
              </template>
              <template #value>
                <span class="amount-income" style="font-size:13px;">¥{{ Number(cat.totalAmount).toFixed(2) }}</span>
                <span style="font-size:11px;color:#999;margin-left:4px;">{{ cat.percent }}%</span>
              </template>
            </van-cell>
          </van-cell-group>
        </div>

        <div v-if="!expenseCats.length && !incomeCats.length" class="empty-state">
          <van-icon name="chart-trending-o"/>
          <p>{{ viewMode === 'year' ? '今年暂无数据' : '暂无数据' }}</p>
        </div>
      </template>
    </div>

    <van-tabbar v-model="activeTab" route>
      <van-tabbar-item icon="balance-o" to="/">账单</van-tabbar-item>
      <van-tabbar-item icon="chart-trending-o" to="/statistics">统计</van-tabbar-item>
      <van-tabbar-item icon="gold-coin-o" to="/budget">预算</van-tabbar-item>
      <van-tabbar-item icon="contact-o" to="/profile">我的</van-tabbar-item>
    </van-tabbar>
  </div>
</template>

<script setup>
import {computed, onMounted, ref} from 'vue'
import {use} from 'echarts/core'
import {LineChart, PieChart} from 'echarts/charts'
import {GridComponent, LegendComponent, TitleComponent, TooltipComponent} from 'echarts/components'
import {CanvasRenderer} from 'echarts/renderers'
import VChart from 'vue-echarts'
import {getDailyTrend, getMonthlyStats, getMonthlyTrend, getYearlyStats} from '@/db/statistics'
import {getBudget, getYearBudget} from '@/db/budgets'
import {getUserInfo} from '@/utils/storage'
import {showToast} from 'vant'

use([PieChart, LineChart, TitleComponent, TooltipComponent, LegendComponent, GridComponent, CanvasRenderer])

const activeTab = ref(1)
const now = new Date()
const viewMode = ref('day')
const selYear = ref(now.getFullYear())
const selMonth = ref(now.getMonth() + 1)
const selDay = ref(now.getDate())
const showDayPicker = ref(false)
const pickedDay = ref([now.getFullYear(), now.getMonth() + 1, now.getDate()])
const minDate = new Date(2020, 0, 1)
const maxDate = new Date(2099, 11, 31)

const loading = ref(false)
const expenseCats = ref([])
const incomeCats = ref([])
const expense = ref(0)
const income = ref(0)
const budget = ref(null)
const yearBudget = ref(null)
const trendData = ref([])

const displayDate = computed(() => {
  if (viewMode.value === 'year') return `${selYear.value}年`
  if (viewMode.value === 'day')
    return `${selYear.value}-${String(selMonth.value).padStart(2, '0')}-${String(selDay.value).padStart(2, '0')}`
  return `${selYear.value}年 ${selMonth.value}月`
})

const effectiveBudget = computed(() => {
  if (viewMode.value === 'year') return yearBudget.value
  if (yearBudget.value) return {totalBudget: Number(yearBudget.value.totalBudget) / 12}
  return budget.value
})
const budgetLabel = computed(() => {
  if (viewMode.value === 'year') return '年度预算'
  if (yearBudget.value) return '月预算（年预算/12）'
  return '月预算'
})
const budgetPercent = computed(() => {
  if (!effectiveBudget.value) return 0
  const t = Number(effectiveBudget.value.totalBudget) || 0
  return t <= 0 ? 0 : Math.min(100, Math.round(expense.value / t * 100))
})
const budgetRemaining = computed(() => {
  if (!effectiveBudget.value) return 0
  return (Number(effectiveBudget.value.totalBudget) || 0) - expense.value
})
const totalBalance = computed(() => {
  if (effectiveBudget.value) return (budgetRemaining.value + income.value).toFixed(2)
  return (income.value - expense.value).toFixed(2)
})

const COLORS = ['#5470c6', '#ee6666', '#91cc75', '#fac858', '#73c0de', '#fc8452', '#3ba272', '#9a60b4', '#ea7ccc', '#48b8d0', '#f18a9b', '#82cc9c']

const expenseColors = computed(() => expenseCats.value.map((_, i) => COLORS[i % COLORS.length]))
const incomeColors = computed(() => incomeCats.value.map((_, i) => COLORS[i % COLORS.length]))

function buildPieOption(data, colors) {
  const total = data.reduce((s, d) => s + Number(d.totalAmount), 0) || 1
  const threshold = total * 0.02 // 低于 2% 的合并
  const visible = []
  const small = []
  for (const d of data) {
    if (Number(d.totalAmount) >= threshold) visible.push(d)
    else small.push(d)
  }
  const items = visible.map((d, i) => ({
    name: d.categoryName,
    value: Number(d.totalAmount),
    itemStyle: {color: colors[i]}
  }))
  if (small.length > 0) {
    items.push({
      name: '其他',
      value: small.reduce((s, d) => s + Number(d.totalAmount), 0),
      itemStyle: {color: '#c0c4cc'}
    })
  }

  return {
    tooltip: {trigger: 'item', formatter: '{b}: ¥{c} ({d}%)', confine: true},
    legend: {orient: 'horizontal', bottom: 0, left: 'center', textStyle: {fontSize: 10}, itemWidth: 8, itemHeight: 8},
    series: [{
      type: 'pie', radius: ['38%', '58%'], center: ['50%', '45%'],
      itemStyle: {borderRadius: 4, borderColor: '#fff', borderWidth: 2},
      label: {
        show: true, position: 'outside',
        formatter: p => p.percent < 4 ? '' : '{b|' + p.name + '}\n{per|' + p.percent.toFixed(1) + '%}',
        rich: {b: {fontSize: 11}, per: {fontSize: 11, fontWeight: 'bold'}}
      },
      emphasis: {label: {fontSize: 14, fontWeight: 'bold'}},
      data: items
    }]
  }
}

const expensePieOption = computed(() => buildPieOption(expenseCats.value, expenseColors.value))
const incomePieOption = computed(() => buildPieOption(incomeCats.value, incomeColors.value))

const trendOption = computed(() => {
  const isYear = viewMode.value === 'year'
  const xData = trendData.value.map(d => isYear ? d.month.substring(5) + '月' : d.date.substring(5))
  return {
    tooltip: {trigger: 'axis', confine: true},
    grid: {left: 48, right: 16, top: 16, bottom: 24},
    xAxis: {type: 'category', data: xData, axisLabel: {fontSize: 10}},
    yAxis: {type: 'value', axisLabel: {fontSize: 10}},
    series: [
      {
        name: '支出', type: 'line', data: trendData.value.map(d => Number(d.expense)),
        smooth: true, lineStyle: {color: '#ee0a24', width: 2}, itemStyle: {color: '#ee0a24'},
        symbol: 'circle', symbolSize: 4
      },
      {
        name: '收入', type: 'line', data: trendData.value.map(d => Number(d.income)),
        smooth: true, lineStyle: {color: '#07c160', width: 2}, itemStyle: {color: '#07c160'},
        symbol: 'circle', symbolSize: 4
      }
    ]
  }
})

function switchToDay() {
  viewMode.value = 'day'
  selYear.value = now.getFullYear();
  selMonth.value = now.getMonth() + 1;
  selDay.value = now.getDate()
  fetchData()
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
  fetchData()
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
  fetchData()
}

function onDayConfirm({selectedValues}) {
  selYear.value = selectedValues[0];
  selMonth.value = selectedValues[1];
  selDay.value = selectedValues[2]
  showDayPicker.value = false
  fetchData()
}

async function fetchData() {
  loading.value = true
  try {
    const user = getUserInfo()
    const userId = user ? user.id : 0

    if (viewMode.value === 'year') {
      const stats = getYearlyStats(userId, selYear.value)
      if (stats) {
        expense.value = Number(stats.totalExpense) || 0
        income.value = Number(stats.totalIncome) || 0
        expenseCats.value = stats.expenseByCategory || []
        incomeCats.value = stats.incomeByCategory || []
      }
      try {
        yearBudget.value = getYearBudget(userId, selYear.value) || null
      } catch {
        yearBudget.value = null
      }
      budget.value = null
      try {
        trendData.value = getMonthlyTrend(userId, selYear.value) || []
      } catch {
        trendData.value = []
      }
    } else {
      const dayParam = viewMode.value === 'day' ? selDay.value : undefined
      const stats = getMonthlyStats(userId, selYear.value, selMonth.value, dayParam)
      if (stats) {
        expense.value = Number(stats.totalExpense) || 0
        income.value = Number(stats.totalIncome) || 0
        expenseCats.value = stats.expenseByCategory || []
        incomeCats.value = stats.incomeByCategory || []
      }
      if (viewMode.value === 'month') {
        try {
          yearBudget.value = getYearBudget(userId, selYear.value) || null
        } catch {
          yearBudget.value = null
        }
        try {
          budget.value = getBudget(userId, selYear.value, selMonth.value) || null
        } catch {
          budget.value = null
        }
        try {
          trendData.value = getDailyTrend(userId, selYear.value, selMonth.value) || []
        } catch {
          trendData.value = []
        }
      } else {
        budget.value = null
        yearBudget.value = null
        trendData.value = []
      }
    }
  } catch (e) {
    showToast('加载失败')
  } finally {
    loading.value = false
  }
}

onMounted(fetchData)
</script>

<style scoped>
.stat-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #f5f6f8;
  overflow: hidden;
  overscroll-behavior: none;
  touch-action: manipulation;
}

.stat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 16px;
  background: #fff;
  flex-shrink: 0;
  user-select: none;
  -webkit-user-select: none;
}

.view-toggle {
  display: flex;
  background: #f0f0f0;
  border-radius: 16px;
  overflow: hidden;
}

.view-toggle span {
  padding: 5px 16px;
  font-size: 14px;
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
  gap: 8px;
}

.date-text {
  font-size: 14px;
  font-weight: bold;
  min-width: 100px;
  text-align: center;
}

.stat-scroll-area {
  flex: 1;
  overflow-y: auto;
  padding: 12px 12px 70px;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: #ccc transparent;
}

.summary-bar {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  padding: 14px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  border-radius: 12px;
  margin-bottom: 12px;
  animation: fadeInUp .4s ease;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}

.summary-item {
  text-align: center;
}

.summary-item .label {
  font-size: 11px;
  opacity: .85;
  margin-bottom: 2px;
}

.summary-item .value {
  font-size: 17px;
  font-weight: bold;
}

.summary-item .value.expense {
  color: #ffb3b3;
}

.summary-item .value.income {
  color: #b3ffb3;
}

.budget-bar {
  margin-bottom: 16px;
}

.budget-row {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  margin-bottom: 6px;
}

.budget-row .green {
  color: #07c160;
}

.budget-row .red {
  color: #ee0a24;
  font-weight: bold;
}

.no-budget-tip {
  text-align: center;
  padding: 12px;
  font-size: 14px;
  margin-bottom: 12px;
  color: #667eea;
}

.chart-section {
  margin-bottom: 20px;
  animation: fadeInUp .5s ease;
}

.chart-section h4 {
  margin-bottom: 8px;
  font-size: 15px;
}

.color-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 3px;
  margin-right: 6px;
  flex-shrink: 0;
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.skeleton-stats {
  padding: 12px;
}

.skel-summary {
  height: 100px;
  border-radius: 12px;
  background: #eee;
  animation: skelShimmer 1.5s infinite;
  margin-bottom: 16px;
}

.skel-chart {
  height: 240px;
  border-radius: 12px;
  background: #eee;
  animation: skelShimmer 1.5s infinite;
  margin-bottom: 16px;
}

@keyframes skelShimmer {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: .4;
  }
}
</style>
