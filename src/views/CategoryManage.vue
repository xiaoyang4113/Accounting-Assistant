<template>
  <div class="safe-bottom">
    <van-nav-bar left-arrow left-text="返回" title="分类管理" @click-left="$router.back()"/>
    <div class="page-container">
      <van-tabs v-model:active="activeTab">
        <van-tab title="支出">
          <template v-if="expenseCategories.length">
            <van-cell-group v-for="cat in expenseCategories" :key="cat.id" inset style="margin-bottom:6px;">
              <van-cell :title="(cat.icon || '📦') + ' ' + cat.name">
                <template #right-icon>
                  <van-tag v-if="cat.isDefault === 1" size="small" type="primary">系统</van-tag>
                  <van-icon v-else name="delete-o" style="color:#ee0a24;" @click="handleDelete(cat)"/>
                </template>
              </van-cell>
            </van-cell-group>
          </template>
          <div v-else style="text-align:center;color:#999;padding:20px;">暂无分类</div>
        </van-tab>
        <van-tab title="收入">
          <template v-if="incomeCategories.length">
            <van-cell-group v-for="cat in incomeCategories" :key="cat.id" inset style="margin-bottom:6px;">
              <van-cell :title="(cat.icon || '📦') + ' ' + cat.name">
                <template #right-icon>
                  <van-tag v-if="cat.isDefault === 1" size="small" type="primary">系统</van-tag>
                  <van-icon v-else name="delete-o" style="color:#ee0a24;" @click="handleDelete(cat)"/>
                </template>
              </van-cell>
            </van-cell-group>
          </template>
          <div v-else style="text-align:center;color:#999;padding:20px;">暂无分类</div>
        </van-tab>
      </van-tabs>

      <div style="margin-top:16px;">
        <van-button block round type="primary" @click="showAddPopup = true">+ 添加自定义分类</van-button>
      </div>
    </div>

    <!-- 添加弹窗 -->
    <van-popup v-model:show="showAddPopup" :style="{ height: '50%' }" position="bottom">
      <div style="padding:16px;">
        <h4>添加分类</h4>
        <div style="display:flex;justify-content:center;margin:16px 0;gap:12px;">
          <van-button :type="newType === 1 ? 'primary' : 'default'" size="small" @click="newType = 1">支出</van-button>
          <van-button :type="newType === 2 ? 'primary' : 'default'" size="small" @click="newType = 2">收入</van-button>
        </div>
        <van-field v-model="newName" label="名称" placeholder="分类名称"/>
        <van-field
            v-model="newIcon" is-link label="图标" readonly
            @click="showEmoji = !showEmoji"
        >
          <template #input>
            <span style="font-size:22px;">{{ newIcon || '📦' }}</span>
          </template>
        </van-field>
        <div v-if="showEmoji" class="emoji-grid">
          <span v-for="e in emojiList" :key="e" class="emoji-item" @click="newIcon = e; showEmoji = false">{{
              e
            }}</span>
        </div>
        <van-button :loading="adding" block round style="margin-top:12px;" type="primary" @click="handleAdd">确认添加
        </van-button>
      </div>
    </van-popup>
  </div>
</template>

<script setup>
import {computed, onMounted, ref} from 'vue'
import {showDialog, showToast} from 'vant'
import {addCategory, deleteCategory, loadCategories} from '@/db/categories'
import {getUserInfo} from '@/utils/storage'

const categories = ref([])
const activeTab = ref(0)
const showAddPopup = ref(false)
const newType = ref(1)
const newName = ref('')
const newIcon = ref('')
const adding = ref(false)
const showEmoji = ref(false)
const emojiList = ['🍽️', '🚗', '🛒', '🎮', '🏠', '💊', '🎁', '🏡', '📱', '📦', '💰', '🧧', '🔧', '📈', '↩️', '📋', '🧨', '💵', '🐱', '🐶', '✈️', '⚽', '🎬', '💄', '💻', '🍎', '🍺', '☕', '🎓', '📚', '❤️', '🔥', '⭐']

const expenseCategories = computed(() => categories.value.filter(c => c.type === 1))
const incomeCategories = computed(() => categories.value.filter(c => c.type === 2))

function fetchCategories() {
  try {
    categories.value = loadCategories({pageSize: 200})
  } catch (e) {
    showToast('加载分类失败')
  }
}

function handleAdd() {
  if (!newName.value.trim()) {
    showToast('请输入分类名称');
    return
  }
  const user = getUserInfo()
  if (!user) {
    showToast('请先登录');
    return
  }
  adding.value = true
  try {
    addCategory({
      name: newName.value.trim(),
      type: newType.value,
      icon: newIcon.value.trim() || '📦',
      userId: user.id
    })
    showToast('添加成功')
    showAddPopup.value = false
    newName.value = '';
    newIcon.value = ''
    fetchCategories()
  } catch (e) {
    showToast('添加失败')
  } finally {
    adding.value = false
  }
}

async function handleDelete(cat) {
  try {
    await showDialog({title: '确认删除', message: `删除分类"${cat.name}"？`})
  } catch {
    return
  }
  try {
    deleteCategory(cat.id)
    showToast('已删除')
    fetchCategories()
  } catch (e) {
    showToast('删除失败')
  }
}

onMounted(fetchCategories)
</script>

<style scoped>
.emoji-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 16px;
  max-height: 160px;
  overflow-y: auto;
}

.emoji-item {
  font-size: 26px;
  padding: 6px;
  cursor: pointer;
  border-radius: 8px;
}

.emoji-item:hover {
  background: #f0f0f0;
}
</style>
