import { mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const cap = 'node_modules/@capacitor/cli/bin/capacitor';
if (!existsSync(cap)) throw Error('请先在项目根目录运行 npm ci');
mkdirSync('www', { recursive: true });
copyFileSync('index.html', 'www/index.html');
const selected = process.argv.slice(2);
const platforms = selected.length ? selected : (process.platform === 'darwin' ? ['android','ios'] : ['android']);
for (const platform of platforms) {
  if (!['android','ios'].includes(platform)) throw Error('请选择 android 或 ios');
  if (platform === 'ios' && process.platform !== 'darwin') throw Error('请在有 Xcode 的 Mac 上生成并构建 iOS 工程');
  const action = existsSync(platform) ? 'sync' : 'add';
  execFileSync(process.execPath, [cap, action, platform], { stdio: 'inherit' });
}
