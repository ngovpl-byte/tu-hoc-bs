'use strict';

require('../db/loadEnv');
const { initDb } = require('../db/database');
const { exportStaticSite } = require('../services/staticExporter');

(async () => {
  try {
    const db = await initDb();
    const outArg = process.argv[2];
    const result = await exportStaticSite({ db, outDir: outArg });
    console.log('✅ Xuất bản web tĩnh thành công!');
    console.log(`   - Thư mục: ${result.outDir}`);
    console.log(`   - Số trang HTML: ${result.pagesCount}`);
    console.log(`   - Số ứng dụng: ${result.appsCount}`);
    console.log(`   - Tổng số file: ${result.totalFiles}`);
    process.exit(0);
  } catch (err) {
    console.error('❌ Lỗi xuất bản web tĩnh:', err);
    process.exit(1);
  }
})();
