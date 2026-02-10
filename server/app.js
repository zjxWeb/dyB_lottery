const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase } = require('./config/database');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 信任代理，正确获取客户端IP
app.set('trust proxy', true);

// 静态文件服务
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 路由
app.use('/api/admin', require('./routes/admin'));
app.use('/api/submissions', require('./routes/submissions'));
app.use('/api/periods', require('./routes/periods'));
app.use('/api/lottery', require('./routes/lottery'));

// 错误处理中间件
app.use((error, req, res, next) => {
  console.error('服务器错误:', error);
  res.status(500).json({
    success: false,
    message: '服务器内部错误'
  });
});

// 初始化数据库
initDatabase();

app.listen(PORT, () => {
  console.log(`服务器运行在端口 ${PORT}`);
});