<template>
  <div>
    <van-nav-bar left-arrow left-text="返回" title="编辑账单" @click-left="$router.back()"/>
    <div v-if="bill" class="page-container">
      <!-- 类型切换 -->
      <div style="display:flex;justify-content:center;margin-bottom:20px;">
        <van-button :type="bill.type === 1 ? 'primary' : 'default'" style="border-radius:20px 0 0 20px;width:100px;"
                    @click="bill.type = 1">支出
        </van-button>
        <van-button :type="bill.type === 2 ? 'primary' : 'default'" style="border-radius:0 20px 20px 0;width:100px;"
                    @click="bill.type = 2">收入
        </van-button>
      </div>

      <!-- 分类 — 点击弹出 -->
      <van-field
          is-link label="分类" readonly
          @click="showCatPopup = true"
      >
        <template #input>
          <span style="font-size:18px;margin-right:4px;">{{ getCatIcon(bill.categoryId) }}</span>
          <span>{{ getCatName(bill.categoryId) }}</span>
        </template>
      </van-field>
      <van-popup v-model:show="showCatPopup" :style="{ height: '60%' }" position="bottom" round>
        <div class="cat-popup">
          <div class="cat-popup-title">选择分类</div>
          <div class="cat-popup-grid">
            <div
                v-for="cat in filteredCategories" :key="cat.id"
                :class="['cat-item', { active: bill.categoryId === cat.id }]"
                @click="selectCat(cat)"
            >
              <span class="cat-item-icon">{{ cat.icon || '📦' }}</span>
              <span class="cat-item-name">{{ cat.name }}</span>
            </div>
          </div>
        </div>
      </van-popup>

      <van-field v-model="bill.amount" input-align="right" label="金额" placeholder="0.00" type="number"/>

      <van-field v-model="dateStr" is-link label="日期" readonly @click="showDatePicker = true"/>
      <van-popup v-model:show="showDatePicker" position="bottom">
        <van-date-picker v-model="pickedDate" @cancel="showDatePicker = false" @confirm="onDateConfirm"/>
      </van-popup>

      <van-field v-model="paymentText" is-link label="支付方式" readonly @click="showPaymentPicker = true"/>
      <van-popup v-model:show="showPaymentPicker" position="bottom">
        <van-picker :columns="paymentColumns" @cancel="showPaymentPicker = false" @confirm="onPaymentConfirm"/>
      </van-popup>

      <van-field v-model="bill.remark" label="备注" placeholder="写点备注..."/>

      <div style="margin-top:24px;">
        <van-button :loading="submitting" block round type="primary" @click="handleUpdate">保存修改</van-button>
      </div>
    </div>
    <div v-else class="empty-state">
      <van-loading/>
    </div>
  </div>
</template>

<script setup>
import {computed, onMounted, ref, watch} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {showToast} from 'vant'
import {getBillById, updateBill} from '@/db/bills'
import {getCategoryName, loadCategories} from '@/db/categories'
import {PAYMENT_COLUMNS, paymentLabel, sortCategoriesByMeal, toLocalDateTimeStr, validateAmount} from '@/utils/helpers'

const route = useRoute()
const router = useRouter()
const bill = ref(null)
const categories = ref([])
const dateStr = ref('')
const showDatePicker = ref(false)
const pickedDate = ref([])
const paymentText = ref('')
const paymentMethod = ref(2)
const showPaymentPicker = ref(false)
const submitting = ref(false)
const showCatPopup = ref(false)

function getCatName(id) {
  return getCategoryName(id)
}

function getCatIcon(id) {
  const c = categories.value.find(x => x.id === id);
  return c ? c.icon || '📦' : '📦'
}

function selectCat(cat) {
  bill.value.categoryId = cat.id;
  showCatPopup.value = false
}

const paymentColumns = PAYMENT_COLUMNS
const filteredCategories = computed(() => {
  const list = categories.value.filter(c => c.type === (bill.value?.type || 1))
  return sortCategoriesByMeal(list)
})

function onDateConfirm({selectedValues}) {
  const [y, m, d] = selectedValues
  dateStr.value = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  showDatePicker.value = false
}

function onPaymentConfirm({selectedOptions}) {
  paymentMethod.value = selectedOptions[0].value
  paymentText.value = selectedOptions[0].text
  showPaymentPicker.value = false
}

async function handleUpdate() {
  const err = validateAmount(bill.value.amount)
  if (err) {
    showToast(err);
    return
  }
  const amt = Number(bill.value.amount)
  submitting.value = true
  try {
    // 保留原始记录的时间部分，只更新日期
    const originalTime = bill.value.recordTime ? bill.value.recordTime.split(' ')[1] || '00:00:00' : toLocalDateTimeStr(new Date()).split(' ')[1]
    await updateBill(route.params.id, {
      categoryId: bill.value.categoryId,
      type: bill.value.type,
      amount: amt,
      paymentMethod: paymentMethod.value,
      remark: bill.value.remark,
      recordDate: dateStr.value,
      recordTime: dateStr.value + ' ' + originalTime
    })
    showToast('已保存')
    setTimeout(() => router.back(), 600)
  } catch (e) {
    showToast('保存失败')
  } finally {
    submitting.value = false
  }
}

// 切换支出/收入时重置分类
watch(() => bill.value?.type, () => {
  const fit = categories.value.filter(c => c.type === (bill.value?.type || 1))
  if (fit.length && bill.value) bill.value.categoryId = fit[0].id
})

onMounted(async () => {
  const [billResult, catResult] = await Promise.all([
    getBillById(route.params.id), loadCategories({pageSize: 200})
  ])
  if (billResult) {
    bill.value = billResult
    dateStr.value = bill.value.recordDate
    if (dateStr.value) pickedDate.value = dateStr.value.split('-').map(Number)
    paymentMethod.value = bill.value.paymentMethod || 2
    paymentText.value = paymentLabel(paymentMethod.value)
  }
  if (catResult) categories.value = catResult
})
</script>

<style scoped>
.cat-popup {
  padding: 16px;
  display: flex;
  flex-direction: column;
  height: 100%;
}

.cat-popup-title {
  font-size: 16px;
  font-weight: bold;
  text-align: center;
  margin-bottom: 12px;
  flex-shrink: 0;
}

.cat-popup-grid {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  align-content: flex-start;
  padding-bottom: 16px;
}

.cat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10px 14px;
  border-radius: 10px;
  cursor: pointer;
  min-width: 64px;
  border: 1px solid #eee;
  background: #fff;
}

.cat-item.active {
  background: #e8f0ff;
  border-color: #667eea;
}

.cat-item-icon {
  font-size: 24px;
}

.cat-item-name {
  font-size: 12px;
  margin-top: 4px;
  color: #666;
}
</style>