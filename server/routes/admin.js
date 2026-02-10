const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');
const router = express.Router();

// 管理员登录
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    // 检查是否是默认管理员账号
    if (username === 'admin' && password === '2206210762pbdxhx') {
      const token = jwt.sign(
        { username: 'admin', isAdmin: true },
        process.env.JWT_SECRET,
        { expiresIn: '24h' }
      );
      
      return res.json({
        success: true,
        token,
        message: '登录成功'
      });
    }

    // 查询数据库中的管理员
    const [rows] = await pool.execute(
      'SELECT * FROM admins WHERE username = ?',
      [username]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: '用户名或密码错误'
      });
    }

    const admin = rows[0];
    const isValidPassword = await bcrypt.compare(password, admin.password);

    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: '用户名或密码错误'
      });
    }

    const token = jwt.sign(
      { id: admin.id, username: admin.username, isAdmin: true },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      success: true,
      token,
      message: '登录成功'
    });
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

// 验证管理员token的中间件
const verifyAdmin = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({
      success: false,
      message: '未提供认证令牌'
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.isAdmin) {
      return res.status(403).json({
        success: false,
        message: '权限不足'
      });
    }
    req.admin = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: '无效的认证令牌'
    });
  }
};

// 获取统计数据
router.get('/stats', verifyAdmin, async (req, res) => {
  try {
    // 获取总期数
    const [periodCount] = await pool.execute(
      'SELECT COUNT(*) as count FROM periods'
    );

    // 获取总提交数
    const [submissionCount] = await pool.execute(
      'SELECT COUNT(*) as count FROM submissions'
    );

    // 获取各平台统计
    const [platformStats] = await pool.execute(`
      SELECT platform_type, COUNT(*) as count 
      FROM submissions 
      GROUP BY platform_type
    `);

    // 获取每期统计
    const [periodStats] = await pool.execute(`
      SELECT p.name, p.id, COUNT(s.id) as submission_count,
             p.start_date, p.end_date, p.status
      FROM periods p
      LEFT JOIN submissions s ON p.id = s.period_id
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `);

    res.json({
      success: true,
      data: {
        totalPeriods: periodCount[0].count,
        totalSubmissions: submissionCount[0].count,
        platformStats,
        periodStats
      }
    });
  } catch (error) {
    console.error('获取统计数据错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

module.exports = router;