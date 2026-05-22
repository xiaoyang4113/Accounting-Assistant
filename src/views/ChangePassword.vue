<template>
  <div>
    <van-nav-bar left-arrow left-text="返回" title="修改密码" @click-left="$router.back()"/>
    <div class="page-container">
      <van-cell-group inset>
        <van-field v-model="oldPassword" label="原密码" maxlength="20" placeholder="输入原密码" type="password"/>
        <van-field v-model="newPassword" label="新密码" maxlength="20" placeholder="设置新密码(6-20位)"
                   type="password"/>
        <van-field v-model="newPassword2" label="确认密码" maxlength="20" placeholder="再次输入新密码" type="password"/>
      </van-cell-group>
      <div style="margin-top:24px;">
        <van-button :loading="loading" block round type="primary" @click="handleChange">确认修改</van-button>
      </div>
    </div>
  </div>
</template>

<script setup>
import {ref} from 'vue'
import {useRouter} from 'vue-router'
import {showToast} from 'vant'
import {changePassword} from '@/db/users'
import {getUserInfo} from '@/utils/storage'

const router = useRouter()
const oldPassword = ref('')
const newPassword = ref('')
const newPassword2 = ref('')
const loading = ref(false)

async function handleChange() {
  const user = getUserInfo()
  if (!user) {
    showToast('请先登录');
    return
  }
  if (!oldPassword.value) {
    showToast('请输入原密码');
    return
  }
  if (newPassword.value.length < 6) {
    showToast('新密码至少6位');
    return
  }
  if (newPassword.value !== newPassword2.value) {
    showToast('两次密码不一致');
    return
  }
  if (newPassword.value === oldPassword.value) {
    showToast('新密码不能和原密码相同');
    return
  }
  loading.value = true
  try {
    const result = await changePassword(user.id, oldPassword.value, newPassword.value)
    if (result.error) {
      showToast(result.error);
      return
    }
    showToast('密码已修改')
    router.back()
  } catch (e) {
    showToast('修改失败')
  } finally {
    loading.value = false
  }
}
</script>
