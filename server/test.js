const http = require('http');
const app = require('./index');

const TEST_PORT = 8199;
let serverInstance;

// Khởi chạy server trên cổng kiểm thử
function startServer() {
  return new Promise((resolve) => {
    serverInstance = app.listen(TEST_PORT, () => {
      console.log(`\n=== 🧪 BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG TRÊN CỔNG ${TEST_PORT} ===\n`);
      resolve();
    });
  });
}

// Hàm tiện ích gửi HTTP request sử dụng module native http
function makeRequest(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const postData = body ? JSON.stringify(body) : '';
    
    const headers = {
      'Content-Type': 'application/json',
    };
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    
    if (body) {
      headers['Content-Length'] = Buffer.byteLength(postData);
    }

    const options = {
      hostname: 'localhost',
      port: TEST_PORT,
      path: path,
      method: method,
      headers: headers
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ statusCode: res.statusCode, body: json });
        } catch (e) {
          resolve({ statusCode: res.statusCode, body: data });
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (body) {
      req.write(postData);
    }
    req.end();
  });
}

// Bảng lưu kết quả kiểm thử
const results = [];
function recordResult(testName, passed, details = '') {
  results.push({ testName, passed, details });
  const status = passed ? '✅ ĐẠT' : '❌ THẤT BẠI';
  console.log(`[${status}] - ${testName} ${details ? `(${details})` : ''}`);
}

async function runTests() {
  await startServer();

  const timestamp = Date.now();
  const testUser = {
    firstName: 'Test',
    lastName: 'Freelancer',
    email: `test_freelancer_${timestamp}@trustflow.com`,
    password: 'SecurePassword123!',
    role: 'freelancer'
  };

  let jwtToken = null;

  try {
    // -----------------------------------------------------------------
    // TEST 1: Kiểm tra trạng thái hoạt động của Server
    // -----------------------------------------------------------------
    const res1 = await makeRequest('GET', '/');
    recordResult(
      'Kiểm tra Home Route',
      res1.statusCode === 200 && res1.body.success === true,
      `Status: ${res1.statusCode}`
    );

    // -----------------------------------------------------------------
    // TEST 2: Kiểm tra Đăng ký Tài khoản Mới
    // -----------------------------------------------------------------
    const res2 = await makeRequest('POST', '/api/auth/register', testUser);
    const registerSuccess = res2.statusCode === 201 && res2.body.success === true && !!res2.body.token;
    if (registerSuccess) {
      jwtToken = res2.body.token;
    }
    recordResult(
      'Đăng ký tài khoản mới (Freelancer)',
      registerSuccess,
      `Status: ${res2.statusCode}, Token sinh ra: ${jwtToken ? 'Có' : 'Không'}`
    );

    // -----------------------------------------------------------------
    // TEST 3: Kiểm tra Đăng ký trùng Email (Phải thất bại)
    // -----------------------------------------------------------------
    const res3 = await makeRequest('POST', '/api/auth/register', testUser);
    recordResult(
      'Ngăn chặn đăng ký trùng Email',
      res3.statusCode === 400 && res3.body.success === false,
      `Status: ${res3.statusCode}, Thông điệp lỗi: "${res3.body.message}"`
    );

    // -----------------------------------------------------------------
    // TEST 4: Kiểm tra Đăng nhập
    // -----------------------------------------------------------------
    const loginCredentials = {
      email: testUser.email,
      password: testUser.password
    };
    const res4 = await makeRequest('POST', '/api/auth/login', loginCredentials);
    recordResult(
      'Đăng nhập tài khoản',
      res4.statusCode === 200 && res4.body.success === true && !!res4.body.token,
      `Status: ${res4.statusCode}`
    );

    // -----------------------------------------------------------------
    // TEST 5: Kiểm tra Lấy Hồ sơ Người dùng (Cần Token)
    // -----------------------------------------------------------------
    const res5 = await makeRequest('GET', '/api/user/profile', null, jwtToken);
    const profileMatches = res5.statusCode === 200 && 
                           res5.body.success === true && 
                           res5.body.email === testUser.email.toLowerCase() &&
                           res5.body.profile.displayName === 'Test Freelancer';
    recordResult(
      'Lấy thông tin hồ sơ (Có JWT Token)',
      profileMatches,
      `Status: ${res5.statusCode}, Tên trong profile: "${res5.body.profile ? res5.body.profile.displayName : 'Không rõ'}"`
    );

    // -----------------------------------------------------------------
    // TEST 6: Kiểm tra Lấy Hồ sơ khi không gửi Token (Phải bị chặn)
    // -----------------------------------------------------------------
    const res6 = await makeRequest('GET', '/api/user/profile');
    recordResult(
      'Chặn truy cập hồ sơ khi không có Token',
      res6.statusCode === 401 && res6.body.success === false,
      `Status: ${res6.statusCode}`
    );

    // -----------------------------------------------------------------
    // TEST 7: Kiểm tra Cập nhật Hồ sơ Người dùng
    // -----------------------------------------------------------------
    const profileUpdates = {
      title: 'Senior Blockchain & Fullstack Developer',
      bio: 'Chuyên gia xây dựng hệ thống Smart Contract & AI-guided solutions.',
      skills: ['Solidity', 'React', 'Node.js', 'Express', 'AI Integration'],
      rate: '$50/hr'
    };
    const res7 = await makeRequest('PUT', '/api/user/profile', profileUpdates, jwtToken);
    const updateSuccess = res7.statusCode === 200 && 
                          res7.body.success === true &&
                          res7.body.profile.title === profileUpdates.title &&
                          res7.body.profile.bio === profileUpdates.bio &&
                          res7.body.profile.skills.length === 5;
    recordResult(
      'Cập nhật thông tin hồ sơ (PUT /profile)',
      updateSuccess,
      `Status: ${res7.statusCode}`
    );

    // -----------------------------------------------------------------
    // TEST 8: Kiểm tra dữ liệu được lưu sau khi cập nhật
    // -----------------------------------------------------------------
    const res8 = await makeRequest('GET', '/api/user/profile', null, jwtToken);
    const dbPersists = res8.statusCode === 200 &&
                       res8.body.profile.title === profileUpdates.title &&
                       res8.body.profile.rate === '$50/hr';
    recordResult(
      'Kiểm tra tính nhất quán và lưu trữ của Database',
      dbPersists,
      `Tiêu đề công việc: "${res8.body.profile.title}"`
    );

  } catch (error) {
    console.error('Lỗi xảy ra trong quá trình chạy kiểm thử:', error);
  } finally {
    // Đóng server
    if (serverInstance) {
      serverInstance.close(() => {
        console.log('\n=== 🛑 ĐÃ ĐÓNG SERVER KIỂM THỬ ===\n');
        printSummary();
      });
    }
  }
}

function printSummary() {
  console.log('========================================================');
  console.log('                 TỔNG HỢP KẾT QUẢ KIỂM THỬ              ');
  console.log('========================================================');
  let allPassed = true;
  
  results.forEach((r, i) => {
    const mark = r.passed ? '✅' : '❌';
    if (!r.passed) allPassed = false;
    console.log(`${i + 1}. ${mark} [${r.passed ? 'PASSED' : 'FAILED'}] - ${r.testName}`);
  });
  
  console.log('--------------------------------------------------------');
  if (allPassed) {
    console.log('🎉 TẤT CẢ CÁC BÀI KIỂM THỬ ĐÃ ĐẠT TIÊU CHUẨN! BACKEND HOẠT ĐỘNG HOÀN HẢO.');
    process.exit(0);
  } else {
    console.log('⚠️ CÓ BÀI KIỂM THỬ THẤT BẠI. VUI LÒNG KIỂM TRA LẠI CODE.');
    process.exit(1);
  }
}

runTests();
