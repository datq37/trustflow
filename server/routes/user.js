const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { getUserByEmail, updateUserProfile } = require('../db');

/**
 * @route   GET /api/user/profile
 * @desc    Lấy thông tin hồ sơ của người dùng hiện tại
 * @access  Private (Cần JWT Token)
 */
router.get('/profile', authMiddleware, (req, res) => {
  try {
    // Lấy thông tin mới nhất từ cơ sở dữ liệu dựa trên email đã xác thực
    const user = getUserByEmail(req.user.email);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy hồ sơ người dùng.'
      });
    }

    return res.status(200).json({
      success: true,
      role: user.role,
      name: user.name,
      email: user.email,
      profile: user.profile
    });
  } catch (error) {
    console.error('Lỗi API lấy hồ sơ:', error);
    return res.status(500).json({
      success: false,
      message: 'Đã xảy ra lỗi hệ thống khi lấy thông tin hồ sơ.'
    });
  }
});

/**
 * @route   PUT /api/user/profile
 * @desc    Cập nhật thông tin hồ sơ người dùng
 * @access  Private (Cần JWT Token)
 */
router.put('/profile', authMiddleware, (req, res) => {
  const updates = req.body;

  if (!updates || Object.keys(updates).length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Vui lòng cung cấp thông tin cập nhật.'
    });
  }

  try {
    // Tiến hành cập nhật hồ sơ trong database
    const updatedUser = updateUserProfile(req.user.email, updates);
    
    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy hồ sơ người dùng để cập nhật.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Hồ sơ đã được cập nhật thành công!',
      role: updatedUser.role,
      name: updatedUser.name,
      email: updatedUser.email,
      profile: updatedUser.profile
    });
  } catch (error) {
    console.error('Lỗi API cập nhật hồ sơ:', error);
    return res.status(500).json({
      success: false,
      message: 'Đã xảy ra lỗi hệ thống khi cập nhật hồ sơ.'
    });
  }
});

module.exports = router;
