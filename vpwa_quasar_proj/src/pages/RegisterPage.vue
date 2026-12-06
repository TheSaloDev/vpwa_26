<template>
  <q-page padding class="flex flex-center column">
    <div class="logreg-box">
      <div class="text-h4 q-mb-md text-center">Registration</div>

      <q-form @submit="onSubmit" class="q-gutter-md column items-center">
        <div class="row namesurname justify-between">
          <q-input
            class="col-12 col-sm namesurname-box"
            outlined
            color="accent"
            v-model="firstName"
            label="First name *"
            lazy-rules
            :rules="[(val) => (val && val.trim().length > 0) || 'Please enter your first name']"
          />

          <q-input
            class="col-12 col-sm namesurname-box"
            outlined
            color="accent"
            v-model="lastName"
            label="Last name *"
            lazy-rules
            :rules="[(val) => (val && val.trim().length > 0) || 'Please enter your last name']"
          />
        </div>

        <q-input
          class="logreg-inpt"
          outlined
          color="accent"
          v-model="nickname"
          label="Nickname *"
          lazy-rules
          :rules="[
            (val) => (val && val.trim().length > 0) || 'Please enter your nickname',
            (val) => /^[a-zA-Z0-9_-]{2,30}$/.test(val.trim()) || '2-30 characters: letters, digits, - or _',
          ]"
        />

        <q-input
          class="logreg-inpt"
          outlined
          color="accent"
          type="email"
          v-model="email"
          label="Email *"
          lazy-rules
          :rules="[
            (val) => !!val || 'Please type your email',
            (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) || 'Please type a valid email',
          ]"
        />

        <q-input
          class="logreg-inpt"
          outlined
          color="accent"
          type="password"
          v-model="password"
          label="Password *"
          lazy-rules
          :rules="[(val) => (val && val.length >= 6) || 'At least 6 characters']"
        />

        <q-input
          class="logreg-inpt"
          outlined
          color="accent"
          type="password"
          v-model="password2"
          label="Repeat password *"
          lazy-rules
          :rules="[(val) => val === password || 'Passwords do not match']"
        />

        <div v-if="error" class="text-negative">{{ error }}</div>

        <div class="row justify-center">
          <q-btn class="logreg-btn" label="Register" type="submit" color="primary" :loading="loading" />
          <q-btn class="logreg-btn" label="I already have an account" to="/login" color="primary" outline />
        </div>
      </q-form>
    </div>
  </q-page>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { register } from '@/data/store'

const router = useRouter()

const firstName = ref('')
const lastName = ref('')
const nickname = ref('')
const email = ref('')
const password = ref('')
const password2 = ref('')
const error = ref('')
const loading = ref(false)

// POST /api/auth/register - nickname and email uniqueness is checked by the server
async function onSubmit() {
  loading.value = true
  error.value =
    (await register({
      firstName: firstName.value.trim(),
      lastName: lastName.value.trim(),
      nickname: nickname.value.trim(),
      email: email.value.trim(),
      password: password.value,
    })) || ''
  loading.value = false
  if (!error.value) router.push('/')
}
</script>
