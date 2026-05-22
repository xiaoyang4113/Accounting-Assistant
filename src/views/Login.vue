<template>
  <div
      style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:24px;background:#f5f6f8;">
    <h2 style="margin-bottom:8px;">记账助手</h2>
    <p style="color:#999;font-size:14px;margin-bottom:32px;">{{ setPasswordMode ? '请设置密码' : '登录后开始记账' }}</p>

    <!-- 正常登录 -->
    <template v-if="!setPasswordMode">
      <van-cell-group inset style="width:100%;max-width:320px;">
        <van-field v-model="phone" label="手机号" maxlength="11" placeholder="输入手机号" type="tel"/>
        <van-field v-model="password" label="密码" maxlength="20" placeholder="输入密码" type="password"/>
      </van-cell-group>
      <div style="margin-top:24px;width:100%;max-width:320px;">
        <van-button :loading="loading" block round type="primary" @click="handleLogin">登录</van-button>
      </div>
      <div style="margin-top:16px;text-align:center;">
        <span style="color:#999;font-size:13px;">还没有账号？</span>
        <span style="color:#667eea;font-size:13px;cursor:pointer;" @click="$router.push('/register')">去注册</span>
      </div>
    </template>

    <!-- 旧用户设置密码 -->
    <template v-else>
      <van-cell-group inset style="width:100%;max-width:320px;">
        <van-field :model-value="phone" label="手机号" readonly/>
        <van-field v-model="newPassword" label="新密码" maxlength="20" placeholder="设置密码(6-20位)" type="password"/>
        <van-field v-model="newPassword2" label="确认密码" maxlength="20" placeholder="再次输入密码" type="password"/>
      </van-cell-group>
      <div style="margin-top:24px;width:100%;max-width:320px;">
        <van-button :loading="loading" block round type="primary" @click="handleSetPassword">设置密码并登录</van-button>
      </div>
      <div style="margin-top:16px;text-align:center;">
        <span style="color:#667eea;font-size:13px;cursor:pointer;" @click="setPasswordMode = false">返回登录</span>
      </div>
    </template>
  </div>
</template>

<script setup>
import {ref} from 'vue'
import {useRouter} from 'vue-router'
import {showDialog, showToast} from 'vant'
import {loginUser, setPasswordForUser} from '@/db/users'
import {switchToUserDatabase} from '@/db/database'
import {setUserInfo} from '@/utils/storage'

const router = useRouter()
const phone = ref('')
const password = ref('')
const loading = ref(false)

const setPasswordMode = ref(false)
const pendingUserId = ref(null)
const newPassword = ref('')
const newPassword2 = ref('')

function alert(msg) {
  return showDialog({title: '提示', message: msg, confirmButtonText: '知道了'}).catch(() => {
  })
}

async function handleLogin() {
  if (!/^1[3-9]\d{9}$/.test(phone.value)) {
    await alert('请输入正确的手机号');
    return
  }
  if (!password.value) {
    await alert('请输入密码');
    return
  }
  loading.value = true
  try {
    const result = await loginUser(phone.value, password.value)
    if (result.needSetPassword) {
      pendingUserId.value = result.user.id
      setPasswordMode.value = true
      loading.value = false
      return
    }
    if (result.error) {
      await alert(result.error)
      loading.value = false
      return
    }
    await switchToUserDatabase(result.id)
    setUserInfo(result)
    showToast('登录成功')
    router.replace('/')
  } catch (e) {
    console.error('登录异常:', e)
    const detail = e.message || e.toString() || JSON.stringify(e)
    await alert('登录异常：' + detail)
  } finally {
    loading.value = false
  }
}

async function handleSetPassword() {
  if (newPassword.value.length < 6) {
    showToast('密码至少6位');
    return
  }
  if (newPassword.value !== newPassword2.value) {
    showToast('两次密码不一致');
    return
  }
  loading.value = true
  try {
    const user = await setPasswordForUser(pendingUserId.value, newPassword.value)
    await switchToUserDatabase(user.id)
    setUserInfo(user)
    showToast('设置成功')
    router.replace('/')
  } catch (e) {
    console.error('设置密码异常:', e)
    showToast('设置失败')
  } finally {
    loading.value = false
  }
}
</script>
