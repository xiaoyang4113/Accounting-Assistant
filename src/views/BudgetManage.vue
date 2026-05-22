<template>
  <div class="safe-bottom">
    <van-nav-bar left-arrow left-text="返回" title="预算管理" @click-left="$router.back()"/>
    <div class="page-container">
      <!-- 年/月预算切换 -->
      <div class="mode-toggle">
        <span :class="{ active: budgetMode === 'month' }" @click="switchMode('month')">月预算</span>
        <span :class="{ active: budgetMode === 'year' }" @click="switchMode('year')">年预算</span>
      </div>

      <!-- 日期切换 -->
      <div style="display:flex;align-items:center;justify-content:center;gap:12px;margin-bottom:20px;">
        <van-icon name="arrow-left" @click="prevPeriod"/>
        <span style="font-size:16px;font-weight:bold;">
          {{ budgetMode === 'year' ? budgetYear + '年' : budgetYear + '年 ' + budgetMonth + '月' }}
        </span>
        <van-icon name="arrow" @click="nextPeriod"/>
      </div>

      <!-- 月预算模式 -->
      <template v-if="budgetMode === 'month'">
        <!-- 年预算已设 → 显示派生月预算（只读） -->
        <template v-if="yearBudget">
          <van-cell-group inset>
            <van-cell center title="月度预算（源自年度预算）">
              <template #value>
                <span style="font-size:20px;font-weight:bold;color:#667eea;">
                  ¥{{ (Number(yearBudget.totalBudget) / 12).toFixed(2) }}
                </span>
              </template>
            </van-cell>
            <van-cell center title="年度总预算">
              <template #value>
                <span style="color:#999;">¥{{ yearBudget.totalBudget }}</span>
              </template>
            </van-cell>
          </van-cell-group>
          <div class="tip-text">已设年度预算，月预算自动按 12 等分计算</div>
        </template>

        <!-- 无年预算 → 正常月预算 -->
        <template v-else>
          <van-cell-group inset>
            <van-cell center title="月度总预算">
              <template #value>
                <span v-if="monthlyBudget"
                      style="font-size:20px;font-weight:bold;color:#667eea;">¥{{ monthlyBudget.totalBudget }}</span>
                <span v-else style="color:#999;">未设置</span>
              </template>
            </van-cell>
          </van-cell-group>

          <div style="margin:20px 16px 0;">
            <van-button block round type="primary" @click="openBudgetPopup">
              {{ monthlyBudget ? '修改预算' : '设置预算' }}
            </van-button>
          </div>
          <div v-if="monthlyBudget" style="margin:8px 16px 0;">
            <van-button block plain round type="danger" @click="handleDelete">
              删除预算
            </van-button>
          </div>
        </template>
      </template>

      <!-- 年预算模式 -->
      <template v-else>
        <van-cell-group inset>
          <van-cell center title="年度总预算">
            <template #value>
              <span v-if="yearBudget" style="font-size:20px;font-weight:bold;color:#667eea;">¥{{
                  yearBudget.totalBudget
                }}</span>
              <span v-else style="color:#999;">未设置</span>
            </template>
          </van-cell>
          <van-cell v-if="yearBudget" center title="折合月预算">
            <template #value>
              <span style="color:#999;">¥{{ (Number(yearBudget.totalBudget) / 12).toFixed(2) }}/月</span>
            </template>
          </van-cell>
        </van-cell-group>

        <div style="margin:20px 16px 0;">
          <van-button block round type="primary" @click="openBudgetPopup">
            {{ yearBudget ? '修改预算' : '设置预算' }}
          </van-button>
        </div>
        <div v-if="yearBudget" style="margin:8px 16px 0;">
          <van-button block plain round type="danger" @click="handleDelete">
            删除预算
          </van-button>
        </div>
        <div v-if="monthlyBudget && !yearBudget" class="tip-text">
          设定年预算后将自动清除已有的月预算
        </div>
      </template>
    </div>

    <!-- 预算弹窗 -->
    <van-popup v-model:show="showPopup" :style="{ height: '40%' }" position="bottom" round>
      <div style="padding:20px;">
        <h4 style="text-align:center;margin-bottom:16px;">
          {{
            budgetMode === 'year'
                ? (yearBudget ? '修改年度预算' : '设置年度预算')
                : (monthlyBudget ? '修改月度预算' : '设置月度预算')
          }}
        </h4>
        <van-field v-model="totalBudgetInput" input-align="right" label="金额"
                   placeholder="请输入预算金额" style="margin-bottom:16px;" type="number">
          <template #extra>元</template>
        </van-field>
        <van-button :loading="saving" block round type="primary" @click="handleSave">保存</van-button>
      </div>
    </van-popup>
  </div>
</template>

<script setup>
import {onMounted, ref} from 'vue'
import {showDialog, showToast} from 'vant'
import {
  addBudget,
  addYearBudget,
  deleteBudget,
  deleteYearBudget,
  getBudget,
  getYearBudget,
  updateBudget,
  updateYearBudget
} from '@/db/budgets'
import {getUserInfo} from '@/utils/storage'

const now = new Date()
const budgetMode = ref('month')
const budgetYear = ref(now.getFullYear())
const budgetMonth = ref(now.getMonth() + 1)
const monthlyBudget = ref(null)
const yearBudget = ref(null)
const showPopup = ref(false)
const totalBudgetInput = ref('')
const saving = ref(false)

function switchMode(mode) {
  budgetMode.value = mode
  fetchBudget()
}

function prevPeriod() {
  if (budgetMode.value === 'year') {
    budgetYear.value--
  } else {
    if (budgetMonth.value === 1) {
      budgetYear.value--;
      budgetMonth.value = 12
    } else budgetMonth.value--
  }
  fetchBudget()
}

function nextPeriod() {
  if (budgetMode.value === 'year') {
    budgetYear.value++
  } else {
    if (budgetMonth.value === 12) {
      budgetYear.value++;
      budgetMonth.value = 1
    } else budgetMonth.value++
  }
  fetchBudget()
}

function fetchBudget() {
  try {
    const userId = getUserInfo()?.id
    if (!userId) {
      monthlyBudget.value = null;
      yearBudget.value = null;
      return
    }
    yearBudget.value = getYearBudget(userId, budgetYear.value) || null
    monthlyBudget.value = getBudget(userId, budgetYear.value, budgetMonth.value) || null
  } catch {
    monthlyBudget.value = null;
    yearBudget.value = null
  }
}

function openBudgetPopup() {
  console.log('openBudgetPopup called, budgetMode:', budgetMode.value)
  if (budgetMode.value === 'year') {
    totalBudgetInput.value = yearBudget.value ? String(yearBudget.value.totalBudget) : ''
  } else {
    totalBudgetInput.value = monthlyBudget.value ? String(monthlyBudget.value.totalBudget) : ''
  }
  console.log('Setting showPopup to true')
  showPopup.value = true
}

async function handleSave() {
  const v = Number(totalBudgetInput.value)
  if (!v || v <= 0) {
    showToast('请输入有效金额');
    return
  }
  saving.value = true
  try {
    const u = getUserInfo()
    if (!u) {
      showToast('请先登录');
      return
    }
    const userId = u.id
    if (budgetMode.value === 'year') {
      if (yearBudget.value) {
        updateYearBudget(yearBudget.value.id, {totalBudget: v})
      } else {
        addYearBudget({userId, budgetYear: budgetYear.value, totalBudget: v})
      }
    } else {
      if (monthlyBudget.value) {
        updateBudget(monthlyBudget.value.id, {totalBudget: v})
      } else {
        addBudget({userId, budgetYear: budgetYear.value, budgetMonth: budgetMonth.value, totalBudget: v})
      }
    }
    showToast('已保存')
    showPopup.value = false
    fetchBudget()
  } catch (e) {
    console.error('保存预算失败:', e)
    showToast('保存失败: ' + (e.message || '未知错误'))
  } finally {
    saving.value = false
  }
}

async function handleDelete() {
  const label = budgetMode.value === 'year' ? '年度' : '月度'
  try {
    await showDialog({title: '确认删除', message: `删除${label}预算？`})
  } catch {
    return
  }
  try {
    if (budgetMode.value === 'year') {
      deleteYearBudget(yearBudget.value.id)
      yearBudget.value = null
    } else {
      deleteBudget(monthlyBudget.value.id)
      monthlyBudget.value = null
    }
    showToast('已删除')
  } catch (e) {
    showToast('删除失败')
  }
}

onMounted(fetchBudget)
</script>

<style scoped>
.mode-toggle {
  display: flex;
  justify-content: center;
  gap: 0;
  margin-bottom: 20px;
  background: #f0f0f0;
  border-radius: 16px;
  overflow: hidden;
  width: fit-content;
  margin-left: auto;
  margin-right: auto;
}

.mode-toggle span {
  padding: 6px 24px;
  font-size: 14px;
  cursor: pointer;
  transition: all .25s;
}

.mode-toggle span.active {
  background: #667eea;
  color: #fff;
  border-radius: 16px;
}

.tip-text {
  text-align: center;
  padding: 12px 16px;
  font-size: 13px;
  color: #999;
}
</style>
