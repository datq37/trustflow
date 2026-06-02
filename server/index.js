const express = require('express');
const path = require('path');

// Khởi tạo Express App
const app = express();
const PORT = process.env.PORT || 8099;

// Cấu hình Middleware
app.use(express.json()); // Hỗ trợ JSON-encoded bodies
app.use(express.urlencoded({ extended: true })); // Hỗ trợ URL-encoded bodies

// Cấu hình CORS để cho phép frontend gọi từ các cổng khác (ví dụ: localhost:8000 của UmiJS)
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Route chào mừng cơ bản
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Chào mừng bạn đến với API backend của TrustFlow!',
    version: '1.0.0',
    status: 'online'
  });
});

// Import các router phân hệ
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');

// Đăng ký API Routes
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);

// Middleware xử lý lỗi tập trung (Global Error Handler)
app.use((err, req, res, next) => {
  console.error('Lỗi server chưa được xử lý:', err.stack);
  res.status(500).json({
    success: false,
    message: 'Đã xảy ra lỗi nội bộ máy chủ.',
    error: process.env.NODE_ENV === 'development' ? err.message : {}
  });
});

// Khởi chạy server lắng nghe kết nối
app.listen(PORT, () => {
  console.log(`=================================================`);
  console.log(`🚀 TRUSTFLOW BACKEND SERVER ĐANG CHẠY...`);
  console.log(`🌐 URL: http://localhost:${PORT}`);
  console.log(`📅 Thời gian: ${new Date().toLocaleString()}`);
  console.log(`=================================================`);
});

module.exports = app; // Xuất ra phục vụ mục đích kiểm thử
