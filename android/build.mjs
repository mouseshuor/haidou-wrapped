// Minimal Android build. JDK + Android SDK tools; no Gradle or network dependency.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const android=path.join(root,'android')
const sdk=process.env.ANDROID_HOME||process.env.ANDROID_SDK_ROOT
const jdk=process.env.JAVA_HOME
if(!sdk||!jdk)throw Error('Set ANDROID_HOME and JAVA_HOME before building.')
const release=process.argv.includes('--release')
const androidHome=process.env.ANDROID_USER_HOME||path.join(os.homedir(),'.android')
const keyfile=release?process.env.HAIDOU_KEYSTORE:path.join(androidHome,'haidou-dev.p12')
const alias=release?process.env.HAIDOU_KEY_ALIAS:'androiddebugkey'
if(release&&(!keyfile||!fs.existsSync(keyfile)||!alias||!process.env.HAIDOU_KEY_PASS))throw Error('A local signing key and password are required for a release build.')
const exe=process.platform==='win32'?'.exe':''
const java=name=>path.join(jdk,'bin',name+exe)
const buildTools=path.join(sdk,'build-tools',process.env.ANDROID_BUILD_TOOLS||'36.0.0')
const tool=name=>path.join(buildTools,name+exe)
const platform=path.join(sdk,'platforms','android-36','android.jar')
// The personal build writes to a separate directory and never replaces a public asset.
const privateAt=process.argv.indexOf('--personal')
const personal=privateAt!==-1
function outside(input){
  if(!input)throw Error('The personal build requires a local folder outside the repo.')
  const target=fs.realpathSync(path.resolve(input))
  const rel=path.relative(fs.realpathSync(root),target)
  if(!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel))throw Error('Keep personal files outside the source repository.')
  return target
}
const privateFolder=personal?outside(process.argv[privateAt+1]):null
const state=personal?path.join(privateFolder,'build'):path.join(root,'outputs','android')
fs.mkdirSync(state,{recursive:true})
const dir=fs.mkdtempSync(path.join(state,'pack-'))
const run=(file,args,options={})=>{
  const env={...process.env}
  if(!options.sign)delete env.HAIDOU_KEY_PASS
  console.log('Building:',path.basename(file),path.basename(args[0]))
  return execFileSync(file,args,{cwd:dir,windowsHide:true,stdio:'inherit',env})
}
const output=personal?path.join(privateFolder,release?'Haidou-ID.apk':'Haidou-ID-dev.apk'):
  path.join(root,'outputs',release?'Haidou-Wrapped.apk':'Haidou-Wrapped-dev.apk')
const staging=target=>path.join(dir,target)
run(process.execPath,[path.join(root,'scripts','build-guest.mjs'),'android',...(personal?['--personal',privateFolder]:[])])
function copyTree(from,to) {
  fs.mkdirSync(to,{recursive:true})
  for(const item of fs.readdirSync(from,{withFileTypes:true})){
    if(item.name.startsWith('.')||item.name==='illustrations')continue
    const src=path.join(from,item.name)
    const dest=path.join(to,item.name)
    if(item.isDirectory())copyTree(src,dest)
    else if(item.isFile())fs.writeFileSync(dest,fs.readFileSync(src))
  }
}
copyTree(path.join(personal?privateFolder:path.join(root,'outputs'),'guest','android'),staging('assets'))
copyTree(path.join(android,'res'),staging('res'))
fs.copyFileSync(path.join(android,'AndroidManifest.xml'),staging('AndroidManifest.xml'))
const classes=['MainActivity.java','AnnualSource.java']
for(const file of classes)fs.copyFileSync(path.join(android,'src',file),staging(file))
fs.mkdirSync(staging('classes'))
fs.mkdirSync(staging('dex'))
run(tool('aapt2'),['compile','--dir','res','-o','resources.zip'])
run(tool('aapt2'),['link','-o','base.apk','-I',platform,'--manifest','AndroidManifest.xml','-A','assets','-0','webp','-0','woff2','resources.zip'])
run(java('javac'),['-encoding','UTF-8','-Xlint:-options','-source','8','-target','8','-bootclasspath',[path.join(buildTools,'core-lambda-stubs.jar'),platform].join(path.delimiter),
  '-d','classes',...classes])
run(java('jar'),['cf','classes.jar','-C','classes','.'])
run(java('java'),['-cp',path.join(buildTools,'lib','d8.jar'),'com.android.tools.r8.D8',
  '--min-api','26','--lib',platform,'--release','--output','dex','classes.jar'])
run(java('jar'),['uf','base.apk','-C','dex','classes.dex'])
run(tool('zipalign'),['-f','4','base.apk','aligned.apk'])
if(!release){
  fs.mkdirSync(path.dirname(keyfile),{recursive:true})
  process.env.HAIDOU_KEY_PASS='android'
  if(!fs.existsSync(keyfile))run(java('keytool'),['-genkeypair','-keystore',keyfile,'-storetype','PKCS12',
    '-alias',alias,'-storepass:env','HAIDOU_KEY_PASS','-dname','CN=Local Android Debug','-keyalg','RSA',
    '-keysize','2048','-validity','3650','-noprompt'],{sign:true})
}
const signer=['-jar',path.join(buildTools,'lib','apksigner.jar')]
run(java('java'),[...signer,'sign','--ks',keyfile,'--ks-key-alias',alias,'--ks-pass','env:HAIDOU_KEY_PASS',
  '--key-pass','env:HAIDOU_KEY_PASS','--v4-signing-enabled','false','--out','signed.apk','aligned.apk'],{sign:true})
run(java('java'),[...signer,'verify','--verbose','--print-certs','signed.apk'])
run(tool('zipalign'),['-c','4','signed.apk'])
fs.copyFileSync(staging('signed.apk'),output)
console.log('Android',release?'release':'dev',output,fs.statSync(output).size,'bytes')
