<template>
  <div>
    <van-nav-bar left-arrow left-text="取消" title="记一笔" @click-left="$router.back()"/>
    <div class="page-container">
      <!-- 类型切换 -->
      <div style="display:flex;justify-content:center;margin-bottom:16px;">
        <van-button :type="type === 1 ? 'primary' : 'default'" style="border-radius:20px 0 0 20px;width:100px;"
                    @click="type = 1">支出
        </van-button>
        <van-button :type="type === 2 ? 'primary' : 'default'" style="border-radius:0 20px 20px 0;width:100px;"
                    @click="type = 2">收入
        </van-button>
      </div>

      <!-- 分类选择 — 点击弹出 -->
      <van-field
          v-model="categoryLabel" is-link label="分类" placeholder="请选择分类"
          readonly @click="showCatPopup = true"
      >
        <template #input>
          <span style="font-size:18px;margin-right:4px;">{{ selectedCategory.icon || '' }}</span>
          <span>{{ selectedCategory.name || '请选择分类' }}</span>
        </template>
      </van-field>
      <van-popup v-model:show="showCatPopup" :style="{ height: '60%' }" position="bottom" round>
        <div class="cat-popup">
          <div class="cat-popup-title">选择分类</div>
          <div class="cat-popup-grid">
            <div
                v-for="cat in filteredCategories" :key="cat.id"
                :class="['cat-item', { active: selectedCategory.id === cat.id }]"
                @click="selectCat(cat)"
            >
              <span class="cat-item-icon">{{ cat.icon || '📦' }}</span>
              <span class="cat-item-name">{{ cat.name }}</span>
            </div>
          </div>
        </div>
      </van-popup>

      <!-- 金额 -->
      <van-field
          v-model="amount" input-align="right" label="金额"
          placeholder="0.00" style="font-size:24px;font-weight:bold;margin:8px 0;"
          type="number"
      />

      <!-- 日期 -->
      <van-field v-model="recordDateStr" is-link label="日期" readonly @click="showDatePicker = true"/>
      <van-popup v-model:show="showDatePicker" position="bottom">
        <van-date-picker v-model="pickedDate" title="选择日期" @cancel="showDatePicker = false"
                         @confirm="onDateConfirm"/>
      </van-popup>

      <!-- 支付方式 -->
      <van-field v-model="paymentText" is-link label="支付方式" readonly @click="showPaymentPicker = true"/>
      <van-popup v-model:show="showPaymentPicker" position="bottom">
        <van-picker :columns="paymentColumns" @cancel="showPaymentPicker = false" @confirm="onPaymentConfirm"/>
      </van-popup>

      <!-- 备注 -->
      <van-field v-model="remark" label="备注" placeholder="写点备注..."/>

      <div style="margin-top:24px;">
        <van-button :loading="submitting" block round type="primary" @click="handleSubmit">记一笔</van-button>
      </div>
    </div>
  </div>
</template>

<script setup>
import {computed, onMounted, ref, watch} from 'vue'
import {useRouter} from 'vue-router'
import {showToast} from 'vant'
import {addBill} from '@/db/bills'
import {loadCategories} from '@/db/categories'
import {getUserInfo} from '@/utils/storage'
import {PAYMENT_COLUMNS, sortCategoriesByMeal, toLocalDateStr, validateAmount} from '@/utils/helpers'

const router = useRouter()
const type = ref(1)
const amount = ref('')
const recordDateStr = ref('')
const showDatePicker = ref(false)
const pickedDate = ref([new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate()])
const paymentMethod = ref(2)
const paymentText = ref('微信')
const showPaymentPicker = ref(false)
const remark = ref('')
const submitting = ref(false)
const categories = ref([])
const selectedCategory = ref({})
const showCatPopup = ref(false)
const categoryLabel = ref('')

const paymentColumns = PAYMENT_COLUMNS

const filteredCategories = computed(() => {
  const list = categories.value.filter(c => c.type === type.value)
  return sortCategoriesByMeal(list)
})

function selectCat(cat) {
  selectedCategory.value = cat
  categoryLabel.value = (cat.icon || '') + ' ' + cat.name
  showCatPopup.value = false
}

function onDateConfirm({selectedValues}) {
  const [y, m, d] = selectedValues
  recordDateStr.value = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  showDatePicker.value = false
}

function onPaymentConfirm({selectedOptions}) {
  paymentMethod.value = selectedOptions[0].value
  paymentText.value = selectedOptions[0].text
  showPaymentPicker.value = false
}

async function handleSubmit() {
  if (!selectedCategory.value.id) {
    showToast('请选择分类');
    return
  }
  const err = validateAmount(amount.value)
  if (err) {
    showToast(err);
    return
  }
  if (!recordDateStr.value) {
    showToast('请选择日期');
    return
  }
  const user = getUserInfo()
  if (!user) {
    showToast('请先登录');
    return
  }

  submitting.value = true
  try {
    await addBill({
      categoryId: selectedCategory.value.id,
      type: type.value,
      amount: Number(amount.value),
      paymentMethod: paymentMethod.value,
      remark: remark.value,
      recordDate: recordDateStr.value,
      recordTime: recordDateStr.value + ' ' + new Date().toTimeString().slice(0, 8),
      userId: user.id
    })
    showToast('记账成功')
    setTimeout(() => router.back(), 600)
  } catch (e) {
    showToast('提交失败')
  } finally {
    submitting.value = false
  }
}

function resetSelectedCategory() {
  const fit = categories.value.filter(c => c.type === type.value)
  selectedCategory.value = fit.length ? fit[0] : {}
  categoryLabel.value = selectedCategory.value.id ? (selectedCategory.value.icon || '') + ' ' + selectedCategory.value.name : ''
}

watch(type, resetSelectedCategory)

onMounted(async () => {
  recordDateStr.value = toLocalDateStr(new Date())
  try {
    categories.value = await loadCategories({pageSize: 200})
    resetSelectedCategory()
  } catch (e) {
    showToast('分类加载失败')
  }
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