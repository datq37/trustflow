const { verifyToken } = require('../crypto');
const { getUserByEmail } = require('../db');

/**
 * Middleware xác thực yêu cầu sử dụng JWT
 */
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader) {
    return res.status(401).json({
      success: false,
      message: 'Không tìm thấy thông tin xác thực. Quyền truy cập bị từ chối.'
    });
  }

  // Tách chuỗi Bearer <Token>
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({
      success: false,
      message: 'Định dạng mã xác thực không hợp lệ. Vui lòng sử dụng Bearer Token.'
    });
  }

  const token = parts[1];

  try {
    // Giải mã và kiểm tra hạn dùng Token
    const decoded = verifyToken(token);
    
    // Kiểm tra người dùng có tồn tại trong database không
    const user = getUserByEmail(decoded.email);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản liên kết với mã xác thực này không tồn tại.'
      });
    }

    // Gắn thông tin người dùng vào request (không gửi mật khẩu)
    const { password, salt, ...safeUser } = user;
    req.user = safeUser;
    
    next();
  } catch (error) {
    console.error('Lỗi Middleware xác thực:', error.message);
    return res.status(401).json({
      success: false,
      message: `Xác thực thất bại: ${error.message}`
    });
  }
}

module.exports = authMiddleware;
