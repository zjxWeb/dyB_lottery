const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { pool } = require('../config/database');
const router = express.Router();

// 配置文件上传
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 增加到10MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('只允许上传图片文件 (jpg, png, gif, webp)'));
    }
  }
});

// 获取当前活跃期数
router.get('/current-period', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM periods WHERE status = "active" ORDER BY created_at DESC LIMIT 1'
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '当前没有活跃的抽奖期数'
      });
    }

    res.json({
      success: true,
      data: rows[0]
    });
  } catch (error) {
    console.error('获取当前期数错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

// 提交参与信息
router.post('/submit', (req, res) => {
  upload.single('screenshot')(req, res, async (err) => {
    try {
      // 处理multer错误
      if (err) {
        console.error('文件上传错误:', err);
        
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            success: false,
            message: '文件大小超过限制，请上传小于10MB的图片'
          });
        }
        
        if (err.message.includes('只允许上传图片文件')) {
          return res.status(400).json({
            success: false,
            message: '只允许上传图片文件 (jpg, png, gif, webp)'
          });
        }
        
        return res.status(400).json({
          success: false,
          message: '文件上传失败: ' + err.message
        });
      }

      const { platformType, platformId } = req.body;
      // 修复IP获取问题
      const userIp = req.headers['x-forwarded-for'] || 
                     req.connection.remoteAddress || 
                     req.socket.remoteAddress ||
                     (req.connection.socket ? req.connection.socket.remoteAddress : null) ||
                     '127.0.0.1';

      console.log('收到提交请求:', { platformType, platformId, userIp, hasFile: !!req.file });

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: '请上传截图'
        });
      }

      if (!platformType || !platformId) {
        // 删除已上传的文件
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(400).json({
          success: false,
          message: '请填写完整信息'
        });
      }

      // 获取当前活跃期数
      const [periodRows] = await pool.execute(
        'SELECT * FROM periods WHERE status = "active" ORDER BY created_at DESC LIMIT 1'
      );

      if (periodRows.length === 0) {
        // 删除刚上传的文件
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(400).json({
          success: false,
          message: '当前没有活跃的抽奖期数'
        });
      }

      const currentPeriod = periodRows[0];

      // 检查该账号是否已经在本期参与过
      const [existingSubmission] = await pool.execute(
        'SELECT * FROM submissions WHERE period_id = ? AND platform_type = ? AND platform_id = ?',
        [currentPeriod.id, platformType, platformId]
      );

      if (existingSubmission.length > 0) {
        // 删除刚上传的文件
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        
        const platformName = {
          'douyin': '抖音',
          'bilibili': 'B站', 
          'xiaohongshu': '小红书'
        }[platformType] || platformType;
        
        return res.status(400).json({
          success: false,
          message: `该${platformName}账号 "${platformId}" 已经参与过本期抽奖了`
        });
      }

      // 保存提交信息
      const [result] = await pool.execute(
        'INSERT INTO submissions (period_id, platform_type, platform_id, screenshot_path, user_ip) VALUES (?, ?, ?, ?, ?)',
        [currentPeriod.id, platformType, platformId, req.file.filename, userIp]
      );

      console.log('提交成功:', { submissionId: result.insertId });

      res.json({
        success: true,
        message: '提交成功！祝您好运！',
        data: {
          submissionId: result.insertId
        }
      });
    } catch (error) {
      console.error('提交错误:', error);
      // 如果有文件上传，删除文件
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      res.status(500).json({
        success: false,
        message: '服务器错误: ' + error.message
      });
    }
  });
});

module.exports = router;