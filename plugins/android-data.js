/** Android: 기록 저장소 한도를 6MB에서 64MB로 늘리고, 끼니 사진은 자동 백업에서 뺀다(25MB를 넘으면 기록까지 백업되지 않는다) */
const { withAndroidManifest, withDangerousMod, withGradleProperties } = require('expo/config-plugins');
const fs = require('fs'); const path = require('path');
// 로그인 표는 그 휴대폰의 열쇠로만 풀 수 있어 옮겨도 쓸 수 없다
const rules = '<exclude domain="file" path="photos/" /><exclude domain="sharedpref" path="SecureStore" />';
module.exports = config => {
  config = withGradleProperties(config, c => { c.modResults = c.modResults.filter(x => x.key !== 'AsyncStorage_db_size_in_MB'); c.modResults.push({ type: 'property', key: 'AsyncStorage_db_size_in_MB', value: '64' }); return c; });
  config = withAndroidManifest(config, c => { const a = c.modResults.manifest.application[0].$; a['android:allowBackup'] = 'true'; a['android:fullBackupContent'] = '@xml/hk_backup'; a['android:dataExtractionRules'] = '@xml/hk_extract'; return c; });
  return withDangerousMod(config, ['android', async c => {
    const dir = path.join(c.modRequest.platformProjectRoot, 'app/src/main/res/xml'); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'hk_backup.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<full-backup-content>\n  ${rules}\n</full-backup-content>\n`);
    fs.writeFileSync(path.join(dir, 'hk_extract.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<data-extraction-rules>\n  <cloud-backup>\n    ${rules}\n  </cloud-backup>\n</data-extraction-rules>\n`);
    return c;
  }]);
};
