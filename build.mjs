// node build.mjs [destination.html] — автономная копия без сервера и сети.
import fs from 'node:fs'
import {groups,modes} from './sound-s.mjs'
const read=path=>fs.readFileSync(path,'utf8')
const types={woff2:'font/woff2',webp:'image/webp',wav:'audio/wav',png:'image/png'}
function uri(path){
 const type=types[path.split('.').pop()]
 return 'data:'+type+';base64,'+fs.readFileSync(path).toString('base64')
}
const assets={}
for(const path of [...groups.at(-1).cards,...modes[0].cards].map(c=>c.image))assets[path]=uri(path)
for(const id of ['base','blink','closed','snap','tooth'])assets['assets/'+id+'.webp']=uri('assets/'+id+'.webp')
const js=['game','sound-s','actor','main'].map(m=>read(m+'.mjs')).join('\n')
 .replace(/^import .*$/gm,'').replace(/^export /gm,'')
 .replace("img.src='assets/'+name+'.webp'","img.src=packed['assets/'+name+'.webp']")
 .replace('pic.src=image','pic.src=packed[image]').replace("$('picture').src=image","$('picture').src=pic.src")
 .replace('assets/snap.wav',()=>uri('assets/snap.wav'))
const css=read('style.css').replace(/url\((assets\/[^)]+)\)/g,(_,path)=>'url('+uri(path)+')')
const html=read('index.html').replaceAll('assets/logoland.png',()=>uri('assets/logoland.png'))
 .replace('<link rel="stylesheet" href="style.css?v=122">',()=>'<style>'+css+'</style>')
 .replace('<script type="module" src="main.mjs?v=122"></script>',()=>'<script>const packed='+JSON.stringify(assets)+';\n'+js+'</script>')
fs.writeFileSync(process.argv[2]||'../Зубастый крокодил.html',html)
