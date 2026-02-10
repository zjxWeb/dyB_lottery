const express = require('express');
const jwt = require('jsonwebtoken');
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

// 进行抽奖
router.post('/draw/:periodId', verifyAdmin, async (req, res) => {
  try {
    const periodId = req.params.periodId;
    const { prizeCount = 1, prizeName = '幸运奖', platformType } = req.body;

    console.log('抽奖参数:', { periodId, prizeCount, prizeName, platformType });

    // 构建查询条件
    let query = 'SELECT * FROM submissions WHERE period_id = ?';
    let params = [periodId];

    // 如果指定了平台类型，添加平台筛选
    if (platformType && platformType.trim() !== '') {
      query += ' AND platform_type = ?';
      params.push(platformType);
    }

    // 获取符合条件的参与者
    const [submissions] = await pool.execute(query, params);

    console.log('符合条件的参与者数量:', submissions.length);

    if (submissions.length === 0) {
      return res.status(400).json({
        success: false,
        message: platformType ? `该期数在${platformType}平台没有参与者` : '该期数没有参与者'
      });
    }

    if (prizeCount > submissions.length) {
      return res.status(400).json({
        success: false,
        message: `奖品数量(${prizeCount})不能超过参与者数量(${submissions.length})`
      });
    }

    // 随机抽取获奖者
    const shuffled = submissions.sort(() => 0.5 - Math.random());
    const winners = shuffled.slice(0, prizeCount);

    // 保存抽奖结果
    const results = [];
    for (const winner of winners) {
      const [result] = await pool.execute(
        'INSERT INTO lottery_results (period_id, submission_id, prize_name) VALUES (?, ?, ?)',
        [periodId, winner.id, prizeName]
      );
      
      results.push({
        id: result.insertId,
        submission: winner,
        prizeName
      });
    }

    console.log('抽奖完成，获奖者数量:', results.length);

    res.json({
      success: true,
      message: `抽奖完成！从${submissions.length}名参与者中抽出${results.length}名获奖者`,
      data: results
    });
  } catch (error) {
    console.error('抽奖错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误: ' + error.message
    });
  }
});

// 获取抽奖结果
router.get('/results/:periodId', verifyAdmin, async (req, res) => {
  try {
    const periodId = req.params.periodId;

    const [results] = await pool.execute(`
      SELECT lr.*, s.platform_type, s.platform_id, s.screenshot_path, s.created_at as submission_date
      FROM lottery_results lr
      JOIN submissions s ON lr.submission_id = s.id
      WHERE lr.period_id = ?
      ORDER BY lr.created_at DESC
    `, [periodId]);

    res.json({
      success: true,
      data: results
    });
  } catch (error) {
    console.error('获取抽奖结果错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

// 删除抽奖结果
router.delete('/results/:resultId', verifyAdmin, async (req, res) => {
  try {
    const resultId = req.params.resultId;

    await pool.execute('DELETE FROM lottery_results WHERE id = ?', [resultId]);

    res.json({
      success: true,
      message: '抽奖结果删除成功'
    });
  } catch (error) {
    console.error('删除抽奖结果错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

module.exports = router;