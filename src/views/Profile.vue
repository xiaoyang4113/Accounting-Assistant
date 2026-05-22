<template>
  <div class="safe-bottom">
    <van-nav-bar title="我的"/>
    <div class="page-container">
      <van-cell-group inset>
        <van-cell center title="头像">
          <template #value>
            <span style="font-size:36px;">{{ userInfo.avatar || '👤' }}</span>
          </template>
        </van-cell>
        <van-cell :value="userInfo.nickname || '未设置'" is-link title="昵称" @click="showNicknameEdit = true"/>
        <van-cell :value="userInfo.phone || ''" title="手机号"/>
        <van-cell :value="String(userInfo.id || '')" title="用户ID"/>
        <van-cell is-link title="定期账单" to="/recurring"/>
        <van-cell is-link title="修改密码" to="/change-password"/>
      </van-cell-group>

      <van-cell-group inset style="margin-top:12px;">
        <van-cell is-link title="备份数据" @click="handleBackup">
          <template #label><span style="font-size:12px;">导出数据库文件</span></template>
        </van-cell>
        <van-cell is-link title="恢复数据" @click="triggerImport()">
          <template #label><span style="font-size:12px;">从备份文件恢复（覆盖当前数据）</span></template>
        </van-cell>
        <input ref="fileInput" accept=".sqlite,.db" style="display:none;" type="file" @change="handleImport"/>
      </van-cell-group>

      <div style="margin:16px;">
        <van-button block round @click="goCategories">分类管理</van-button>
      </div>
      <div style="margin:0 16px 16px;">
        <van-button block round type="danger" @click="handleLogout">退出登录</van-button>
      </div>
    </div>

    <!-- 改昵称弹窗 -->
    <van-popup v-model:show="showNicknameEdit" :style="{ height: '30%' }" position="bottom">
      <div style="padding:16px;">
        <h4>修改昵称</h4>
        <van-field v-model="newNickname" label="昵称" maxlength="20" placeholder="输入新昵称" style="margin:12px 0;"/>
        <van-button :loading="savingNickname" block round type="primary" @click="saveNickname">保存</van-button>
      </div>
    </van-popup>

    <van-tabbar v-model="activeTab" route>
      <van-tabbar-item icon="balance-o" to="/">账单</van-tabbar-item>
      <van-tabbar-item icon="chart-trending-o" to="/statistics">统计</van-tabbar-item>
      <van-tabbar-item icon="gold-coin-o" to="/budget">预算</van-tabbar-item>
      <van-tabbar-item icon="contact-o" to="/profile">我的</van-tabbar-item>
    </van-tabbar>
  </div>
</template>

<script setup>
import {onMounted, ref} from 'vue'
import {useRouter} from 'vue-router'
import {showDialog, showToast} from 'vant'
import {clearUser, getUserInfo, setUserInfo} from '@/utils/storage'
import {updateUser} from '@/db/users'
import {clearUserDatabase, exportDatabase, importDatabase} from '@/db/database'
import {Capacitor} from '@capacitor/core'
import {Directory, Filesystem} from '@capacitor/filesystem'
import {Share} from '@capacitor/share'

const router = useRouter()
const activeTab = ref(3)
const userInfo = ref({id: '', phone: '', nickname: '', avatar: ''})
const showNicknameEdit = ref(false)
const newNickname = ref('')
const savingNickname = ref(false)
const fileInput = ref(null)

const isNative = Capacitor.isNativePlatform()

function fetchUserInfo() {
  const user = getUserInfo()
  if (user) {
    userInfo.value = {...user}
  }
}

async function saveNickname() {
  if (!newNickname.value.trim()) {
    showToast('请输入昵称');
    return
  }
  savingNickname.value = true
  try {
    updateUser(userInfo.value.id, {nickname: newNickname.value})
    userInfo.value.nickname = newNickname.value
    setUserInfo(userInfo.value)
    showToast('已保存')
    showNicknameEdit.value = false
  } catch (e) {
    showToast('保存失败')
  } finally {
    savingNickname.value = false
  }
}

async function handleBackup() {
  try {
    const blob = exportDatabase()
    const now = new Date()
    const ts = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`
    const fileName = `记账助手备份_${ts}.sqlite`

    if (isNative) {
      // Android: 写入缓存目录，然后弹出系统分享面板让用户选择保存位置
      const base64 = await blobToBase64(blob)
      const result = await Filesystem.writeFile({
        path: fileName,
        data: base64,
        directory: Directory.Cache,
      })
      await Share.share({
        title: '备份数据',
        text: '记账助手数据库备份',
        url: result.uri,
        dialogTitle: '保存备份文件',
      })
      showToast('备份完成')
    } else {
      // Web: 使用 a 标签下载
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      a.click()
      URL.revokeObjectURL(url)
      showToast('备份成功')
    }
  } catch (e) {
    console.error('备份失败', e)
    showToast('备份失败：' + (e.message || '未知错误'))
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result
      // 去掉 data:xxx;base64, 前缀
      const base64 = dataUrl.split(',')[1]
      resolve(base64)
    }
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

function triggerImport() {
  fileInput.value?.click()
}

async function handleImport(e) {
  const file = e.target.files?.[0]
  if (!file) return
  e.target.value = '' // 清空，允许重复选同一文件

  try {
    await showDialog({title: '恢复数据', message: '将覆盖当前所有数据，确定继续？'})
  } catch {
    return
  }

  try {
    await importDatabase(file)
    showToast('恢复成功，正在刷新...')
    setTimeout(() => window.location.reload(), 800)
  } catch (err) {
    console.error('恢复失败', err)
    showToast('恢复失败：' + (err.message || '文件格式不正确'))
  }
}


function handleLogout() {
  clearUserDatabase()
  clearUser()
  router.replace('/login')
}

function goCategories() {
  router.push('/categories')
}

onMounted(fetchUserInfo)
</script>
