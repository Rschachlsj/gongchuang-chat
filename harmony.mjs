import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dir = join(root, 'HarmonyChat');
const page = 'entry/src/main/ets/pages/Index.ets';
const entry = join(root, 'Index.ets');
function write(file, value) {
  const path = join(dir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof value === 'string' ? value : JSON.stringify(value,null,2) + '\n', { flag:'wx' });
}
if (existsSync(dir)) {
  if (!existsSync(join(dir, page)) || readFileSync(join(dir,page),'utf8') !== readFileSync(entry,'utf8')) {
    throw Error('已有 HarmonyChat 工程。请先对比根目录和工程中的 Index.ets，手动合并，避免覆盖本地改动。');
  }
  console.log('已有 HarmonyChat 工程，入口页一致。');
} else {
  write('build-profile.json5', {
    app:{ signingConfigs:[], products:[{name:'default',compatibleSdkVersion:'5.0.0(12)',runtimeOS:'HarmonyOS'}],
      buildModeSet:[{name:'debug'},{name:'release'}]},
    modules:[{name:'entry',srcPath:'./entry',targets:[{name:'default',applyToProducts:['default']}]}]
  });
  write('oh-package.json5',{modelVersion:'6.0.0',name:'gongchuangchat',version:'0.1.0',dependencies:{}});
  write('hvigor/hvigor-config.json5',{modelVersion:'6.0.0',dependencies:{}});
  write('hvigorfile.ts',"import { appTasks } from '@ohos/hvigor-ohos-plugin';\nexport default { system: appTasks, plugins: [] };\n");
  write('entry/hvigorfile.ts',"import { hapTasks } from '@ohos/hvigor-ohos-plugin';\nexport default { system: hapTasks, plugins: [] };\n");
  write('entry/oh-package.json5',{name:'entry',version:'0.1.0',dependencies:{}});
  write('entry/build-profile.json5',{apiType:'stageMode',targets:[{name:'default'}]});
  write('AppScope/app.json5',{app:{bundleName:'dev.gongchuang.chat',vendor:'gongchuang',versionCode:1,versionName:'0.1.0',icon:'$media:chat',label:'$string:app_name'}});
  write('AppScope/resources/base/element/string.json',{string:[{name:'app_name',value:'共创chat'}]});
  write('AppScope/resources/base/media/chat.svg','<svg width="128" height="128" viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="128" height="128" fill="#096A5C"/><path d="M28 30H84V78H45L28 94Z" fill="none" stroke="#FFFFFF" stroke-width="8" stroke-linejoin="round"/><path d="M54 50H102V101L87 90H54Z" fill="#92E4BD"/><circle cx="68" cy="69" r="5" fill="#096A5C"/><circle cx="87" cy="69" r="5" fill="#096A5C"/></svg>');
  write('entry/src/main/module.json5',{module:{name:'entry',type:'entry',mainElement:'EntryAbility',deviceTypes:['phone','tablet'],
    deliveryWithInstall:true,installationFree:false,pages:'$profile:main_pages',requestPermissions:[{name:'ohos.permission.INTERNET'}],
    abilities:[{name:'EntryAbility',srcEntry:'./ets/entryability/EntryAbility.ets',icon:'$media:chat',label:'$string:app_name',
    startWindowIcon:'$media:chat',startWindowBackground:'$color:start',exported:true,
    skills:[{entities:['entity.system.home'],actions:['ohos.want.action.home']}]}]}});
  write('entry/src/main/resources/base/element/color.json',{color:[{name:'start',value:'#F4F7F7'}]});
  write('entry/src/main/resources/base/profile/main_pages.json',{src:['pages/Index']});
  write('entry/src/main/ets/entryability/EntryAbility.ets',
    "import { UIAbility } from '@kit.AbilityKit'\nimport { window } from '@kit.ArkUI'\n\nexport default class EntryAbility extends UIAbility {\n  onWindowStageCreate(stage: window.WindowStage): void {\n    try {\n      stage.loadContent('pages/Index').catch(() => { console.error('页面加载失败') })\n    } catch {\n      console.error('窗口初始化失败')\n    }\n  }\n}\n");
  write(page,readFileSync(entry,'utf8'));
  console.log('请用 DevEco Studio 打开 HarmonyChat 文件夹。');
}
