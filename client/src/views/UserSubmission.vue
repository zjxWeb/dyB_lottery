<template>
  <div class="user-submission">
    <div class="container">
      <div class="header">
        <h1>🎉 抽奖活动</h1>
        <p>上传您的抖音号/B站号/小红书号截图参与抽奖</p>
        <p style="font-size: 0.9rem; opacity: 0.8;">每个账号每期只能参与一次</p>
      </div>

      <el-card class="submission-card" v-loading="loading">
        <template #header>
          <div class="card-header">
            <span>参与抽奖</span>
            <el-tag v-if="currentPeriod" type="success">{{ currentPeriod.name }}</el-tag>
          </div>
        </template>

        <el-form 
          ref="formRef" 
          :model="form" 
          :rules="rules" 
          label-width="100px"
          @submit.prevent="handleSubmit"
        >
          <el-form-item label="平台类型" prop="platformType">
            <el-radio-group v-model="form.platformType">
              <el-radio label="douyin">
                <span style="display: flex; align-items: center;">
                  🎵 抖音
                </span>
              </el-radio>
              <el-radio label="bilibili">
                <span style="display: flex; align-items: center;">
                  📺 B站
                </span>
              </el-radio>
              <el-radio label="xiaohongshu">
                <span style="display: flex; align-items: center;">
                  📖 小红书
                </span>
              </el-radio>
            </el-radio-group>
          </el-form-item>

          <el-form-item label="账号ID" prop="platformId">
            <el-input 
              v-model="form.platformId" 
              :placeholder="getPlatformPlaceholder()"
              maxlength="50"
              show-word-limit
            />
            <div class="input-tip">
              <p>请输入您在对应平台的用户名或ID</p>
              <p>确保账号ID准确，每个账号每期只能参与一次</p>
            </div>
          </el-form-item>

          <el-form-item label="截图上传" prop="screenshot">
            <el-upload
              ref="uploadRef"
              :auto-upload="false"
              :show-file-list="true"
              :limit="1"
              accept="image/*"
              :on-change="handleFileChange"
              :on-remove="handleFileRemove"
              :before-upload="beforeUpload"
              :on-exceed="handleExceed"
            >
              <el-button type="primary">
                <el-icon><Upload /></el-icon>
                选择截图
              </el-button>
              <template #tip>
                <div class="el-upload__tip">
                  <p>支持 jpg、png、gif、webp 格式</p>
                  <p>文件大小不超过 10MB</p>
                  <p>建议上传清晰的截图以便审核</p>
                </div>
              </template>
            </el-upload>
          </el-form-item>

          <el-form-item>
            <el-button 
              type="primary" 
              size="large" 
              @click="handleSubmit"
              :loading="submitting"
              style="width: 100%"
            >
              提交参与抽奖
            </el-button>
          </el-form-item>
        </el-form>
      </el-card>

      <div class="admin-link">
        <el-link type="info" @click="$router.push('/admin/login')">
          管理员登录
        </el-link>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Upload } from '@element-plus/icons-vue'
import api from '../utils/api'

const loading = ref(false)
const submitting = ref(false)
const formRef = ref()
const uploadRef = ref()
const currentPeriod = ref(null)

const form = reactive({
  platformType: 'douyin',
  platformId: '',
  screenshot: null
})

const getPlatformPlaceholder = () => {
  switch (form.platformType) {
    case 'douyin':
      return '请输入抖音号 (如: user123456)'
    case 'bilibili':
      return '请输入B站号 (如: bili_user)'
    case 'xiaohongshu':
      return '请输入小红书号 (如: redbook_user)'
    default:
      return '请输入账号ID'
  }
}

const rules = {
  platformType: [
    { required: true, message: '请选择平台类型', trigger: 'change' }
  ],
  platformId: [
    { required: true, message: '请输入账号ID', trigger: 'blur' },
    { min: 2, max: 50, message: '账号ID长度应在2-50个字符之间', trigger: 'blur' },
    { 
      pattern: /^[a-zA-Z0-9_\u4e00-\u9fa5-]+$/, 
      message: '账号ID只能包含字母、数字、下划线、中文和短横线', 
      trigger: 'blur' 
    }
  ],
  screenshot: [
    { required: true, message: '请上传截图', trigger: 'change' }
  ]
}

const handleFileChange = (file) => {
  console.log('选择的文件:', {
    name: file.name,
    size: formatFileSize(file.size),
    type: file.raw.type
  })
  form.screenshot = file.raw
}

const handleFileRemove = () => {
  form.screenshot = null
}

const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

const beforeUpload = (file) => {
  // 检查文件类型
  const isImage = file.type.startsWith('image/')
  if (!isImage) {
    ElMessage.error('只能上传图片文件！')
    return false
  }

  // 如果文件大小超过10MB，提示用户
  const isLt10M = file.size / 1024 / 1024 < 10
  if (!isLt10M) {
    ElMessage.error('图片大小不能超过 10MB！请选择较小的图片或使用图片压缩工具。')
    return false
  }

  // 如果文件大小在5-10MB之间，给出提示
  const isLt5M = file.size / 1024 / 1024 < 5
  if (!isLt5M) {
    ElMessage.warning('图片较大，上传可能需要较长时间，请耐心等待...')
  }

  return true
}

const handleExceed = () => {
  ElMessage.warning('只能上传一张截图！')
}

const getCurrentPeriod = async () => {
  try {
    loading.value = true
    console.log('正在获取当前期数...')
    const response = await api.get('/submissions/current-period')
    console.log('期数响应:', response)
    if (response.success) {
      currentPeriod.value = response.data
      console.log('当前期数:', currentPeriod.value)
    } else {
      console.log('没有活跃期数')
      ElMessage.warning('当前没有活跃的抽奖期数')
    }
  } catch (error) {
    console.error('获取当前期数失败:', error)
    ElMessage.error('获取期数信息失败')
  } finally {
    loading.value = false
  }
}

const handleSubmit = async () => {
  try {
    await formRef.value.validate()
    
    if (!form.screenshot) {
      ElMessage.error('请上传截图')
      return
    }

    submitting.value = true
    
    const formData = new FormData()
    formData.append('platformType', form.platformType)
    formData.append('platformId', form.platformId)
    formData.append('screenshot', form.screenshot)

    const response = await api.post('/submissions/submit', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    })

    if (response.success) {
      ElMessage.success(response.message || '提交成功！祝您好运！')
      // 重置表单
      formRef.value.resetFields()
      uploadRef.value.clearFiles()
      form.screenshot = null
    } else {
      ElMessage.error(response.message || '提交失败')
    }
  } catch (error) {
    console.error('提交失败:', error)
    const errorMessage = error.response?.data?.message || '提交失败，请重试'
    ElMessage.error(errorMessage)
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  getCurrentPeriod()
})
</script>

<style scoped>
.user-submission {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.container {
  width: 100%;
  max-width: 500px;
}

.header {
  text-align: center;
  margin-bottom: 30px;
  color: white;
}

.header h1 {
  font-size: 2.5rem;
  margin-bottom: 10px;
  text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
}

.header p {
  font-size: 1.1rem;
  opacity: 0.9;
}

.submission-card {
  border-radius: 15px;
  box-shadow: 0 10px 30px rgba(0,0,0,0.2);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: bold;
  font-size: 1.2rem;
}

.admin-link {
  text-align: center;
  margin-top: 20px;
}

:deep(.el-form-item__label) {
  font-weight: 600;
}

:deep(.el-button--large) {
  padding: 15px 30px;
  font-size: 1.1rem;
}

:deep(.el-upload__tip) {
  margin-top: 10px;
}

:deep(.el-upload__tip p) {
  margin: 5px 0;
  font-size: 12px;
  color: #666;
}

:deep(.el-upload__tip p:first-child) {
  color: #409eff;
  font-weight: 500;
}

.input-tip {
  margin-top: 5px;
  font-size: 12px;
  color: #666;
}

.input-tip p {
  margin: 2px 0;
}

.input-tip p:first-child {
  color: #409eff;
}
</style>