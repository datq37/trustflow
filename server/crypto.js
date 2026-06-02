const crypto = require('crypto');

// Khóa bí mật dùng để ký JWT - có thể ghi đè bằng biến môi trường
const JWT_SECRET = process.env.JWT_SECRET || 'trustflow_secure_escrow_gemini_key_2026';

/**
 * Mã hóa Base64url (theo tiêu chuẩn JWT RFC 7515)
 * @param {string|Buffer} str
 * @returns {string}
 */
function base64urlEncode(str) {
  const buf = Buffer.isBuffer(str) ? str : Buffer.from(str);
  return buf.toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

/**
 * Giải mã Base64url
 * @param {string} str
 * @returns {string}
 */
function base64urlDecode(str) {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  return Buffer.from(base64, 'base64').toString('utf8');
}

/**
 * Băm mật khẩu sử dụng PBKDF2 (chuẩn công nghiệp bảo mật cao)
 * @param {string} password Mật khẩu gốc
 * @returns {Object} { salt: string, hash: string }
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return { salt, hash };
}

/**
 * Kiểm tra mật khẩu có khớp với muối băm không
 * @param {string} password Mật khẩu nhập vào
 * @param {string} salt Muối ngẫu nhiên đã lưu
 * @param {string} hash Chuỗi băm đã lưu
 * @returns {boolean}
 */
function verifyPassword(password, salt, hash) {
  const inputHash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  
  // So khớp an toàn thời gian cố định (timing attack prevention)
  const buf1 = Buffer.from(hash, 'hex');
  const buf2 = Buffer.from(inputHash, 'hex');
  
  if (buf1.length !== buf2.length) return false;
  return crypto.timingSafeEqual(buf1, buf2);
}

/**
 * Ký mã thông báo JWT (lắp ráp header, payload và chữ ký HMAC-SHA256)
 * @param {Object} payload Dữ liệu đính kèm vào token
 * @param {number} [expiresIn=604800] Thời hạn sống của token (giây, mặc định 7 ngày)
 * @returns {string} Mã JWT Token
 */
function signToken(payload, expiresIn = 604800) {
  const header = {
    alg: 'HS256',
    typ: 'JWT'
  };

  const currentSecs = Math.floor(Date.now() / 1000);
  const jwtPayload = {
    ...payload,
    iat: currentSecs,
    exp: currentSecs + expiresIn
  };

  const encodedHeader = base64urlEncode(JSON.stringify(header));
  const encodedPayload = base64urlEncode(JSON.stringify(jwtPayload));
  
  // Tạo chữ ký số HMAC-SHA256
  const hmac = crypto.createHmac('sha256', JWT_SECRET);
  hmac.update(`${encodedHeader}.${encodedPayload}`);
  const signature = base64urlEncode(hmac.digest());

  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

/**
 * Xác thực mã thông báo JWT và trả về dữ liệu giải mã
 * @param {string} token Mã JWT Token
 * @returns {Object} Dữ liệu giải mã trong payload
 * @throws {Error} Nếu token không hợp lệ hoặc hết hạn
 */
function verifyToken(token) {
  if (!token) throw new Error('Token trống.');

  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Định dạng Token không đúng cấu trúc JWT.');
  }

  const [encodedHeader, encodedPayload, signature] = parts;
  
  // Xác thực lại chữ ký số
  const hmac = crypto.createHmac('sha256', JWT_SECRET);
  hmac.update(`${encodedHeader}.${encodedPayload}`);
  const expectedSignature = base64urlEncode(hmac.digest());

  // So sánh chữ ký an toàn thời gian cố định
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSignature);
  const isValidSignature = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

  if (!isValidSignature) {
    throw new Error('Chữ ký số JWT không hợp lệ.');
  }

  // Giải mã Payload
  const payload = JSON.parse(base64urlDecode(encodedPayload));
  
  // Kiểm tra thời hạn hết hạn
  const currentSecs = Math.floor(Date.now() / 1000);
  if (payload.exp && currentSecs > payload.exp) {
    throw new Error('Mã thông báo JWT đã hết hạn sử dụng.');
  }

  return payload;
}

module.exports = {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken
};
