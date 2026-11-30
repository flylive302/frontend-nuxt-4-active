export default defineNuxtRouteMiddleware((to) => {
  const authStore = useAuthStore()

  if (!authStore.isAuthenticated) {
    return navigateTo('/log-in')
  }

  // BootstrapUser uses is_profile_complete directly
  if (authStore.user?.is_profile_complete === true && to.path === '/complete-profile-data') {
    return navigateTo('/')
  }
})
