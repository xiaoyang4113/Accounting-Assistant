<template>
  <div>
    <van-nav-bar left-arrow left-text="返回" title="账单详情" @click-left="$router.back()"/>
    <div v-if="bill" class="page-container">
      <van-cell-group inset>
        <van-cell :value="bill.type === 1 ? '支出' : '收入'" title="类型"/>
        <van-cell title="分类">
          <template #value>
            <span>{{ getCategoryName(bill.categoryId) }}</span>
            <span style="margin-left:6px;">{{ getCategoryIcon(bill.categoryId) }}</span>
          </template>
        </van-cell>
        <van-cell title="金额">
          <template #value>
            <span :class="bill.type === 1 ? 'amount-expense' : 'amount-income'" style="font-size:18px;">
              {{ bill.type === 1 ? '-' : '+' }}¥{{ bill.amount }}
            </span>
          </template>
        </van-cell>
        <van-cell :value="bill.recordDate" title="日期"/>
        <van-cell :value="formatTime(bill.recordTime)" title="时间"/>
        <van-cell :value="paymentLabel(bill.paymentMethod)" title="支付方式"/>
        <van-cell :value="bill.remark || '无'" title="备注"/>
      </van-cell-group>
      <div style="margin:24px 16px;display:flex;gap:12px;">
        <van-button block round @click="$router.push(`/bill/${bill.id}/edit`)">编辑</van-button>
        <van-button block round type="danger" @click="handleDelete">删除</van-button>
      </div>
    </div>
    <div v-else class="empty-state">
      <van-loading/>
    </div>
  </div>
</template>

<script setup>
import {onMounted, ref} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {showDialog, showToast} from 'vant'
import {deleteBill, getBillById} from '@/db/bills'
import {getCategoryName, loadCategories} from '@/db/categories'
import {paymentLabel} from '@/utils/helpers'

const route = useRoute()
const router = useRouter()
const bill = ref(null)
const categories = ref([])

function getCategoryIcon(id) {
  const c = categories.value.find(x => x.id === id);
  return c ? c.icon || '📦' : '📦'
}

function formatTime(t) {
  if (!t) return ''
  return typeof t === 'string' ? t.replace('T', ' ').substring(0, 19) : t
}

async function handleDelete() {
  try {
    await showDialog({title: '确认删除', message: '删除后无法恢复'})
  } catch {
    return
  }
  try {
    await deleteBill(route.params.id)
    showToast('已删除')
    router.replace('/')
  } catch (e) {
    showToast('删除失败')
  }
}

onMounted(async () => {
  try {
    const [billResult, catResult] = await Promise.all([
      getBillById(route.params.id),
      loadCategories({pageSize: 200})
    ])
    if (billResult) bill.value = billResult
    if (catResult) categories.value = catResult
  } catch (e) {
    showToast('加载失败')
  }
})
</script>
