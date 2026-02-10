const express = require('express');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const { pool } = require('../config/database');
const router = express.Router();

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

// 获取所有期数
router.get('/', verifyAdmin, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT p.*, COUNT(s.id) as submission_count
      FROM periods p
      LEFT JOIN submissions s ON p.id = s.period_id
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `);

    res.json({
      success: true,
      data: rows
    });
  } catch (error) {
    console.error('获取期数列表错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

// 创建新期数
router.post('/', verifyAdmin, async (req, res) => {
  try {
    const { name, startDate, endDate } = req.body;

    if (!name || !startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: '请填写完整信息'
      });
    }

    // 格式化日期时间
    const formatDateTime = (dateStr) => {
      const date = new Date(dateStr);
      return date.toISOString().slice(0, 19).replace('T', ' ');
    };

    const formattedStartDate = formatDateTime(startDate);
    const formattedEndDate = formatDateTime(endDate);

    console.log('创建期数:', { name, startDate: formattedStartDate, endDate: formattedEndDate });

    // 结束之前的活跃期数
    await pool.execute(
      'UPDATE periods SET status = "ended" WHERE status = "active"'
    );

    // 创建新期数
    const [result] = await pool.execute(
      'INSERT INTO periods (name, start_date, end_date, status) VALUES (?, ?, ?, "active")',
      [name, formattedStartDate, formattedEndDate]
    );

    res.json({
      success: true,
      message: '期数创建成功',
      data: { id: result.insertId }
    });
  } catch (error) {
    console.error('创建期数错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误: ' + error.message
    });
  }
});

// 获取期数详情和参与者
router.get('/:id', verifyAdmin, async (req, res) => {
  try {
    const periodId = req.params.id;

    // 获取期数信息
    const [periodRows] = await pool.execute(
      'SELECT * FROM periods WHERE id = ?',
      [periodId]
    );

    if (periodRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '期数不存在'
      });
    }

    // 获取参与者列表
    const [submissions] = await pool.execute(
      'SELECT * FROM submissions WHERE period_id = ? ORDER BY created_at DESC',
      [periodId]
    );

    // 获取各平台统计
    const [platformStats] = await pool.execute(`
      SELECT platform_type, COUNT(*) as count 
      FROM submissions 
      WHERE period_id = ?
      GROUP BY platform_type
    `, [periodId]);

    res.json({
      success: true,
      data: {
        period: periodRows[0],
        submissions,
        platformStats
      }
    });
  } catch (error) {
    console.error('获取期数详情错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

// 删除期数（包括相关截图）
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    const periodId = req.params.id;

    // 获取该期数的所有截图文件
    const [submissions] = await pool.execute(
      'SELECT screenshot_path FROM submissions WHERE period_id = ?',
      [periodId]
    );

    // 删除截图文件
    submissions.forEach(submission => {
      const filePath = path.join(__dirname, '../uploads', submission.screenshot_path);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    });

    // 删除数据库记录（外键约束会自动删除相关记录）
    await pool.execute('DELETE FROM periods WHERE id = ?', [periodId]);

    res.json({
      success: true,
      message: '期数删除成功'
    });
  } catch (error) {
    console.error('删除期数错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

// 删除单个截图
router.delete('/:periodId/submissions/:submissionId', verifyAdmin, async (req, res) => {
  try {
    const { periodId, submissionId } = req.params;

    // 获取截图文件路径
    const [rows] = await pool.execute(
      'SELECT screenshot_path FROM submissions WHERE id = ? AND period_id = ?',
      [submissionId, periodId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '提交记录不存在'
      });
    }

    // 删除文件
    const filePath = path.join(__dirname, '../uploads', rows[0].screenshot_path);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // 删除数据库记录
    await pool.execute('DELETE FROM submissions WHERE id = ?', [submissionId]);

    res.json({
      success: true,
      message: '截图删除成功'
    });
  } catch (error) {
    console.error('删除截图错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

module.exports = router;