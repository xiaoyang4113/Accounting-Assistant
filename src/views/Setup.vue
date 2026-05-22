<template>
  <div
      style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:24px;background:#f5f6f8;">
    <h2 style="margin-bottom:8px;">注册账号</h2>
    <p style="color:#999;font-size:14px;margin-bottom:32px;">注册后开始记账</p>
    <van-cell-group inset style="width:100%;max-width:320px;">
      <van-field v-model="phone" label="手机号" maxlength="11" placeholder="输入手机号" type="tel"/>
      <van-field v-model="nickname" label="昵称" maxlength="20" placeholder="给自己起个名"/>
      <van-field v-model="password" label="密码" maxlength="20" placeholder="设置密码(6-20位)" type="password"/>
      <van-field v-model="password2" label="确认密码" maxlength="20" placeholder="再次输入密码" type="password"/>
    </van-cell-group>
    <div style="margin-top:24px;width:100%;max-width:320px;">
      <van-button :loading="loading" block round type="primary" @click="handleRegister">注册</van-button>
    </div>
    <div style="margin-top:16px;text-align:center;">
      <span style="color:#999;font-size:13px;">已有账号？</span>
      <span style="color:#667eea;font-size:13px;cursor:pointer;" @click="$router.push('/login')">去登录</span>
    </div>
  </div>
</template>

<script setup>
import {ref} from 'vue'
import {useRouter} from 'vue-router'
import {showDialog, showToast} from 'vant'
import {registerUser} from '@/db/users'
import {switchToUserDatabase} from '@/db/database'
import {setUserInfo} from '@/utils/storage'

const router = useRouter()
const phone = ref('')
const nickname = ref('')
const password = ref('')
const password2 = ref('')
const loading = ref(false)

function alert(msg) {
  return showDialog({title: '提示', message: msg, confirmButtonText: '知道了'}).catch(() => {
  })
}

async function handleRegister() {
  if (!/^1[3-9]\d{9}$/.test(phone.value)) {
    await alert('请输入正确的手机号');
    return
  }
  if (!nickname.value.trim()) {
    await alert('请输入昵称');
    return
  }
  if (password.value.length < 6) {
    await alert('密码至少6位');
    return
  }
  if (password.value !== password2.value) {
    await alert('两次密码不一致');
    return
  }
  loading.value = true
  try {
    const result = await registerUser(phone.value, nickname.value.trim(), password.value)
    if (result.error) {
      await alert(result.error);
      loading.value = false
      return
    }
    await switchToUserDatabase(result.id)
    setUserInfo(result)
    showToast('注册成功')
    router.replace('/')
  } catch (e) {
    console.error('注册异常:', e)
    await alert('注册失败：' + (e.message || '未知错误'))
  } finally {
    loading.value = false
  }
}
</script>
