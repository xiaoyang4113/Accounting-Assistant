<template>
  <div class="safe-bottom">
    <van-nav-bar left-arrow left-text="返回" title="定期账单" @click-left="$router.back()"/>
    <div class="page-container">
      <van-pull-refresh v-model="refreshing" @refresh="fetchList">
        <div v-if="loading" class="skeleton-list">
          <div v-for="i in 3" :key="i" class="skeleton-item">
            <div class="skel-line w60"></div>
            <div class="skel-line w40"></div>
          </div>
        </div>
        <van-cell-group v-else-if="list.length" inset>
          <van-swipe-cell v-for="item in list" :key="item.id">
            <van-cell :title="item.remark || getCatName(item.categoryId)" center>
              <template #icon><span style="font-size:20px;margin-right:8px;">{{ getCatIcon(item.categoryId) }}</span>
              </template>
              <template #label>
                <span :class="item.type === 1 ? 'amount-expense' : 'amount-income'">¥{{ item.amount }}</span>
                &nbsp; {{ cycleLabel[item.cycleType] }} &nbsp; {{ item.isActive ? '启用' : '停用' }}
              </template>
              <template #value>
                <span style="font-size:12px;color:#999;">下次: {{ item.nextDate }}</span>
              </template>
            </van-cell>
            <template #right>
              <van-button square style="height:100%;" text="删除" type="danger" @click="handleDelete(item.id)"/>
            </template>
          </van-swipe-cell>
        </van-cell-group>
        <div v-else class="empty-state">
          <van-icon name="clock-o"/>
          <p>暂无定期账单</p></div>
      </van-pull-refresh>

      <div style="margin:16px;">
        <van-button block round type="primary" @click="showAdd = true">添加定期账单</van-button>
      </div>
    </div>

    <!-- 添加弹窗 -->
    <van-popup v-model:show="showAdd" :style="{ height: '70%' }" position="bottom" round>
      <div class="add-panel">
        <h4>添加定期账单</h4>
        <van-field v-model="form.remark" label="备注" placeholder="如：房租"/>
        <van-field v-model="form.amount" label="金额" placeholder="0.00" type="number"/>
        <van-field v-model="catLabel" is-link label="分类" readonly @click="showCat = true"/>
        <van-field v-model="cycleLabel[form.cycleType]" is-link label="周期" readonly @click="showCycle = true"/>
        <van-field v-model="form.nextDate" label="开始日期" placeholder="YYYY-MM-DD"/>
        <van-field label="启用" name="isActive">
          <template #input>
            <van-switch v-model="form.isActive" :active-value="1" :inactive-value="0"/>
          </template>
        </van-field>
        <div style="margin-top:12px;">
          <van-button :loading="saving" block round type="primary" @click="handleAdd">保存</van-button>
        </div>
      </div>
    </van-popup>

    <!-- 分类选择 -->
    <van-popup v-model:show="showCat" :style="{ height: '50%' }" position="bottom" round>
      <div class="cat-popup">
        <div class="cat-popup-title">选择分类</div>
        <div class="cat-popup-grid">
          <div v-for="cat in categories" :key="cat.id"
               :class="['cat-item', { active: form.categoryId === cat.id }]"
               @click="selectCat(cat)">
            <span>{{ cat.icon || '📦' }}</span>
            <span>{{ cat.name }}</span>
          </div>
        </div>
      </div>
    </van-popup>

    <!-- 周期选择 -->
    <van-popup v-model:show="showCycle" position="bottom" round>
      <van-picker :columns="[{ values: ['每天','每周','每月','每年'] }]" @cancel="showCycle = false"
                  @confirm="onCycleConfirm"/>
    </van-popup>
  </div>
</template>

<script setup>
import {onMounted, ref} from 'vue'
import {showDialog, showToast} from 'vant'
import {addRecurring, deleteRecurring, loadRecurringBills} from '@/db/recurring'
import {getCategoryName, loadCategories} from '@/db/categories'
import {getUserInfo} from '@/utils/storage'
import {isValidDateStr, validateAmount} from '@/utils/helpers'

const list = ref([])
const categories = ref([])
const loading = ref(false)
const refreshing = ref(false)
const showAdd = ref(false)
const showCat = ref(false)
const showCycle = ref(false)
const saving = ref(false)
const cycleLabel = {1: '每天', 2: '每周', 3: '每月', 4: '每年'}

const form = ref({
  categoryId: null, type: 1, amount: '', remark: '',
  cycleType: 3, cycleDay: 1, nextDate: '', isActive: 1
})
const catLabel = ref('')

function selectCat(cat) {
  form.value.categoryId = cat.id
  form.value.type = cat.type
  catLabel.value = (cat.icon || '') + ' ' + cat.name
  showCat.value = false
}

function onCycleConfirm({selectedIndexes}) {
  form.value.cycleType = selectedIndexes[0] + 1
  showCycle.value = false
}

function getCatName(id) {
  return getCategoryName(id)
}

function getCatIcon(id) {
  const c = categories.value.find(x => x.id === id);
  return c ? c.icon || '📦' : '📦'
}

async function fetchList() {
  const user = getUserInfo()
  if (!user) {
    showToast('请先登录');
    return
  }
  loading.value = true
  try {
    list.value = await loadRecurringBills(user.id)
  } catch (e) {
    showToast('加载失败')
  } finally {
    loading.value = false;
    refreshing.value = false
  }
}

async function handleAdd() {
  if (!form.value.categoryId) {
    showToast('请选择分类');
    return
  }
  const err = validateAmount(form.value.amount)
  if (err) {
    showToast(err);
    return
  }
  if (!form.value.nextDate) {
    showToast('请输入开始日期');
    return
  }
  if (!isValidDateStr(form.value.nextDate)) {
    showToast('日期格式不正确，请用 YYYY-MM-DD');
    return
  }
  const user = getUserInfo()
  if (!user) {
    showToast('请先登录');
    return
  }
  saving.value = true
  try {
    await addRecurring({userId: user.id, ...form.value, amount: Number(form.value.amount)})
    showToast('已添加')
    showAdd.value = false
    fetchList()
  } catch (e) {
    showToast('添加失败')
  } finally {
    saving.value = false
  }
}

async function handleDelete(id) {
  try {
    await showDialog({title: '确认', message: '删除此定期账单？'})
  } catch {
    return
  }
  try {
    await deleteRecurring(id)
    showToast('已删除')
    fetchList()
  } catch (e) {
    showToast('删除失败')
  }
}

onMounted(async () => {
  fetchList()
  try {
    categories.value = await loadCategories({pageSize: 200})
  } catch (e) { /* ignore */
  }
})
</script>

<style scoped>
.add-panel {
  padding: 16px;
  overflow-y: auto;
  height: 100%;
}

.add-panel h4 {
  text-align: center;
  margin-bottom: 12px;
}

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
}

.cat-popup-grid {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  overflow-y: auto;
  align-content: flex-start;
}

.cat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10px 14px;
  border-radius: 10px;
  cursor: pointer;
  min-width: 60px;
  border: 1px solid #eee;
  background: #fff;
}

.cat-item.active {
  background: #e8f0ff;
  border-color: #667eea;
}

.skeleton-list {
  padding: 12px;
}

.skeleton-item {
  padding: 12px 16px;
  margin-bottom: 8px;
  background: #fff;
  border-radius: 8px;
}

.skel-line {
  height: 12px;
  border-radius: 4px;
  background: #eee;
  margin-bottom: 6px;
}

.skel-line.w60 {
  width: 60%;
}

.skel-line.w40 {
  width: 40%;
}
</style>
