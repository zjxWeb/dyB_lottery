<template>
  <div class="admin-dashboard">
    <el-container>
      <el-header class="dashboard-header">
        <div class="header-left">
          <h2>抽奖系统管理后台</h2>
        </div>
        <div class="header-right">
          <el-button @click="handleLogout" type="danger" plain>
            退出登录
          </el-button>
        </div>
      </el-header>

      <el-main>
        <el-tabs v-model="activeTab" type="card" @tab-change="handleTabChange">
          <!-- 统计概览 -->
          <el-tab-pane label="统计概览" name="stats">
            <div class="stats-section" v-loading="statsLoading">
              <el-row :gutter="20">
                <el-col :span="4">
                  <el-card class="stat-card">
                    <div class="stat-item">
                      <div class="stat-value">{{ stats.totalPeriods || 0 }}</div>
                      <div class="stat-label">总期数</div>
                    </div>
                  </el-card>
                </el-col>
                <el-col :span="4">
                  <el-card class="stat-card">
                    <div class="stat-item">
                      <div class="stat-value">{{ stats.totalSubmissions || 0 }}</div>
                      <div class="stat-label">总参与数</div>
                    </div>
                  </el-card>
                </el-col>
                <el-col :span="4">
                  <el-card class="stat-card">
                    <div class="stat-item">
                      <div class="stat-value">{{ getStatCount('douyin') }}</div>
                      <div class="stat-label">🎵 抖音用户</div>
                    </div>
                  </el-card>
                </el-col>
                <el-col :span="4">
                  <el-card class="stat-card">
                    <div class="stat-item">
                      <div class="stat-value">{{ getStatCount('bilibili') }}</div>
                      <div class="stat-label">📺 B站用户</div>
                    </div>
                  </el-card>
                </el-col>
                <el-col :span="4">
                  <el-card class="stat-card">
                    <div class="stat-item">
                      <div class="stat-value">{{ getStatCount('xiaohongshu') }}</div>
                      <div class="stat-label">📖 小红书用户</div>
                    </div>
                  </el-card>
                </el-col>
                <el-col :span="4">
                  <el-card class="stat-card">
                    <div class="stat-item">
                      <div class="stat-value">{{ stats.platformStats?.length || 0 }}</div>
                      <div class="stat-label">活跃平台数</div>
                    </div>
                  </el-card>
                </el-col>
              </el-row>

              <!-- 简化的统计信息 -->
              <el-row :gutter="20" style="margin-top: 20px;">
                <el-col :span="24">
                  <el-card>
                    <template #header>平台统计</template>
                    <div v-if="stats.platformStats && stats.platformStats.length > 0">
                      <div v-for="stat in stats.platformStats" :key="stat.platform_type" class="platform-stat">
                        <span class="platform-icon">{{ getPlatformIcon(stat.platform_type) }}</span>
                        {{ getPlatformName(stat.platform_type) }}: {{ stat.count }} 人
                      </div>
                    </div>
                    <div v-else>暂无数据</div>
                  </el-card>
                </el-col>
              </el-row>
            </div>
          </el-tab-pane>

          <!-- 期数管理 -->
          <el-tab-pane label="期数管理" name="periods">
            <div class="periods-section">
              <div class="section-header">
                <el-button type="primary" @click="showCreatePeriodDialog = true">
                  创建新期数
                </el-button>
              </div>

              <el-table :data="periods" v-loading="periodsLoading">
                <el-table-column prop="name" label="期数名称" />
                <el-table-column prop="start_date" label="开始时间" width="180">
                  <template #default="{ row }">
                    {{ formatDate(row.start_date) }}
                  </template>
                </el-table-column>
                <el-table-column prop="end_date" label="结束时间" width="180">
                  <template #default="{ row }">
                    {{ formatDate(row.end_date) }}
                  </template>
                </el-table-column>
                <el-table-column prop="status" label="状态" width="100">
                  <template #default="{ row }">
                    <el-tag :type="row.status === 'active' ? 'success' : 'info'">
                      {{ row.status === 'active' ? '进行中' : '已结束' }}
                    </el-tag>
                  </template>
                </el-table-column>
                <el-table-column prop="submission_count" label="参与人数" width="100" />
                <el-table-column label="操作" width="200">
                  <template #default="{ row }">
                    <el-button size="small" @click="viewPeriodDetail(row)">
                      查看详情
                    </el-button>
                    <el-button size="small" type="danger" @click="deletePeriod(row)">
                      删除
                    </el-button>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </el-tab-pane>

          <!-- 抽奖管理 -->
          <el-tab-pane label="抽奖管理" name="lottery">
            <div class="lottery-section">
              <el-form :model="lotteryForm" inline>
                <el-form-item label="选择期数">
                  <el-select 
                    v-model="lotteryForm.periodId" 
                    placeholder="请选择期数" 
                    @change="loadLotteryResults"
                    style="width: 200px;"
                  >
                    <el-option
                      v-for="period in periods"
                      :key="period.id"
                      :label="`${period.name} (${period.status === 'active' ? '进行中' : '已结束'})`"
                      :value="period.id"
                    />
                  </el-select>
                </el-form-item>
                <el-form-item label="选择平台">
                  <el-select 
                    v-model="lotteryForm.platformType" 
                    placeholder="全部平台" 
                    @change="loadLotteryResults"
                    style="width: 150px;"
                    clearable
                  >
                    <el-option label="🌟 全部平台" value="" />
                    <el-option label="🎵 抖音" value="douyin" />
                    <el-option label="📺 B站" value="bilibili" />
                    <el-option label="📖 小红书" value="xiaohongshu" />
                  </el-select>
                </el-form-item>
                <el-form-item label="奖品名称">
                  <el-input 
                    v-model="lotteryForm.prizeName" 
                    placeholder="幸运奖" 
                    style="width: 150px;"
                  />
                </el-form-item>
                <el-form-item label="中奖人数">
                  <el-input-number 
                    v-model="lotteryForm.prizeCount" 
                    :min="1" 
                    :max="100"
                    style="width: 120px;"
                  />
                </el-form-item>
                <el-form-item>
                  <el-button 
                    type="primary" 
                    @click="drawLottery" 
                    :loading="lotteryLoading"
                    :disabled="!lotteryForm.periodId"
                  >
                    开始抽奖
                  </el-button>
                </el-form-item>
              </el-form>

              <!-- 显示当前筛选条件 -->
              <div v-if="lotteryForm.periodId" class="lottery-info">
                <el-alert 
                  :title="getLotteryInfo()" 
                  type="info" 
                  :closable="false"
                  show-icon
                />
              </div>

              <!-- 抽奖结果 -->
              <div v-if="lotteryResults.length > 0" style="margin-top: 20px;">
                <h3>抽奖结果</h3>
                <el-table :data="lotteryResults">
                  <el-table-column prop="platform_type" label="平台" width="120">
                    <template #default="{ row }">
                      <span>{{ getPlatformIcon(row.platform_type) }} {{ getPlatformName(row.platform_type) }}</span>
                    </template>
                  </el-table-column>
                  <el-table-column prop="platform_id" label="账号ID" min-width="120">
                  <template #default="{ row }">
                    <el-tooltip :content="`${getPlatformName(row.platform_type)}账号: ${row.platform_id}`" placement="top">
                      <span class="account-id">{{ row.platform_id }}</span>
                    </el-tooltip>
                  </template>
                </el-table-column>
                  <el-table-column prop="prize_name" label="奖品" />
                  <el-table-column prop="submission_date" label="参与时间" width="180">
                    <template #default="{ row }">
                      {{ formatDate(row.submission_date) }}
                    </template>
                  </el-table-column>
                  <el-table-column label="截图" width="100">
                    <template #default="{ row }">
                      <el-button size="small" @click="viewScreenshot(row.screenshot_path)">
                        查看
                      </el-button>
                    </template>
                  </el-table-column>
                </el-table>
              </div>
            </div>
          </el-tab-pane>
        </el-tabs>
      </el-main>
    </el-container>

    <!-- 创建期数对话框 -->
    <el-dialog v-model="showCreatePeriodDialog" title="创建新期数" width="500px">
      <el-form :model="periodForm" :rules="periodRules" ref="periodFormRef" label-width="100px">
        <el-form-item label="期数名称" prop="name">
          <el-input v-model="periodForm.name" placeholder="第一期" />
        </el-form-item>
        <el-form-item label="开始时间" prop="startDate">
          <el-date-picker
            v-model="periodForm.startDate"
            type="datetime"
            placeholder="选择开始时间"
            style="width: 100%"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
          />
        </el-form-item>
        <el-form-item label="结束时间" prop="endDate">
          <el-date-picker
            v-model="periodForm.endDate"
            type="datetime"
            placeholder="选择结束时间"
            style="width: 100%"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showCreatePeriodDialog = false">取消</el-button>
        <el-button type="primary" @click="createPeriod" :loading="createPeriodLoading">
          创建
        </el-button>
      </template>
    </el-dialog>

    <!-- 期数详情对话框 -->
    <el-dialog v-model="showPeriodDetailDialog" title="期数详情" width="900px">
      <div v-if="currentPeriodDetail">
        <div class="period-detail-header">
          <h3>{{ currentPeriodDetail.period.name }}</h3>
          <p>总参与人数: {{ currentPeriodDetail.submissions.length }}</p>
          
          <!-- 平台统计 -->
          <div v-if="currentPeriodDetail.platformStats" class="platform-stats-detail">
            <h4>平台分布:</h4>
            <el-row :gutter="10">
              <el-col :span="6" v-for="stat in currentPeriodDetail.platformStats" :key="stat.platform_type">
                <el-card class="platform-stat-card">
                  <div class="platform-stat-item">
                    <span class="platform-icon">{{ getPlatformIcon(stat.platform_type) }}</span>
                    <div>
                      <div class="platform-name">{{ getPlatformName(stat.platform_type) }}</div>
                      <div class="platform-count">{{ stat.count }} 人</div>
                    </div>
                  </div>
                </el-card>
              </el-col>
            </el-row>
          </div>
        </div>
        
        <el-table :data="currentPeriodDetail.submissions" max-height="400">
          <el-table-column prop="platform_type" label="平台" width="120">
            <template #default="{ row }">
              <span>{{ getPlatformIcon(row.platform_type) }} {{ getPlatformName(row.platform_type) }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="platform_id" label="账号ID" />
          <el-table-column prop="created_at" label="参与时间" width="180">
            <template #default="{ row }">
              {{ formatDate(row.created_at) }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="150">
            <template #default="{ row }">
              <el-button size="small" @click="viewScreenshot(row.screenshot_path)">
                查看截图
              </el-button>
              <el-button 
                size="small" 
                type="danger" 
                @click="deleteSubmission(currentPeriodDetail.period.id, row.id)"
              >
                删除
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </el-dialog>

    <!-- 截图查看对话框 -->
    <el-dialog v-model="showScreenshotDialog" title="截图查看" width="600px">
      <div style="text-align: center;">
        <img 
          :src="screenshotUrl" 
          style="max-width: 100%; max-height: 400px;" 
          alt="截图" 
          @error="handleImageError"
          @load="handleImageLoad"
        />
        <div v-if="imageError" style="padding: 20px; color: #999;">
          <el-icon size="48"><Picture /></el-icon>
          <p>图片加载失败</p>
          <p style="font-size: 12px;">{{ screenshotUrl }}</p>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../utils/api'

const router = useRouter()
const activeTab = ref('stats')

// 统计数据
const stats = ref({
  totalPeriods: 0,
  totalSubmissions: 0,
  platformStats: [],
  periodStats: []
})
const statsLoading = ref(false)

// 期数管理
const periods = ref([])
const periodsLoading = ref(false)
const showCreatePeriodDialog = ref(false)
const createPeriodLoading = ref(false)
const periodForm = reactive({
  name: '',
  startDate: '',
  endDate: ''
})
const periodRules = {
  name: [{ required: true, message: '请输入期数名称', trigger: 'blur' }],
  startDate: [{ required: true, message: '请选择开始时间', trigger: 'change' }],
  endDate: [{ required: true, message: '请选择结束时间', trigger: 'change' }]
}
const periodFormRef = ref()

// 期数详情
const showPeriodDetailDialog = ref(false)
const currentPeriodDetail = ref(null)

// 抽奖管理
const lotteryForm = reactive({
  periodId: null,  // 改为null，避免字符串类型问题
  platformType: '', // 添加平台类型选择
  prizeName: '幸运奖',
  prizeCount: 1
})
const lotteryLoading = ref(false)
const lotteryResults = ref([])

// 截图查看
const showScreenshotDialog = ref(false)
const screenshotUrl = ref('')
const imageError = ref(false)

// 计算属性和方法
const getStatCount = (platform) => {
  if (!stats.value.platformStats || stats.value.platformStats.length === 0) {
    return 0
  }
  const stat = stats.value.platformStats.find(s => s.platform_type === platform)
  return stat ? stat.count : 0
}

const getPlatformName = (platformType) => {
  const platformNames = {
    'douyin': '抖音',
    'bilibili': 'B站',
    'xiaohongshu': '小红书'
  }
  return platformNames[platformType] || platformType
}

const getPlatformIcon = (platformType) => {
  const platformIcons = {
    'douyin': '🎵',
    'bilibili': '📺',
    'xiaohongshu': '📖'
  }
  return platformIcons[platformType] || '📱'
}

const getLotteryInfo = () => {
  if (!lotteryForm.periodId) return ''
  
  const period = periods.value.find(p => p.id === lotteryForm.periodId)
  const periodName = period ? period.name : '未知期数'
  const platformText = lotteryForm.platformType 
    ? getPlatformName(lotteryForm.platformType) 
    : '全部平台'
  
  return `当前抽奖范围：${periodName} - ${platformText}`
}

const formatDate = (dateString) => {
  if (!dateString) return ''
  return new Date(dateString).toLocaleString('zh-CN')
}

const handleLogout = () => {
  localStorage.removeItem('adminToken')
  ElMessage.success('已退出登录')
  router.push('/admin/login')
}

const handleTabChange = (tabName) => {
  console.log('切换到tab:', tabName)
  if (tabName === 'stats') {
    loadStats()
  } else if (tabName === 'periods') {
    loadPeriods()
  } else if (tabName === 'lottery') {
    loadPeriods()
  }
}

// 加载统计数据
const loadStats = async () => {
  try {
    statsLoading.value = true
    console.log('正在加载统计数据...')
    const response = await api.get('/admin/stats')
    console.log('统计数据响应:', response)
    
    if (response.success) {
      stats.value = response.data
      console.log('统计数据加载成功:', stats.value)
    } else {
      ElMessage.error('加载统计数据失败')
    }
  } catch (error) {
    console.error('加载统计数据失败:', error)
    ElMessage.error('加载统计数据失败')
  } finally {
    statsLoading.value = false
  }
}

// 加载期数列表
const loadPeriods = async () => {
  try {
    periodsLoading.value = true
    console.log('正在加载期数列表...')
    const response = await api.get('/periods')
    console.log('期数列表响应:', response)
    
    if (response.success) {
      periods.value = response.data
      console.log('期数列表加载成功:', periods.value)
      
      // 如果有期数但没有选中的期数，自动选择第一个活跃期数
      if (periods.value.length > 0 && !lotteryForm.periodId) {
        const activePeriod = periods.value.find(p => p.status === 'active')
        if (activePeriod) {
          lotteryForm.periodId = activePeriod.id
          console.log('自动选择活跃期数:', activePeriod.name, activePeriod.id)
        }
      }
    } else {
      ElMessage.error('加载期数列表失败')
    }
  } catch (error) {
    console.error('加载期数列表失败:', error)
    ElMessage.error('加载期数列表失败')
  } finally {
    periodsLoading.value = false
  }
}

// 创建期数
const createPeriod = async () => {
  try {
    if (!periodFormRef.value) {
      ElMessage.error('表单未准备好')
      return
    }
    
    await periodFormRef.value.validate()
    
    // 验证日期
    if (new Date(periodForm.endDate) <= new Date(periodForm.startDate)) {
      ElMessage.error('结束时间必须晚于开始时间')
      return
    }
    
    createPeriodLoading.value = true
    
    console.log('提交的期数数据:', {
      name: periodForm.name,
      startDate: periodForm.startDate,
      endDate: periodForm.endDate
    })
    
    const response = await api.post('/periods', {
      name: periodForm.name,
      startDate: periodForm.startDate,
      endDate: periodForm.endDate
    })
    
    if (response.success) {
      ElMessage.success('期数创建成功')
      showCreatePeriodDialog.value = false
      // 重置表单
      Object.assign(periodForm, { name: '', startDate: '', endDate: '' })
      // 重新加载数据
      await loadPeriods()
      await loadStats()
    } else {
      ElMessage.error(response.message || '创建失败')
    }
  } catch (error) {
    console.error('创建期数失败:', error)
    ElMessage.error('创建期数失败: ' + (error.response?.data?.message || error.message))
  } finally {
    createPeriodLoading.value = false
  }
}

// 查看期数详情
const viewPeriodDetail = async (period) => {
  try {
    console.log('查看期数详情:', period.id)
    const response = await api.get(`/periods/${period.id}`)
    console.log('期数详情响应:', response)
    
    if (response.success) {
      currentPeriodDetail.value = response.data
      showPeriodDetailDialog.value = true
    } else {
      ElMessage.error('获取期数详情失败')
    }
  } catch (error) {
    console.error('获取期数详情失败:', error)
    ElMessage.error('获取期数详情失败')
  }
}

// 删除期数
const deletePeriod = async (period) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除期数"${period.name}"吗？这将删除所有相关数据和截图文件。`,
      '确认删除',
      { type: 'warning' }
    )
    
    const response = await api.delete(`/periods/${period.id}`)
    if (response.success) {
      ElMessage.success('删除成功')
      await loadPeriods()
      await loadStats()
    } else {
      ElMessage.error(response.message || '删除失败')
    }
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除期数失败:', error)
      ElMessage.error('删除期数失败')
    }
  }
}

// 删除提交记录
const deleteSubmission = async (periodId, submissionId) => {
  try {
    await ElMessageBox.confirm('确定要删除这个提交记录吗？', '确认删除', { type: 'warning' })
    
    const response = await api.delete(`/periods/${periodId}/submissions/${submissionId}`)
    if (response.success) {
      ElMessage.success('删除成功')
      // 重新加载期数详情
      await viewPeriodDetail({ id: periodId })
      await loadStats()
    } else {
      ElMessage.error(response.message || '删除失败')
    }
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除提交记录失败:', error)
      ElMessage.error('删除提交记录失败')
    }
  }
}

// 抽奖
const drawLottery = async () => {
  try {
    if (!lotteryForm.periodId) {
      ElMessage.error('请选择期数')
      return
    }
    
    lotteryLoading.value = true
    
    console.log('开始抽奖:', {
      periodId: lotteryForm.periodId,
      platformType: lotteryForm.platformType,
      prizeCount: lotteryForm.prizeCount,
      prizeName: lotteryForm.prizeName
    })
    
    const response = await api.post(`/lottery/draw/${lotteryForm.periodId}`, {
      prizeCount: lotteryForm.prizeCount,
      prizeName: lotteryForm.prizeName,
      platformType: lotteryForm.platformType
    })
    
    if (response.success) {
      ElMessage.success(response.message || '抽奖完成')
      // 加载抽奖结果
      await loadLotteryResults()
    } else {
      ElMessage.error(response.message || '抽奖失败')
    }
  } catch (error) {
    console.error('抽奖失败:', error)
    ElMessage.error(error.response?.data?.message || '抽奖失败')
  } finally {
    lotteryLoading.value = false
  }
}

// 加载抽奖结果
const loadLotteryResults = async () => {
  if (!lotteryForm.periodId) {
    lotteryResults.value = []
    return
  }
  
  try {
    console.log('加载抽奖结果，期数ID:', lotteryForm.periodId)
    const response = await api.get(`/lottery/results/${lotteryForm.periodId}`)
    console.log('抽奖结果响应:', response)
    
    if (response.success) {
      lotteryResults.value = response.data
      console.log('抽奖结果加载成功:', lotteryResults.value)
    } else {
      lotteryResults.value = []
      console.log('没有抽奖结果')
    }
  } catch (error) {
    console.error('加载抽奖结果失败:', error)
    lotteryResults.value = []
  }
}

// 查看截图
const viewScreenshot = (filename) => {
  if (!filename) {
    ElMessage.error('截图文件不存在')
    return
  }
  
  console.log('查看截图:', filename)
  imageError.value = false
  
  // 根据环境判断图片路径
  const isDev = import.meta.env.DEV
  const baseURL = isDev ? '' : window.location.origin
  
  // 生产环境使用完整URL，开发环境使用代理路径
  screenshotUrl.value = isDev 
    ? `/uploads/${filename}` 
    : `${baseURL}/uploads/${filename}`
    
  console.log('图片URL:', screenshotUrl.value)
  showScreenshotDialog.value = true
}

// 图片加载错误处理
const handleImageError = () => {
  console.error('图片加载失败:', screenshotUrl.value)
  imageError.value = true
}

// 图片加载成功处理
const handleImageLoad = () => {
  console.log('图片加载成功:', screenshotUrl.value)
  imageError.value = false
}

// 初始化
onMounted(async () => {
  console.log('管理员面板初始化...')
  await loadStats()
  await loadPeriods()
})
</script>

<style scoped>
.admin-dashboard {
  min-height: 100vh;
  background: #f5f5f5;
}

.dashboard-header {
  background: white;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 20px;
}

.header-left h2 {
  margin: 0;
  color: #333;
}

.stats-section {
  padding: 20px 0;
}

.stat-card {
  text-align: center;
}

.stat-item {
  padding: 20px;
}

.stat-value {
  font-size: 2rem;
  font-weight: bold;
  color: #409eff;
  margin-bottom: 10px;
}

.stat-label {
  color: #666;
  font-size: 0.9rem;
}

.platform-stat {
  padding: 10px;
  border-bottom: 1px solid #eee;
  font-size: 16px;
  display: flex;
  align-items: center;
}

.platform-stat:last-child {
  border-bottom: none;
}

.platform-icon {
  margin-right: 8px;
  font-size: 18px;
}

.section-header {
  margin-bottom: 20px;
}

.periods-section,
.lottery-section {
  padding: 20px 0;
}

.lottery-info {
  margin: 20px 0;
}

.lottery-info .el-alert {
  border-radius: 8px;
}

.period-detail-header {
  margin-bottom: 20px;
}

.platform-stats-detail {
  margin: 20px 0;
}

.platform-stats-detail h4 {
  margin-bottom: 15px;
  color: #333;
}

.platform-stat-card {
  text-align: center;
  margin-bottom: 10px;
}

.platform-stat-item {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px;
}

.platform-stat-item .platform-icon {
  font-size: 24px;
  margin-right: 10px;
}

.platform-name {
  font-weight: bold;
  color: #333;
}

.platform-count {
  color: #409eff;
  font-size: 18px;
  font-weight: bold;
}

.account-id {
  font-family: monospace;
  background: #f5f7fa;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 13px;
}

:deep(.el-tabs__content) {
  padding: 0 20px;
}

:deep(.el-main) {
  padding: 20px;
}
</style>