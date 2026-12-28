const fs=require('node:fs'),path=require('node:path')
const {stripTypeScriptTypes}=require('node:module')
const read=file=>fs.readFileSync(path.resolve(__dirname,file),'utf8')
const core=stripTypeScriptTypes(read('../hex-mayhem-score.ts').replace(/^import .+$/gm,'').replace(/^export /gm,''))
const skip=read('../app.js').split('function scoreGames(')[0]
const source='const yearHonor = (()=>{\n'+skip+'\n'+core+'\n'+read('mvp.js')+'\nreturn matchHonors\n})()\n'
module.exports=source
