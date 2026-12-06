<template>
  <q-page padding class="flex flex-center column">
    <div class="logreg-box">
      <div class="text-h4 q-mb-md text-center">Log in</div>
      <q-form @submit="onSubmit" class="q-gutter-md column items-center">
        <q-input
          class="logreg-inpt"
          outlined
          color="accent"
          v-model="loginName"
          label="Nickname or email *"
          lazy-rules
          :rules="[(val) => (val && val.trim().length > 0) || 'Please enter your nickname or email']"
        />

        <q-input
          class="logreg-inpt"
          outlined
          color="accent"
          :type="showPwd ? 'text' : 'password'"
          v-model="password"
          label="Password *"
          lazy-rules
          :rules="[(val) => !!val || 'Please enter your password']"
        >
          <template #append>
            <q-icon :name="showPwd ? 'visibility_off' : 'visibility'" class="cursor-pointer" @click="showPwd = !showPwd" />
          </template>
        </q-input>

        <div v-if="error" class="text-negative">{{ error }}</div>

        <div class="row justify-center">
          <q-btn class="logreg-btn" label="Login" type="submit" color="primary" :loading="loading" />
          <q-btn class="logreg-btn" label="I don't have an account" to="/register" color="primary" outline />
        </div>
      </q-form>
    </div>
  </q-page>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { login } from '@/data/store'

const router = useRouter()

const loginName = ref('')
const password = ref('')
const showPwd = ref(false)
const error = ref('')
const loading = ref(false)

// POST /api/auth/login - the server returns the user and an access token
async function onSubmit() {
  loading.value = true
  error.value = (await login(loginName.value.trim(), password.value)) || ''
  loading.value = false
  if (!error.value) router.push('/')
}
</script>
