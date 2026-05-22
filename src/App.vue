<template>
  <div class="app-shell">
    <router-view v-slot="{ Component }">
      <transition mode="out-in" name="page">
        <component :is="Component"/>
      </transition>
    </router-view>
  </div>
</template>

<style scoped>
.app-shell {
  height: 100%;
  position: relative;
}
</style>
