const USER_KEY = 'local_user'

export function getUserInfo() {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? JSON.parse(raw) : null
}

export function setUserInfo(info) {
    localStorage.setItem(USER_KEY, JSON.stringify(info))
}

export function clearUser() {
    localStorage.removeItem(USER_KEY)
}
