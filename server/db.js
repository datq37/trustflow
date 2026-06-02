const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'users.json');

// Đảm bảo thư mục dữ liệu tồn tại
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Khởi tạo file database nếu chưa tồn tại
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2), 'utf8');
}

/**
 * Đọc danh sách tất cả người dùng từ database JSON
 * @returns {Array} Danh sách người dùng
 */
function getUsers() {
  try {
    const rawData = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(rawData);
  } catch (error) {
    console.error('Lỗi đọc cơ sở dữ liệu JSON:', error);
    return [];
  }
}

/**
 * Ghi danh sách người dùng vào database JSON một cách an toàn (atomic write)
 * @param {Array} users Danh sách người dùng mới
 */
function saveUsers(users) {
  const tempFile = `${DB_FILE}.tmp`;
  try {
    fs.writeFileSync(tempFile, JSON.stringify(users, null, 2), 'utf8');
    fs.renameSync(tempFile, DB_FILE);
  } catch (error) {
    console.error('Lỗi ghi cơ sở dữ liệu JSON:', error);
    if (fs.existsSync(tempFile)) {
      try { fs.unlinkSync(tempFile); } catch (_) {}
    }
    throw new Error('Không thể lưu trữ dữ liệu vào database.');
  }
}

/**
 * Lấy người dùng theo Email
 * @param {string} email
 * @returns {Object|null}
 */
function getUserByEmail(email) {
  if (!email) return null;
  const users = getUsers();
  return users.find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
}

/**
 * Thêm một người dùng mới vào hệ thống
 * @param {Object} user 
 */
function addUser(user) {
  const users = getUsers();
  users.push(user);
  saveUsers(users);
}

/**
 * Cập nhật thông tin hồ sơ của người dùng
 * @param {string} email Email của tài khoản cần cập nhật
 * @param {Object} updates Các trường thông tin cần cập nhật
 * @returns {Object|null} Thông tin người dùng sau khi cập nhật (không chứa password)
 */
function updateUserProfile(email, updates) {
  const users = getUsers();
  const index = users.findIndex(u => u.email.toLowerCase() === email.toLowerCase());
  
  if (index === -1) return null;
  
  // Tránh đè các trường nhạy cảm nếu có
  const { password, email: _, role: __, ...allowedUpdates } = updates;
  
  // Tiến hành cập nhật
  users[index] = {
    ...users[index],
    profile: {
      ...users[index].profile,
      ...allowedUpdates
    }
  };
  
  saveUsers(users);
  
  // Trả về thông tin người dùng không kèm password
  const { password: ___, ...userWithoutPassword } = users[index];
  return userWithoutPassword;
}

module.exports = {
  getUsers,
  saveUsers,
  getUserByEmail,
  addUser,
  updateUserProfile
};
