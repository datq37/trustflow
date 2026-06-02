const express = require('express');
const router = express.Router();
const { hashPassword, verifyPassword, signToken } = require('../crypto');
const { getUserByEmail, addUser } = require('../db');

/**
 * @route   POST /api/auth/register
 * @desc    Đăng ký tài khoản người dùng mới (Buyer hoặc Freelancer)
 * @access  Public
 */
router.post('/register', (req, res) => {
  const { firstName, lastName, email, password, role } = req.body;

  // 1. Kiểm tra trường bắt buộc
  if (!firstName || !lastName || !email || !password || !role) {
    return res.status(400).json({
      success: false,
      message: 'Vui lòng điền đầy đủ các thông tin bắt buộc.'
    });
  }

  // 2. Kiểm tra vai trò hợp lệ
  const normalizedRole = role.toLowerCase();
  if (normalizedRole !== 'buyer' && normalizedRole !== 'freelancer') {
    return res.status(400).json({
      success: false,
      message: 'Vai trò người dùng không hợp lệ. Phải là buyer hoặc freelancer.'
    });
  }

  // 3. Kiểm tra email định dạng hợp lệ
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({
      success: false,
      message: 'Định dạng email không hợp lệ.'
    });
  }

  // 4. Kiểm tra độ dài mật khẩu
  if (password.length < 8) {
    return res.status(400).json({
      success: false,
      message: 'Mật khẩu phải chứa ít nhất 8 ký tự.'
    });
  }

  // 5. Kiểm tra email đã được đăng ký chưa
  const existingUser = getUserByEmail(email);
  if (existingUser) {
    return res.status(400).json({
      success: false,
      message: 'Email này đã được sử dụng bởi một tài khoản khác.'
    });
  }

  try {
    // 6. Mã hóa mật khẩu
    const { salt, hash } = hashPassword(password);
    const fullName = `${firstName} ${lastName}`.trim();

    // 7. Khởi tạo hồ sơ người dùng tùy thuộc vai trò
    let initialProfile = {};
    if (normalizedRole === 'buyer') {
      initialProfile = {
        Name: fullName,
        Email: email,
        Phone: '',
        Bio: ''
      };
    } else {
      initialProfile = {
        displayName: fullName,
        email: email,
        title: '',
        bio: '',
        avatarUrl: '',
        experience: '',
        category: '',
        skills: [],
        languages: [],
        pricing: 'Hourly',
        rate: ''
      };
    }

    const newUser = {
      name: fullName,
      email: email.toLowerCase(),
      role: normalizedRole,
      password: hash,
      salt: salt,
      profile: initialProfile
    };

    // 8. Lưu người dùng vào database
    addUser(newUser);

    // 9. Sinh mã xác thực JWT Token
    const token = signToken({ email: newUser.email, role: newUser.role });

    // Trả về thông tin an toàn của người dùng kèm Token
    return res.status(201).json({
      success: true,
      message: 'Đăng ký tài khoản thành công!',
      token: token,
      user: {
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        profile: newUser.profile
      }
    });
  } catch (error) {
    console.error('Lỗi API đăng ký:', error);
    return res.status(500).json({
      success: false,
      message: 'Đã xảy ra lỗi hệ thống khi đăng ký tài khoản.'
    });
  }
});

/**
 * @route   POST /api/auth/login
 * @desc    Đăng nhập tài khoản người dùng
 * @access  Public
 */
router.post('/login', (req, res) => {
  const { email, password } = req.body;

  // 1. Kiểm tra đầu vào
  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: 'Vui lòng cung cấp đầy đủ email và mật khẩu.'
    });
  }

  try {
    // 2. Tìm người dùng
    const user = getUserByEmail(email);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản hoặc mật khẩu không chính xác.'
      });
    }

    // 3. So khớp mật khẩu đã lưu
    const isMatch = verifyPassword(password, user.salt, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản hoặc mật khẩu không chính xác.'
      });
    }

    // 4. Sinh JWT Token
    const token = signToken({ email: user.email, role: user.role });

    return res.status(200).json({
      success: true,
      message: 'Đăng nhập thành công!',
      token: token,
      user: {
        name: user.name,
        email: user.email,
        role: user.role,
        profile: user.profile
      }
    });
  } catch (error) {
    console.error('Lỗi API đăng nhập:', error);
    return res.status(500).json({
      success: false,
      message: 'Đã xảy ra lỗi hệ thống khi đăng nhập.'
    });
  }
});

module.exports = router;
